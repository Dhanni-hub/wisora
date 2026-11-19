import {createFileRoute} from '@tanstack/react-router';
import {ContentPage} from '@/components/content-page';
import {storeQuery,pageHead} from '@/lib/store-query';
export const Route=createFileRoute('/privacy')({loader:({context})=>context.queryClient.ensureQueryData(storeQuery),head:()=>pageHead('Privacy policy','Privacy policy for the Wisora digital resource store.'),component:Page});
function Page(){return <ContentPage name="privacy"/>}
