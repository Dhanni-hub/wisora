import {describe,it,expect} from 'vitest';
import {canDownload} from '@/lib/download-access';
describe('Private download access',()=>{
 const order={user_id:'customer-a',status:'paid',items:[{id:'money-conversation'}]};
 it('requires server-confirmed payment',()=>{expect(canDownload({...order,status:'pending'},'customer-a','money-conversation')).toBe(false);expect(canDownload(order,'customer-a','money-conversation')).toBe(true)});
 it('rejects failed payments',()=>{expect(canDownload({...order,status:'failed'},'customer-a','money-conversation')).toBe(false)});
 it('requires the purchase owner',()=>{expect(canDownload(order,'customer-b','money-conversation')).toBe(false)});
 it('requires the product in the historical purchase',()=>{expect(canDownload(order,'customer-a','other-resource')).toBe(false)});
});