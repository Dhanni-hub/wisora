import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Database } from '@/integrations/supabase/types';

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
  const [content, products] = await Promise.all([db.from('content').select('key,kind,data').eq('published', true), db.from('products').select('*').eq('published', true).order('created_at').limit(100)]);
  if (content.error || products.error) throw new Error('Unable to load the store. Please try again.');
  return { content: content.data, products: products.data };
});

export const getAccount = createServerFn({ method:'GET' }).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const [profile,orders,role] = await Promise.all([context.supabase.from('profiles').select('*').eq('id',context.userId).maybeSingle(),context.supabase.from('orders').select('*').order('created_at',{ascending:false}),context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'})]);
  if (orders.error) throw new Error(orders.error.message);
  return { profile:profile.data, orders:orders.data ?? [], isAdmin:role.data===true };
});

export const getAdmin = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const {data:allowed} = await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if (!allowed) throw new Error('Administrator access is required.');
  const [content,products,orders,logs,files,profiles,roles,downloads] = await Promise.all([context.supabase.from('content').select('*'),context.supabase.from('products').select('*'),context.supabase.from('orders').select('*').order('created_at',{ascending:false}),context.supabase.from('audit_logs').select('*').order('created_at',{ascending:false}).limit(50),context.supabase.from('product_files').select('*'),context.supabase.from('profiles').select('*'),context.supabase.from('user_roles').select('*'),context.supabase.from('downloads').select('*')]);
  return {content:content.data??[],products:products.data??[],orders:orders.data??[],logs:logs.data??[],files:files.data??[],profiles:profiles.data??[],roles:roles.data??[],downloads:downloads.data??[]};
});

export const saveContent = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((data)=>z.object({key:z.string().min(1),kind:z.string(),data:z.record(z.any()),published:z.boolean()}).parse(data)).handler(async ({data,context})=>{
  const result=await context.supabase.from('content').upsert({...data,updated_at:new Date().toISOString()});
  if(result.error) throw new Error(result.error.message);
  return {saved:true};
});

export const saveProduct = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((data)=>z.object({id:z.string().uuid().optional(),slug:z.string().min(1).regex(/^[a-z0-9-]+$/),title:z.string().min(1),subtitle:z.string(),description:z.string(),department:z.string(),category:z.string(),price:z.number().int().nonnegative(),original_price:z.number().int().nonnegative().nullable(),cover_url:z.string(),format:z.string(),includes:z.array(z.string()),featured:z.boolean(),bestseller:z.boolean(),published:z.boolean(),is_sample:z.boolean(),seo_title:z.string(),seo_description:z.string()}).parse(data)).handler(async ({data,context})=>{
  const result=await context.supabase.from('products').upsert({...data,id:data.id??crypto.randomUUID()}).select().single();
  if(result.error) throw new Error(result.error.message);
  return result.data;
});

export const getDownload = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((data)=>z.object({orderId:z.string().uuid(),productId:z.string().uuid()}).parse(data)).handler(async ({data,context})=>{
  const {data:order,error}=await context.supabase.from('orders').select('*').eq('id',data.orderId).eq('user_id',context.userId).eq('status','paid').single();
  if(error || !order || !Array.isArray(order.items) || !order.items.some(item=>item && typeof item==='object' && 'id' in item && item['id']===data.productId)) throw new Error('A verified purchase is required.');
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