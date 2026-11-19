import {describe,it,expect} from 'vitest';
import {matchesVerifiedPaystackTransaction,isVerifiedPaidOrder} from '@/lib/payment-integrity';
import {canDownload} from '@/lib/download-access';

describe('Payment and order integrity',()=>{
 const order={status:'paid',total:25000,currency:'NGN',reference:'WS-123',items:[{id:'resource-a',price:25000,title:'Resource A'}],user_id:'customer-a'};
 it('uses the historical order snapshot for download authorization',()=>{
  expect(canDownload(order,'customer-a','resource-a')).toBe(true);
  expect(canDownload({...order,status:'pending'},'customer-a','resource-a')).toBe(false);
 });
 it('validates status, reference, amount and currency',()=>{
  const valid={status:'success',reference:'WS-123',amount:25000,currency:'NGN'};
  expect(matchesVerifiedPaystackTransaction(order,valid)).toBe(true);
  expect(matchesVerifiedPaystackTransaction(order,{...valid,amount:1})).toBe(false);
  expect(matchesVerifiedPaystackTransaction(order,{...valid,currency:'USD'})).toBe(false);
 });
 it('only exposes downloads for paid order status',()=>{
  expect(isVerifiedPaidOrder(order)).toBe(true);
  expect(isVerifiedPaidOrder({...order,status:'pending'})).toBe(false);
  expect(isVerifiedPaidOrder(null)).toBe(false);
 });
});
