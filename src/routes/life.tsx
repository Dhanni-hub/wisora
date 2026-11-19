import {createFileRoute} from '@tanstack/react-router';
import {Department} from '@/components/department';
import {storeQuery,pageHead} from '@/lib/store-query';
export const Route=createFileRoute('/life')({loader:({context})=>context.queryClient.ensureQueryData(storeQuery),head:()=>pageHead('Wisora Life','Practical digital resources from Wisora Life.'),component:Page});
function Page(){return <Department kind="life"/>}
