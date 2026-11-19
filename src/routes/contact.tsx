import {createFileRoute} from '@tanstack/react-router';
import {ContentPage} from '@/components/content-page';
import {storeQuery,pageHead} from '@/lib/store-query';
export const Route=createFileRoute('/contact')({loader:({context})=>context.queryClient.ensureQueryData(storeQuery),head:()=>pageHead('Contact & support','Contact & support for the Wisora digital resource store.'),component:Page});
function Page(){return <ContentPage name="contact"/>}
