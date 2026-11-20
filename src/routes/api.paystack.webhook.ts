import {createFileRoute} from '@tanstack/react-router';

async function signSha512(secret:string,payload:string){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-512'},false,['sign']);
  const signature=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(payload));
  return [...new Uint8Array(signature)].map(b=>b.toString(16).padStart(2,'0')).join('');
}

export const Route=createFileRoute('/api/paystack/webhook')({
  server:{
    handlers:{
      POST:async({request})=>{
        const secret=process.env['PAYSTACK_SECRET_KEY'];
        if(!secret)return new Response('Payment provider is not configured',{status:503});
        const raw=await request.text();
        const supplied=request.headers.get('x-paystack-signature');
        const expected=await signSha512(secret,raw);
        if(!supplied || supplied.toLowerCase()!==expected)return new Response('Invalid signature',{status:401});

        let payload:{event?:string;data?:{id?:number;reference?:string;amount?:number;currency?:string;status?:string}};
        try{payload=JSON.parse(raw)}catch{return new Response('Invalid JSON',{status:400})}
        if(payload.event!=='charge.success'||!payload.data?.reference)return new Response('Ignored',{status:200});
        const data=payload.data;
        if(data.status!=='success')return new Response('Ignored',{status:200});
        if(typeof data.reference!=='string'||typeof data.id!=='number'||typeof data.amount!=='number'||typeof data.currency!=='string')return new Response('Incomplete payment details',{status:400});

        const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
        const eventId=String(data.id??data.reference);
        const {data:existing}=await supabaseAdmin.from('payment_records').select('id,status').eq('provider_event_id',eventId).maybeSingle();
        if(existing) return new Response('Already processed',{status:200});

        const {data:order,error}=await supabaseAdmin.from('orders').select('*').eq('reference',data.reference).single();
        if(error||!order)return new Response('Unknown order',{status:404});
        if(data.amount!==order.total||data.currency!==order.currency)return new Response('Amount mismatch',{status:400});

        const response=await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(data.reference)}`,{headers:{Authorization:`Bearer ${secret}`}});
        const verified=await response.json() as {status?:boolean;data?:{status?:string;reference?:string;amount?:number;currency?:string}};
        const transaction=verified.data;
        if(!response.ok||!verified.status||transaction?.status!=='success'||typeof transaction.reference!=='string'||typeof transaction.amount!=='number'||typeof transaction.currency!=='string'||transaction.reference!==data.reference||transaction.amount!==order.total||transaction.currency!==order.currency){
          await supabaseAdmin.from('orders').update({status:'failed',payment_status:'failed',failure_reason:'Webhook verification failed'}).eq('id',order.id);
          return new Response('Verification failed',{status:400});
        }

        const paidAt=new Date().toISOString();
        if(order.status!=='paid'){
          const orderUpdate=await supabaseAdmin.from('orders').update({status:'paid',payment_status:'paid',paid_at:paidAt,failure_reason:null,provider_transaction:String(data.id)}).eq('id',order.id);
          if(orderUpdate.error)return new Response('Unable to activate verified purchase',{status:500});
        }
        const paymentUpdate=await supabaseAdmin.from('payment_records').upsert({
          order_id:order.id,
          provider:'paystack',
          reference:data.reference,
          provider_transaction:String(data.id),
          provider_event_id:eventId,
          status:'paid',
          amount:data.amount,
          currency:data.currency,
          customer_email:order.email,
          raw_data:payload,
          verified_at:paidAt,
          updated_at:paidAt,
        },{onConflict:'provider_event_id'});
        if(paymentUpdate.error)return new Response('Unable to record verified payment',{status:500});
        return new Response('OK',{status:200});
      },
    },
  },
});
