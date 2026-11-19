import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {supabase} from '@/integrations/supabase/client';
import type {User} from '@supabase/supabase-js';
import type {Product} from '@/lib/store-query';
import {toast} from 'sonner';
type Value={cart:Product[];add:(p:Product)=>void;remove:(id:string)=>void;user:User|null;ready:boolean};
const Context=createContext<Value>({cart:[],add:()=>{},remove:()=>{},user:null,ready:false});
export const useStoreContext=()=>useContext(Context);
export function StoreProvider({children}:{children:ReactNode}){
  const [cart,setCart]=useState<Product[]>([]);const [user,setUser]=useState<User|null>(null);const [ready,setReady]=useState(false);
  useEffect(()=>{
    try{
      const stored=window.localStorage.getItem('wisora-cart');
      if(stored){
        const products=JSON.parse(stored);
        if(Array.isArray(products)) setCart(products.filter((p):p is Product=>p && typeof p==='object' && typeof p.id==='string'));
      }
    }catch{}
  },[]);
  useEffect(()=>{
    if(!ready)return;
    window.localStorage.setItem('wisora-cart',JSON.stringify(cart));
  },[cart,ready]);
  useEffect(()=>{
    supabase.auth.getUser().then(({data})=>{setUser(data.user);setReady(true)});
    const {data}=supabase.auth.onAuthStateChange((event,session)=>{
      if(['SIGNED_IN','SIGNED_OUT','USER_UPDATED','INITIAL_SESSION'].includes(event)){setUser(session?.user??null);setReady(true)}
    });
    return ()=>data.subscription.unsubscribe();
  },[]);
  return <Context.Provider value={{cart,user,ready,add:p=>{setCart(items=>items.some(i=>i.id===p.id)?items:[...items,p]);toast.success('Added to your cart')},remove:id=>setCart(items=>items.filter(i=>i.id!==id))}}>{children}</Context.Provider>
}