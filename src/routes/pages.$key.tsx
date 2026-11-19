import {createFileRoute} from '@tanstack/react-router';
import {ContentPage} from '@/components/content-page';
import {storeQuery,pageHead} from '@/lib/store-query';
export const Route=createFileRoute('/pages/$key')({loader:({context})=>context.queryClient.ensureQueryData(storeQuery),head:({params})=>pageHead(params.key,'Wisora information and resources.'),component:Page});
function Page(){const {key}=Route.useParams();return <ContentPage name={key}/>}