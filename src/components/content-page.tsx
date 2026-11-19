import {useSuspenseQuery} from '@tanstack/react-query';
import {StoreShell} from './store-shell';
import {contentOf,storeQuery} from '@/lib/store-query';
import {Button} from './ui/button';
export function ContentPage({name}:{name:string}){const {data}=useSuspenseQuery(storeQuery);const info=contentOf(data,name);const site=contentOf(data,'site');return <StoreShell><article className="container-w content-page"><span className="eyebrow">WISORA / {name.toUpperCase()}</span><h1>{info['title']}</h1><div className="prose">{info['body']}</div>{name==='contact'&&site['contact_email']&&<Button className="mt-6" asChild><a href={`mailto:${site['contact_email']}`}>Email support</a></Button>}</article></StoreShell>}