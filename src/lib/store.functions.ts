import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Database } from '@/integrations/supabase/types';
import {canDownload,hasPaidProductPurchase} from './download-access';
import {matchesVerifiedPaystackTransaction} from './payment-integrity';

export const getStore = createServerFn({ method: 'GET' }).handler(async () => {
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  const url = process.env['SUPABASE_URL'];
  if (!key || !url) throw new Error('Store connection is unavailable');
  const db = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith('sb_')) headers.delete('Authorization');
    headers.set('apikey', key);
    return fetch(input, { ...init, headers });
  } } });
  const [content, products] = await Promise.all([db.from('content').select('key,kind,data').eq('published', true), db.from('products').select('*').eq('published', true).order('created_at',{ascending:false}).limit(100)]);
  if (content.error || products.error) throw new Error('Unable to load the store. Please try again.');
  let storeProducts=products.data;
  const privateCoverPrefix='private-storage://product-covers/';
  if(storeProducts.some(product=>product.cover_url.startsWith(privateCoverPrefix))){
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    storeProducts=await Promise.all(storeProducts.map(async product=>{
      if(!product.cover_url.startsWith(privateCoverPrefix)) return product;
      const path=product.cover_url.slice('private-storage://'.length);
      const {data:cover,error:coverError}=await supabaseAdmin.storage.from('wisora-files').createSignedUrl(path,60*60*24*7);
      if(coverError||!cover) throw new Error('Unable to load a product cover image.');
      return {...product,cover_url:cover.signedUrl};
    }));
  }
  return { content: content.data, products: storeProducts };
});

export const getAccount = createServerFn({ method:'GET' }).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const [profile,orders,role] = await Promise.all([context.supabase.from('profiles').select('*').eq('id',context.userId).maybeSingle(),context.supabase.from('orders').select('*').eq('user_id',context.userId).order('created_at',{ascending:false}),context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'})]);
  if (orders.error) throw new Error(orders.error.message);
  return { profile:profile.data, email:typeof context.claims.email==='string'?context.claims.email:null, orders:orders.data ?? [], isAdmin:role.data===true };
});

export const updateProfile = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((data)=>z.object({displayName:z.string().trim().min(1).max(80),department:z.enum(['life','tech'])}).parse(data)).handler(async ({data,context})=>{
  const result=await context.supabase.from('profiles').update({display_name:data.displayName,preferences:{department:data.department}}).eq('id',context.userId);
  if(result.error) throw new Error(result.error.message);
  return {saved:true};
});

export const getAdmin = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const {data:allowed} = await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if (!allowed) throw new Error('Administrator access is required.');
  const [content,products,orders,logs,files,profiles,roles,downloads] = await Promise.all([context.supabase.from('content').select('*'),context.supabase.from('products').select('*'),context.supabase.from('orders').select('*').order('created_at',{ascending:false}),context.supabase.from('audit_logs').select('*').order('created_at',{ascending:false}).limit(50),context.supabase.from('product_files').select('*'),context.supabase.from('profiles').select('*'),context.supabase.from('user_roles').select('*'),context.supabase.from('downloads').select('*')]);
  return {
    content:content.data??[],
    products:products.data??[],
    orders:orders.data??[],
    logs:logs.data??[],
    files:files.data??[],
    profiles:profiles.data??[],
    roles:roles.data??[],
    downloads:downloads.data??[],
    paystackConfigured:Boolean(process.env['PAYSTACK_SECRET_KEY']&&process.env['PAYSTACK_CALLBACK_URL']),
  };
});

export const saveContent = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((data)=>z.object({key:z.string().min(1),kind:z.string(),data:z.record(z.any()),published:z.boolean()}).parse(data)).handler(async ({data,context})=>{
  const {data:allowed}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if(!allowed) throw new Error('Administrator access is required.');
  const result=await context.supabase.from('content').upsert({...data,updated_at:new Date().toISOString()});
  if(result.error) throw new Error(result.error.message);
  return {saved:true};
});

