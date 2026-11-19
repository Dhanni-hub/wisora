export function canDownload(order:{user_id:string;status:string;items:unknown}|null,userId:string,productId:string){
  return Boolean(order && order.user_id===userId && order.status==='paid' && Array.isArray(order.items) && order.items.some(item=>item && typeof item==='object' && !Array.isArray(item) && item['id']===productId));
}