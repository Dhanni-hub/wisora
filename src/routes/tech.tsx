import {createFileRoute} from '@tanstack/react-router';
import {Department} from '@/components/department';
import {storeQuery,pageHead} from '@/lib/store-query';
export const Route=createFileRoute('/tech')({loader:({context})=>context.queryClient.ensureQueryData(storeQuery),head:()=>pageHead('Wisora Tech','Practical digital resources from Wisora Tech.'),component:Page});
function Page(){return <Department kind="tech"/>}
