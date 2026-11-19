import { queryOptions } from '@tanstack/react-query';
import { getStore } from './store.functions';
export const storeQuery = queryOptions({queryKey:['store'],queryFn:()=>getStore(),staleTime:30_000});
export type StoreData=Awaited<ReturnType<typeof getStore>>;
export type Product=StoreData['products'][number];
export function contentOf(store:StoreData,key:string):Record<string,any> {
  const value=store.content.find(item=>item.key===key)?.data;
  return value && typeof value==='object' && !Array.isArray(value) ? value : {};
}
export function money(amount:number){ return new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0}).format(amount/100); }
export function pageHead(title:string,description:string){return {meta:[{title:`${title} | Wisora`},{name:'description',content:description},{property:'og:title',content:`${title} | Wisora`},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]};}