export const saveProduct = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((data)=>z.object({id:z.string().uuid().optional(),slug:z.string().min(1).regex(/^[a-z0-9-]+$/),title:z.string().min(1),subtitle:z.string(),description:z.string(),department:z.string(),category:z.string(),price:z.number().int().nonnegative(),original_price:z.number().int().nonnegative().nullable(),cover_url:z.string(),format:z.string(),includes:z.array(z.string()),featured:z.boolean(),bestseller:z.boolean(),published:z.boolean(),is_sample:z.boolean(),seo_title:z.string(),seo_description:z.string()}).parse(data)).handler(async ({data,context})=>{
  const {data:allowed}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if(!allowed) throw new Error('Administrator access is required.');
  const result=await context.supabase.from('products').upsert({...data,id:data.id??crypto.randomUUID()}).select().single();
  if(result.error) throw new Error(result.error.message);
  return result.data;
});

export const initiateCheckout = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((data)=>z.object({
  productIds:z.array(z.string().uuid()).min(1).max(50),
  fullName:z.string().trim().min(1).max(120),
  email:z.string().trim().email().max(254),
}).parse(data)).handler(async ({data,context})=>{
  const secret=process.env['PAYSTACK_SECRET_KEY'];
  const callbackUrl=process.env['PAYSTACK_CALLBACK_URL'];
  if(!secret) throw new Error('Paystack is not configured. Set PAYSTACK_SECRET_KEY before accepting payments.');
  if(!callbackUrl) throw new Error('Paystack is not configured. Set PAYSTACK_CALLBACK_URL before accepting payments.');

  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const uniqueIds=[...new Set(data.productIds)];
  const {data:products,error}=await supabaseAdmin.from('products').select('*').in('id',uniqueIds);
  if(error) throw new Error('Unable to validate your cart.');
  if(!products || products.length!==uniqueIds.length) throw new Error('One or more cart items are unavailable.');
  const invalid=products.find(p=>!p.published || p.is_sample || p.price<=0);
  if(invalid) throw new Error('Only published, priced resources can be purchased.');

  const {data:paidOrders,error:paidOrdersError}=await supabaseAdmin.from('orders').select('items').eq('user_id',context.userId).eq('status','paid');
  if(paidOrdersError) throw new Error('Unable to verify your previous purchases.');
  const purchases=(paidOrders??[]).map(order=>({status:'paid',items:order.items}));
  const alreadyOwned=products.find(product=>hasPaidProductPurchase(purchases,product.id));
  if(alreadyOwned) throw new Error(`You already purchased "${alreadyOwned.title}". Download it from My Library.`);

  const total=products.reduce((sum,p)=>sum+p.price,0);
  const reference=`WS-${crypto.randomUUID().replaceAll('-','').slice(0,24)}`;
  const items=products.map(p=>({id:p.id,slug:p.slug,title:p.title,price:p.price,currency:'NGN'}));
  const orderResult=await supabaseAdmin.from('orders').insert({
    user_id:context.userId,email:data.email,total,currency:'NGN',reference,status:'pending',
    payment_status:'pending',items,
  }).select().single();
  if(orderResult.error || !orderResult.data) throw new Error('Unable to create the pending order.');

  const paymentResult=await supabaseAdmin.from('payment_records').insert({
    order_id:orderResult.data.id,reference,status:'pending',amount:total,currency:'NGN',customer_email:data.email,
  });
  if(paymentResult.error) throw new Error('Unable to create the payment record.');

  const initialize=await fetch('https://api.paystack.co/transaction/initialize',{
    method:'POST',
    headers:{Authorization:`Bearer ${secret}`,'Content-Type':'application/json'},
    body:JSON.stringify({
      email:data.email,
      amount:total,
      currency:'NGN',
      reference,
      callback_url:callbackUrl,
      metadata:{order_id:orderResult.data.id,full_name:data.fullName,product_ids:uniqueIds},
    }),
  });
  const initialized=await initialize.json() as {status?:boolean,message?:string,data?:{authorization_url?:string;reference?:string}};
  if(!initialize.ok || !initialized.status || !initialized.data?.authorization_url) {
    await supabaseAdmin.from('orders').update({status:'failed',payment_status:'failed',failure_reason:'Paystack initialization failed'}).eq('id',orderResult.data.id);
    throw new Error(initialized.message || 'Unable to start Paystack checkout.');
  }
  await supabaseAdmin.from('payment_records').update({raw_data:initialized}).eq('reference',reference);
  return {authorizationUrl:initialized.data.authorization_url,reference,orderId:orderResult.data.id,total};
});

