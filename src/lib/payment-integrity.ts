export type PaymentOrderSnapshot={
  status:string;
  total:number;
  currency:string;
  reference:string;
  items:unknown;
};

export type PaystackVerification={
  status?:string;
  reference?:string;
  amount?:number;
  currency?:string;
};

export function isVerifiedPaidOrder(order:PaymentOrderSnapshot|null){
  return Boolean(order && order.status==='paid');
}

export function matchesVerifiedPaystackTransaction(order:PaymentOrderSnapshot,transaction:PaystackVerification){
  return transaction.status==='success'
    && transaction.reference===order.reference
    && transaction.amount===order.total
    && transaction.currency===order.currency;
}
