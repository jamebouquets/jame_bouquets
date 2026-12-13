// Exclude changing timestamps, stock and catalogue metadata from retry identity.
export function checkoutIntent(order:any) {
  const c=order.customer || {};
  return JSON.stringify([
    order.items.map((item:any)=>[item?.bouquet?.id || item?.productId,item?.selectedSize,item?.quantity]),
    c.fullName,c.email,c.phone,c.alternativePhone,c.deliveryAddress,c.city,c.pincode,
    c.deliveryDate,c.deliveryTimeSlot,c.specialInstructions,
    order.payment?.method,order.deliveryMode,order.couponCode,order.deliveryFee,order.totalAmount
  ]);
}