export const verifyPayment = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((data)=>z.object({reference:z.string().min(1).max(200)}).parse(data)).handler(async ({data,context})=>{
  const secret=process.env['PAYSTACK_SECRET_KEY'];
  if(!secret) throw new Error('Paystack is not configured.');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:order,error:orderError}=await supabaseAdmin.from('orders').select('*').eq('reference',data.reference).eq('user_id',context.userId).single();
  if(orderError || !order) throw new Error('Payment reference could not be matched to your account.');
  if(order.status==='paid') return {status:'paid',orderId:order.id};

  const response=await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(data.reference)}`,{
    headers:{Authorization:`Bearer ${secret}`},
  });
  const verified=await response.json() as {
    status?:boolean;
    data?:{status?:string;reference?:string;amount?:number;currency?:string;id?:number};
  };
  const transaction=verified.data;
  if(!response.ok || !verified.status || !transaction || transaction.status!=='success'){
    await supabaseAdmin.from('orders').update({status:'failed',payment_status:'failed',failure_reason:'Paystack transaction not successful'}).eq('id',order.id).eq('status','pending');
    await supabaseAdmin.from('payment_records').update({status:'failed',raw_data:verified,updated_at:new Date().toISOString()}).eq('reference',data.reference);
    return {status:'failed',orderId:order.id};
  }
  if(typeof transaction.reference!=='string' || typeof transaction.amount!=='number' || typeof transaction.currency!=='string'){
    await supabaseAdmin.from('orders').update({payment_status:'failed',failure_reason:'Paystack verification response was incomplete'}).eq('id',order.id);
    await supabaseAdmin.from('payment_records').update({status:'failed',raw_data:verified,updated_at:new Date().toISOString()}).eq('reference',data.reference);
    throw new Error('Paystack returned incomplete payment details.');
  }
  if(!matchesVerifiedPaystackTransaction(order,{
    status:transaction.status,
    reference:transaction.reference,
    amount:transaction.amount,
    currency:transaction.currency,
  })){
    await supabaseAdmin.from('orders').update({payment_status:'failed',failure_reason:'Paystack verification mismatch'}).eq('id',order.id);
    await supabaseAdmin.from('payment_records').update({status:'failed',raw_data:verified,updated_at:new Date().toISOString()}).eq('reference',data.reference);
    throw new Error('The verified payment does not match this order.');
  }

  const paidAt=new Date().toISOString();
  const paymentResult=await supabaseAdmin.from('payment_records').upsert({
    order_id:order.id,
    provider:'paystack',
    reference:data.reference,
    provider_transaction:String(transaction.id),
    status:'paid',
    amount:transaction.amount,
    currency:transaction.currency,
    customer_email:order.email,
    raw_data:verified,
    verified_at:paidAt,
    updated_at:paidAt,
  },{onConflict:'reference'});
  if(paymentResult.error) throw new Error('Payment was verified, but its payment record could not be saved.');
  if(order.status!=='paid'){
    const orderResult=await supabaseAdmin.from('orders').update({
      status:'paid',
      payment_status:'paid',
      paid_at:paidAt,
      failure_reason:null,
      provider_transaction:String(transaction.id),
    }).eq('id',order.id);
    if(orderResult.error) throw new Error('Payment was verified, but purchase access could not be activated. Please retry verification.');
  }
  return {status:'paid',orderId:order.id};
});

export const getDownload = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((data)=>z.object({orderId:z.string().uuid(),productId:z.string().uuid()}).parse(data)).handler(async ({data,context})=>{
  const {data:order,error}=await context.supabase.from('orders').select('*').eq('id',data.orderId).eq('user_id',context.userId).eq('status','paid').single();
  if(error || !order || !canDownload(order,context.userId,data.productId)) throw new Error('A verified purchase is required.');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:files}=await supabaseAdmin.from('product_files').select('*').eq('product_id',data.productId);
  if(!files?.length) throw new Error('Your file is not available yet. Please contact support.');
  return Promise.all(files.map(async file=>{
    const {data:link,error:linkError}=await supabaseAdmin.storage.from('wisora-files').createSignedUrl(file.path,120);
    if(linkError || !link) throw new Error('Unable to prepare your download.');
    await supabaseAdmin.from('downloads').insert({user_id:context.userId,order_id:order.id,file_id:file.id});
    const publicUrl=import.meta.env['VITE_SUPABASE_URL'];
    return {name:file.name,url:publicUrl+new URL(link.signedUrl).pathname+new URL(link.signedUrl).search};
  }));
});