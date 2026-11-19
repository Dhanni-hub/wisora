import {createFileRoute,Link} from '@tanstack/react-router';
import {useSuspenseQuery,useQueryClient} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {useState} from 'react';
import {Library,Download,LogOut,Settings} from 'lucide-react';
import {StoreShell} from '@/components/store-shell';
import {Button} from '@/components/ui/button';
import {supabase} from '@/integrations/supabase/client';
import {getAccount,getDownload,updateProfile} from '@/lib/store.functions';
import {storeQuery,pageHead,money} from '@/lib/store-query';
import {WISORA_ADMIN_EMAIL} from '@/lib/admin';
import {toast} from 'sonner';

const accountQuery={queryKey:['account'],queryFn:()=>getAccount()};

export const Route=createFileRoute('/_authenticated/library')({
  loader:async({context})=>{
    await Promise.all([
      context.queryClient.ensureQueryData(storeQuery),
      context.queryClient.ensureQueryData(accountQuery),
    ]);
  },
  head:()=>pageHead('My Library','Your purchased Wisora resources and order history.'),
  component:LibraryPage,
});

type PurchaseItem={id:string;title:string};

function purchaseItems(value:unknown):PurchaseItem[]{
  if(!Array.isArray(value))return [];
  return value.flatMap(item=>{
    if(!item||typeof item!=='object'||Array.isArray(item)||typeof item['id']!=='string')return [];
    return [{id:item['id'],title:typeof item['title']==='string'?item['title']:'Purchased resource'}];
  });
}

function LibraryPage(){
  const {data}=useSuspenseQuery(accountQuery);
  const client=useQueryClient();
  const download=useServerFn(getDownload);
  const saveProfile=useServerFn(updateProfile);
  const [edit,setEdit]=useState(false);
  const [name,setName]=useState(data.profile?.display_name??'');
  const [department,setDepartment]=useState<'life'|'tech'>(
    (data.profile?.preferences as {department?:'life'|'tech'}|null)?.department??'life',
  );
  const isOwner=data.email?.toLowerCase()===WISORA_ADMIN_EMAIL;
  const canOpenAdmin=data.isAdmin||isOwner;
  const paid=data.orders.filter(order=>order.status==='paid');

  async function save(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    try{
      await saveProfile({data:{displayName:name,department}});
      toast.success('Profile updated');
      await client.invalidateQueries({queryKey:['account']});
      setEdit(false);
    }catch(error){
      toast.error(error instanceof Error?error.message:'Unable to update profile');
    }
  }

  return <StoreShell>
    <section className="container-w section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">YOUR PERSONAL TOOLKIT</span>
          <h1 className="text-3xl mt-4 font-semibold">
            {data.profile?.display_name?`${data.profile.display_name}’s library`:'My Library'}
          </h1>
        </div>
        <div className="flex gap-2">
          {canOpenAdmin&&<Button variant="outline" asChild><Link to="/admin">Admin area</Link></Button>}
          <Button variant="ghost" size="icon" aria-label="Edit profile" onClick={()=>setEdit(!edit)}><Settings/></Button>
          <Button variant="ghost" size="icon" aria-label="Sign out" onClick={()=>supabase.auth.signOut()}><LogOut/></Button>
        </div>
      </div>

      {isOwner&&!data.isAdmin&&<div className="status-note mb-8" role="status">
        <strong>Admin setup is not complete.</strong> Apply the `0004_dannygraphixs_admin.sql` migration to your Supabase project. Admin operations remain restricted until the database grants your account the admin role.
      </div>}

      {edit&&<form className="form-stack max-w-md mb-8" onSubmit={save}>
        <label><span className="label">Display name</span><input className="field" required value={name} onChange={event=>setName(event.target.value)}/></label>
        <label><span className="label">Email address</span><input className="field" type="email" value={data.email??''} disabled/></label>
        <label><span className="label">Preferred department</span>
          <select className="field" value={department} onChange={event=>setDepartment(event.target.value as 'life'|'tech')}>
            <option value="life">Wisora Life</option><option value="tech">Wisora Tech</option>
          </select>
        </label>
        <Button type="submit">Save profile</Button>
      </form>}

      {!paid.length?
        <div className="empty-state">
          <Library size={38}/>
          <h2>Your next chapter starts here.</h2>
          <p>Your purchased resources will appear here.<br/>Find something useful for your everyday.</p>
          <Button asChild className="mt-5"><Link to="/life">Explore Billing</Link></Button>
        </div>:
        paid.map(order=><div key={order.id} className="mb-8">
          <p className="text-xs text-muted-foreground">Purchased {new Date(order.created_at).toLocaleDateString()} · {money(order.total)}</p>
          {purchaseItems(order.items).map(item=><div className="row-list" key={item.id}>
            <strong>{item.title}</strong>
            <Button variant="outline" onClick={async()=>{
              try{
                const links=await download({data:{orderId:order.id,productId:item.id}});
                links.forEach(link=>{
                  const anchor=document.createElement('a');
                  anchor.href=link.url;
                  anchor.download=link.name;
                  anchor.click();
                });
              }catch(error){
                toast.error(error instanceof Error?error.message:'Download unavailable');
              }
            }}><Download/>Download</Button>
          </div>)}
        </div>)
      }

      {data.orders.length>0&&<>
        <h2 className="text-xl font-semibold mt-8">Order history</h2>
        {data.orders.map(order=><div className="row-list" key={order.id}>
          <span className="text-sm">{new Date(order.created_at).toLocaleDateString()}</span>
          <span>{money(order.total)}</span>
          <span className="text-xs text-muted-foreground">{order.status}</span>
        </div>)}
      </>}
    </section>
  </StoreShell>;
}
