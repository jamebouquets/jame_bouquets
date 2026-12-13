import {extensionHoursLeft} from '../../shared/paymentWindow';
import {openOrderInvoice} from '../services/orderInvoice';
import {ORDER_MAIL_LABELS} from '../../shared/orderMail';
import {apiRetryOrderEmail} from '../services/api';
import {hasCustomQuoteConsent} from '../../shared/orderConsent';
import {FULFILMENT_STATUSES,EXCHANGE_STATUSES,PAYMENT_PROGRESS,orderStatusLabel,PREPARATION_STATUSES} from '../../shared/accountOrderRules';
import {paymentReviewDue,canSetManualStatus,refundNext,refundTotal,DELAYED_CANCEL_NEXT,canReattemptDelivery,canResolveFailedDelivery,ndrFailureEvents} from '../../shared/accountOrderRules';
import {apiRefundProgress,apiDownloadRefundEvidence,apiReversePickup,apiDelayedCancellationProgress,apiFailedDelivery,apiRecordParcelLoss,apiReadRefundPayout} from '../services/api';
import {apiOrderProgress} from '../services/api';
import CarrierTracking from './CarrierTracking';
import { useState, useEffect, useRef } from 'react';
import { estimateParcel, validParcel, chargeableGrams } from '../../shared/parcelShipping';
import { apiMarkOrderUnpaid, apiPaymentWindow, apiAdminParcelQuote, apiReadyForPickup, apiMarkOrderPaid, apiSetCustomOrderPrice } from '../services/api';
import { PRODUCT_SIZE_LABELS, productSizeFor } from '../../shared/productSizes';
import { X, Phone, Mail, MapPin, Calendar, Clock, QrCode, CheckCircle2, XCircle, AlertCircle, MessageCircle, ExternalLink, Printer, Banknote } from 'lucide-react';
import { Order, OrderStatus } from '../types';

interface OrderDetailsModalProps {
  key?: string;
  order: Order | null;
  readyShipIntent?: boolean;
  onClose: () => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onShipmentUpdated?: (order:Order)=>void;
}

export default function OrderDetailsModal({ order, onClose, onUpdateStatus, onShipmentUpdated, readyShipIntent=false }: OrderDetailsModalProps) {
  const [parcel,setParcel]=useState(()=>order?.shippingEstimate?.parcel||estimateParcel(order?.items||[])||{parcelLengthCm:0,parcelWidthCm:0,parcelHeightCm:0,parcelWeightGrams:0});
  const [customPrice,setCustomPrice]=useState(String(order?.customDetails?.finalPrice??order?.totalAmount??''));
  useEffect(()=>setCustomPrice(String(order?.customDetails?.finalPrice??order?.totalAmount??'')),[order?.id,order?.customDetails?.finalPrice,order?.totalAmount]);
  const [pickupDate,setPickupDate]=useState(()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
  const [pickupTime,setPickupTime]=useState('10:00');
  const [single,setSingle]=useState(false),[courierFee,setCourierFee]=useState<number|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[attempted,setAttempted]=useState(false);
  const [refundNote,setRefundNote]=useState(''),[returnWaybill,setReturnWaybill]=useState(''),[refundMethod,setRefundMethod]=useState<'UPI'|'Bank transfer'>('UPI'),[refundRef,setRefundRef]=useState('');
  useEffect(()=>{setRefundNote('');setReturnWaybill('');setRefundRef('');},[order?.id]);
  const [payoutView,setPayoutView]=useState<import('../../shared/refundPayout').RefundPayout|null>(null),[payoutVersion,setPayoutVersion]=useState(''),[recipientVerified,setRecipientVerified]=useState(false),[transferAmount,setTransferAmount]=useState(''),[transferDate,setTransferDate]=useState('');
  useEffect(()=>{setPayoutView(null);setPayoutVersion('');setRecipientVerified(false);setTransferAmount('');setTransferDate('');},[order?.id,order?.refundPayout?.version,order?.payment.paymentStatus]);
  const shippingSection=useRef<HTMLElement|null>(null);
  useEffect(()=>{if(readyShipIntent)shippingSection.current?.scrollIntoView({block:'center',behavior:'smooth'});},[readyShipIntent,order?.id]);
  if (!order) return null;
  const isCod=order.payment.method==='COD',paid=order.payment.paymentStatus==='Verified';
  const dispatchAllowed=canSetManualStatus(order,'Ready for Ship') && (isCod?order.payment.paymentStatus==='Pending on Delivery':paid);
  const reviewDue=paymentReviewDue(order);
  const hoursLeft = order.payment.expiresAt ? extensionHoursLeft(order.createdAt, order.payment.expiresAt) : 0;
  const refundAmount=refundTotal(order);
  const quote=async()=>{setBusy(true);setMessage('');setCourierFee(null);try{const q=await apiAdminParcelQuote(order.id,parcel);setCourierFee(q.shippingCharge);}catch(e){setMessage(e instanceof Error?e.message:'Quote failed');}finally{setBusy(false);}};
  const saveCustomPrice=async()=>{const amount=Number(customPrice);if(!Number.isFinite(amount)||amount<1){setMessage('Enter the final total price, including delivery.');return;}setBusy(true);setMessage('');try{const result=await apiSetCustomOrderPrice(order.id,amount);onShipmentUpdated?.(result.order);setMessage('Final quote saved. Customer must accept the current quotation and conditions before payment verification.');}catch(e){setMessage(e instanceof Error?e.message:'Could not save the final quote.');}finally{setBusy(false);}};
  const markPaid=async()=>{if(!window.confirm('Confirm full payment of ₹'+order.totalAmount+' has been received or verified.'))return;setBusy(true);setMessage('');try{const result=await apiMarkOrderPaid(order.id);onShipmentUpdated?.(result.order);setMessage('Payment marked Paid.');}catch(e){setMessage(e instanceof Error?e.message:'Payment update failed.');}finally{setBusy(false);}};
  const markUnpaid=async()=>{if(!confirm('Correct an incorrectly marked payment? Only use when no real payment was received. No refund will be sent.'))return;setBusy(true);try{const r=await apiMarkOrderUnpaid(order.id);onShipmentUpdated?.(r.order);setMessage('Payment corrected to unpaid.');}catch(e){setMessage(e instanceof Error?e.message:'Payment correction failed');}finally{setBusy(false);}};
  const dispatch=async()=>{if(courierFee===null||!dispatchAllowed||!single||!window.confirm(isCod?'Create a COD shipment? Shadowfax will collect ₹'+order.totalAmount+' on delivery. Shipping may debit your wallet.':'Create a prepaid shipment? Shipping may debit your courier wallet.'))return;setBusy(true);setMessage('');try{const result=await apiReadyForPickup(order.id,{parcel,pickupDate,pickupTime,paymentConfirmed:paid,confirmSingleBox:single,acceptedCourierFee:courierFee});onShipmentUpdated?.(result.order);setMessage('Shipment accepted. Order is Ready for Ship; check the courier portal for pickup scheduling.');}catch(e){setMessage(e instanceof Error?e.message:'Check the original courier portal before retrying.');setAttempted(true);}finally{setBusy(false);}};

  const claim=order.refundRequest,delay=order.delayedCancellation,failed=order.deliveryFailure;
  const revealPayout=async()=>{setBusy(true);setMessage('');setRecipientVerified(false);try{const r=await apiReadRefundPayout(order.id);setPayoutView(r.payout);setPayoutVersion(order.refundPayout?.version||'');setRefundMethod(r.payout.method);}catch(e){setMessage(e instanceof Error?e.message:'Payout details unavailable');}finally{setBusy(false);}};
  const completionFields=()=>({method:refundMethod,transactionRef:refundRef,payoutVersion,recipientVerified,amount:transferAmount.trim()?Number(transferAmount):null,transferredAt:transferDate&&Number.isFinite(Date.parse(transferDate))?new Date(transferDate).toISOString():''});
  const failedAction=async(action:'reattempt'|'record-reattempt'|'confirm-customer-failure')=>{if(!confirm(action==='confirm-customer-failure'?'Confirm that a distinct second attempt failed due to verified customer conduct, not the courier? This starts cancellation and refund handling.':'Confirm reattempt using the original shipment?'))return;setBusy(true);setMessage('');try{const r=await apiFailedDelivery(order.id,action,refundNote);onShipmentUpdated?.(r.order);setMessage('Delivery failure record updated.');}catch(e){setMessage(e instanceof Error?e.message:'Delivery update failed');}finally{setBusy(false);}};
  const recordLoss=async()=>{if(!confirm('Start lost-parcel resolution using the confirmed Shadowfax loss event?'))return;setBusy(true);setMessage('');try{const r=await apiRecordParcelLoss(order.id);onShipmentUpdated?.(r.order);setMessage('Loss recorded.');}catch(e){setMessage(e instanceof Error?e.message:'Loss update failed');}finally{setBusy(false);}};
  const changeDelay=async(status:string)=>{if(!confirm('Record delayed cancellation status: '+status+'? Only record confirmed courier or payment events.'))return;setBusy(true);setMessage('');try{const r=await apiDelayedCancellationProgress(order.id,status,{decisionReason:refundNote,rtoReference:returnWaybill,...completionFields()});onShipmentUpdated?.(r.order);setMessage('Delayed cancellation updated.');}catch(e){setMessage(e instanceof Error?e.message:'Update failed');}finally{setBusy(false);}};
  const changeRefund=async(status:string)=>{if(!confirm('Record refund status: '+status+'?'))return;setBusy(true);setMessage('');try{const r=await apiRefundProgress(order.id,status,{decisionReason:refundNote,returnWaybill,...completionFields()});onShipmentUpdated?.(r.order);setMessage('Refund status saved.');}catch(e){setMessage(e instanceof Error?e.message:'Refund update failed');}finally{setBusy(false);}};
  const reverseAction=async(action:'reverse-pickup'|'reverse-track')=>{if(action==='reverse-pickup'&&!confirm('Book a Shadowfax reverse pickup for the original delivery address? Courier charges may apply.'))return;setBusy(true);setMessage('');try{const r=await apiReversePickup(order.id,action);onShipmentUpdated?.(r.order);setMessage(action==='reverse-pickup'?'Reverse pickup booked.':'Reverse tracking refreshed.');}catch(e){setMessage(e instanceof Error?e.message:'Reverse courier action failed.');}finally{setBusy(false);}};
  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'Order Placed':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Pending':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Confirmed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Ready for Ship':
        return 'bg-violet-50 text-violet-700 border-violet-200';
      case 'Delivered':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Cancelled':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-stone-50 text-stone-700 border-stone-200';
    }
  };

  const handlePrint = () => {
    try{openOrderInvoice(order);}catch(e){setMessage(e instanceof Error?e.message:'Invoice unavailable.');}
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden my-8 max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-stone-900 to-stone-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-sm font-bold">
              📋
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-mono text-xl font-bold">
                  {order.orderNumber}
                </h2>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${getStatusBadge(order.status)}`}>
                  {order.status}
                </span>
              </div>
              <p className="text-xs text-stone-300">
                Created: {new Date(order.createdAt).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              title="Print invoice / order summary" aria-label="Print invoice / order summary"
              className="p-2 text-stone-300 hover:text-white rounded-full hover:bg-white/10 transition-colors"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-stone-300 hover:text-white rounded-full hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1 text-xs">
          
          {/* Status Quick Action Bar for Owner */}
          <div className="p-4 rounded-2xl bg-rose-50/50 border border-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-rose-800 tracking-wider">
                Owner Order Status Controls:
              </span>
              <p className="text-stone-600 text-xs">Select new status to immediately update:</p>
            </div>

            <div className="flex flex-wrap gap-2">
              {FULFILMENT_STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  disabled={busy||!canSetManualStatus(order,status)}
                  onClick={() => {if(status==='Ready for Ship'&&order.status!=='Ready for Ship')shippingSection.current?.scrollIntoView({block:'center',behavior:'smooth'});onUpdateStatus(order.id,status);}}
                  className={`px-3 py-1.5 rounded-xl font-semibold text-xs transition-all cursor-pointer ${
                    order.status === status
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white border border-stone-200 text-stone-700 hover:border-stone-400'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {/* Customer Complete Details Section */}
          <div>
            <h3 className="font-serif text-sm font-bold uppercase tracking-wider text-stone-900 border-b border-stone-200 pb-2 mb-3">
              Customer Entire Details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5 p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
                <div>
                  <span className="text-[10px] text-stone-400 uppercase font-bold">Customer Name</span>
                  <p className="font-bold text-stone-900 text-sm">{order.customer.fullName}</p>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-stone-200/60">
                  <div>
                    <span className="text-[10px] text-stone-400 uppercase font-bold">Contact Phone</span>
                    <p className="font-medium text-stone-800">{order.customer.phone}</p>
                    {order.customer.alternativePhone && <p className="mt-1 text-[11px] text-stone-500">Alternative: {order.customer.alternativePhone}</p>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`tel:${order.customer.phone}`}
                      className="p-1.5 rounded-lg bg-white border border-stone-200 text-stone-700 hover:text-stone-900 hover:bg-stone-100"
                      title="Call customer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href={`https://wa.me/${order.customer.phone.replace(/\D/g, '')}?text=Hi%20${encodeURIComponent(order.customer.fullName)},%20regarding%20your%20Jame%20Bouquets%20order%20${order.orderNumber}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                      title="WhatsApp customer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                {order.customer.email && (
                  <div className="pt-1 border-t border-stone-200/60">
                    <span className="text-[10px] text-stone-400 uppercase font-bold">Email</span>
                    <p className="text-stone-700">{order.customer.email}</p>
                  </div>
                )}
              </div>

              {/* Delivery Address & Schedule */}
              <div className="space-y-2.5 p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
                <div>
                  <span className="text-[10px] text-stone-400 uppercase font-bold">Delivery Address</span>
                  <p className="text-stone-800 font-medium leading-relaxed">
                    {order.customer.deliveryAddress}
                  </p>
                  <p className="text-stone-500 text-[11px]">
                    {order.customer.city} — PIN: {order.customer.pincode}
                  </p>
                </div>

                <div className="pt-1 border-t border-stone-200/60">
                  <span className="text-[10px] text-stone-400 uppercase font-bold">Preferred Schedule</span>
                  <p className="font-semibold text-stone-800">
                    {order.customer.deliveryDate ? order.customer.deliveryDate + ' (' + (order.customer.deliveryTimeSlot || 'Standard') + ')' : 'No preferred date · approximate estimate shown to customer'}
                  </p>
                </div>

                {order.customer.specialInstructions && (
                  <div className="pt-1 border-t border-stone-200/60">
                    <span className="text-[10px] text-stone-400 uppercase font-bold">Special Delivery Note</span>
                    <p className="text-stone-700 italic">{order.customer.specialInstructions}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="p-4 border border-stone-200 bg-[#FCFAF7]">
            <h3 className="font-serif text-lg text-stone-900">Contact & confirmation</h3>
            <p className="mt-2 text-sm text-stone-600">Verify payment before confirming prepaid orders. Contact the customer only if necessary.</p>
            {order.payment.expiresAt&&<section className="mt-3 space-y-2 rounded border p-3 text-sm"><p>Payment deadline: {new Date(order.payment.expiresAt).toLocaleString()}</p>{reviewDue!==null?<p role="status" className="font-semibold">{reviewDue<=Date.now()?'Payment review overdue':'Verify payment by'} · {new Date(reviewDue).toLocaleString()}</p>:<p>{paid?'Payment verified':'No payment confirmation pending'}</p>}{order.payment.transactionRef&&<p>Transaction reference: {order.payment.transactionRef}</p>}{!paid&&order.status!=='Cancelled'&&<div className="flex flex-wrap gap-2">{hoursLeft>0 && order.payment.paymentStatus==='Awaiting Payment' && <button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={async()=>{const input=window.prompt('Additional hours (1–'+hoursLeft+')',String(hoursLeft));if(input===null)return;const h=Number(input);if(!Number.isInteger(h)||h<1||h>hoursLeft){setMessage('Enter a whole number from 1 to '+hoursLeft+'.');return;}setBusy(true);try{const r=await apiPaymentWindow(order.id,'extend',h);onShipmentUpdated?.(r.order);setMessage('Payment deadline extended.');}catch(e){setMessage(e instanceof Error?e.message:'Update failed');}finally{setBusy(false);}}}>Extend deadline</button>}{order.payment.submittedAt&&<button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={async()=>{if(!window.confirm('Have you checked the receiving account and confirmed no payment arrived? Rejecting an expired claim will cancel the order and restore stock.'))return;setBusy(true);try{const r=await apiPaymentWindow(order.id,'reject',undefined,order.payment.submittedAt);onShipmentUpdated?.(r.order);setMessage('Payment claim rejected.');}catch(e){setMessage(e instanceof Error?e.message:'Update failed');}finally{setBusy(false);}}}>Reject payment claim</button>}</div>}</section>}
            <p className="mt-2 text-sm font-medium text-stone-800">Product subtotal: ₹{order.subtotal}</p>
            {order.orderType!=='Custom'&&<div className="mt-3 space-y-2"><p className="text-sm font-medium">Payment method: {isCod?'Cash on Delivery':'Prepaid (manual)'}</p><p className="text-sm">Payment status: <strong className={paid?'text-emerald-700':'text-amber-700'}>{paid?'Paid':order.payment.paymentStatus==='Refunded'?'Refunded':'Unpaid'}</strong>{isCod&&!paid?' · Collect on delivery':''}</p>{order.codHandlingCharge ? <p className="text-sm">COD handling charge: ₹{order.codHandlingCharge}</p> : null}<p className="text-sm">Amount: ₹{order.totalAmount}</p>{!paid&&order.payment.paymentStatus!=='Refunded'&&order.status!=='Cancelled'&&(isCod?order.status==='Delivered':!order.courierShipment)&&<button type="button" disabled={busy} onClick={()=>void markPaid()} className="rounded bg-stone-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Mark as Paid</button>}{paid&&!order.courierShipment&&!order.refundPending&&!order.refundRequest&&!order.delayedCancellation&&PREPARATION_STATUSES.includes(order.status)&&<button type="button" disabled={busy} onClick={()=>void markUnpaid()} className="rounded border px-4 py-2 text-xs font-semibold">Mark Unpaid</button>}{message&&<p className="text-xs" role="status">{message}</p>}</div>}
          </div>

          {order.orderType==='Custom'&&order.payment.paymentStatus==='Awaiting Payment'&&<p className="rounded border p-3 text-xs">{hasCustomQuoteConsent(order)?'Customer accepted the current quote and conditions on '+new Date(order.customDetails!.quoteConsent!.acceptedAt).toLocaleString():'Waiting for customer to accept the current quotation and conditions in order tracking.'}</p>}
          {order.orderType === 'Custom' && order.customDetails && (
            <section className="border border-[#DECBCD] bg-[#FCF7F7] p-5 sm:p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#956F75]">Custom event enquiry</p>
              <h3 className="mt-2 font-serif text-2xl text-stone-900">{order.customDetails.occasion} · {order.customDetails.flowerCount} Flowers</h3>
              <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4 text-xs">
                <div><dt className="text-stone-500">Phone call time</dt><dd className="mt-1 font-medium text-stone-900">{order.customDetails.callTimeSlot||'Not selected'}</dd></div>
                <div><dt className="text-stone-500">Flower colours</dt><dd className="mt-1 font-medium text-stone-900">{order.customDetails.flowerColors}</dd></div>
                <div><dt className="text-stone-500">Wrapper colour</dt><dd className="mt-1 font-medium text-stone-900">{order.customDetails.wrapperColor}</dd></div>
                <div><dt className="text-stone-500">Wrapper material</dt><dd className="mt-1 font-medium capitalize text-stone-900">{order.customDetails.wrapperType}</dd></div>
                {order.customDetails.wrapperCount? <div><dt className="text-stone-500">Wrappers</dt><dd className="mt-1 font-medium text-stone-900">{order.customDetails.wrapperCount}</dd></div>:null}
                <div><dt className="text-stone-500">Gypsy accents</dt><dd className="mt-1 font-medium text-stone-900">{order.customDetails.gypsy ? `${Math.ceil(order.customDetails.flowerCount / 10)} accents` : 'No'}</dd></div>
                <div><dt className="text-stone-500">Glitter</dt><dd className="mt-1 font-medium text-stone-900">{order.customDetails.glitter ? `${Math.ceil(order.customDetails.flowerCount / 20)} applications` : 'No'}</dd></div>
                <div><dt className="text-stone-500">Requested delivery</dt><dd className="mt-1 font-medium text-stone-900">{order.customer.deliveryDate}</dd></div>
                <div><dt className="text-stone-500">Approximate range</dt><dd className="mt-1 font-medium text-stone-900">{order.customDetails.pricingEstimateComplete===false?'Estimate unavailable · pricing bands need setup':`₹${order.customDetails.estimatedMin.toLocaleString('en-IN')} – ₹${order.customDetails.estimatedMax.toLocaleString('en-IN')}`}</dd></div>
                <div><dt className="text-stone-500">Final quote</dt><dd className="mt-1 font-medium text-stone-900">{order.customDetails.finalPrice?('₹'+order.customDetails.finalPrice.toLocaleString('en-IN')):'Needs admin confirmation'}</dd></div>
                <div><dt className="text-stone-500">Decoration choices</dt><dd className="mt-1 font-medium text-stone-900">{order.customDetails.decorations?Object.entries(order.customDetails.decorations).filter(([,v])=>v).map(([k])=>k==='customMessage'?'Custom message':k==='customDecoration'?'Custom decoration':k).join(', ')||'None':'Gypsy / glitter options shown above'}</dd></div>
              </dl>
              {order.customDetails.customDecoration&&<p className="mt-4 text-sm"><span className="text-stone-500">Custom decoration:</span> {order.customDetails.customDecoration}</p>}
              {order.customDetails.customMessage&&<p className="mt-2 text-sm"><span className="text-stone-500">Bouquet message:</span> {order.customDetails.customMessage}</p>}
              {order.customDetails.referenceImageUrl&&<div className="mt-5 border-t border-stone-200 pt-4"><p className="text-xs font-medium">Reference image (kept for 25 days)</p><p className="mt-1 text-xs text-stone-500">Expires {order.customDetails.referenceImageExpiresAt?new Date(order.customDetails.referenceImageExpiresAt).toLocaleDateString():'after 25 days'}</p><a className="mt-2 inline-flex items-center gap-2 text-xs text-rose-800 underline" href={order.customDetails.referenceImageUrl} target="_blank" rel="noreferrer" download><ExternalLink size={14}/> View or download reference</a></div>}
              {order.orderType==='Custom'&&!order.customDetails.finalPrice&&<div className="mt-5 border border-red-200 bg-red-50 p-4 text-xs text-red-800"><strong>Needs call and final quote.</strong> Contact the customer and save the agreed final total below.</div>}
              {order.orderType==='Custom'&&order.payment.paymentStatus!=='Verified'&&<div className="mt-5 border-t border-stone-200 pt-4"><label className="block text-xs font-medium">Final customer price including delivery (₹)<input type="number" min="1" step="1" value={customPrice} onChange={e=>setCustomPrice(e.target.value)} className="mt-2 w-full border border-stone-300 px-3 py-2 text-sm"/></label><button type="button" disabled={busy} onClick={()=>void saveCustomPrice()} className="mt-3 rounded bg-stone-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Save final price & confirm</button>{order.customDetails.finalPrice&&<button type="button" disabled={busy||!hasCustomQuoteConsent(order)} onClick={()=>void markPaid()} className="ml-2 mt-3 rounded border border-emerald-700 px-4 py-2 text-xs font-semibold text-emerald-800 disabled:opacity-50">Mark prepaid amount received</button>}</div>}
              {order.orderType==='Custom'&&<p className="mt-4 text-xs text-stone-600">Payment: {order.payment.paymentStatus==='Verified'?'Prepaid · Paid':order.customDetails.finalPrice?'Prepaid · Awaiting payment':'Prepaid after quote confirmation'}</p>}
              {order.customDetails.extraNotes && (
                <div className="mt-5 border-t border-stone-200 pt-4">
                  <p className="text-stone-500 text-xs">Additional requests</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-stone-800">{order.customDetails.extraNotes}</p>
                </div>
              )}
            </section>
          )}

          <section ref={shippingSection} className="rounded-xl border border-stone-200 p-4 space-y-3">
            {(claim||delay)&&!['Refund Completed','Cancelled - No Payment','Claim Rejected','Cancellation Rejected'].includes((claim||delay)!.status)&&<section className="space-y-3 rounded border border-stone-300 p-4 text-sm"><h3 className="font-semibold">Private refund payout & transfer</h3>{order.refundPayout?<><p>Customer selected: {order.refundPayout.method} · {order.refundPayout.masked}</p><button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={()=>void revealPayout()}>View private payout details</button></>:<p>Waiting for customer payout information. Ask the customer to submit it in their order portal.</p>}{payoutView&&payoutVersion===order.refundPayout?.version&&<div className="space-y-2 rounded border p-3"><p>Recipient: {payoutView.holder}</p>{payoutView.method==='UPI'?<p>UPI ID: {payoutView.upiId}</p>:<><p>Account number: {payoutView.accountNumber}</p><p>IFSC: {payoutView.ifsc}</p></>}<button type="button" className="underline" onClick={()=>{setPayoutView(null);setRecipientVerified(false);}}>Hide details</button><label className="flex gap-2 items-start"><input type="checkbox" checked={recipientVerified} onChange={e=>setRecipientVerified(e.target.checked)}/>I verified the recipient and will use these exact details.</label></div>}<p>After manually sending the refund, enter the actual amount, transfer date/time and transaction reference. These fields do not send money.</p><label className="block">Actual refund amount (₹)<input type="number" min="0.01" step="0.01" className="block w-full rounded border p-2" value={transferAmount} onChange={e=>setTransferAmount(e.target.value)}/></label><label className="block">Actual transfer date and time<input type="datetime-local" className="block w-full rounded border p-2" value={transferDate} onChange={e=>setTransferDate(e.target.value)}/></label><label className="block">Transaction / UTR reference<input className="block w-full rounded border p-2" maxLength={100} value={refundRef} onChange={e=>setRefundRef(e.target.value)}/></label>{message&&<p role="status">{message}</p>}</section>}
            {(failed||canReattemptDelivery(order))&&<section className="space-y-3 rounded border border-amber-200 p-4 text-sm"><h3 className="font-semibold">Failed delivery management</h3>{ndrFailureEvents(order).map(e=><p key={e.at}>{e.code} · {new Date(e.at).toLocaleString()}</p>)}{failed&&<p>Reattempt: {failed.state.replaceAll('_',' ')}{failed.reattemptAt?' · '+new Date(failed.reattemptAt).toLocaleString():''}</p>}<p>Do not classify a carrier failure as customer rejection. Verify a separate failed attempt and contact the customer before confirming cancellation.</p><label className="block">Verification / courier reference note<input className="block w-full rounded border p-2" value={refundNote} maxLength={500} onChange={e=>setRefundNote(e.target.value)}/></label>{canReattemptDelivery(order)&&<button type="button" disabled={busy} className="rounded bg-stone-900 px-3 py-2 text-white" onClick={()=>void failedAction('reattempt')}>Request second delivery attempt</button>}{(canReattemptDelivery(order)||failed?.state==='needs_reconciliation'||failed?.state==='requesting_reattempt')&&<button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={()=>void failedAction('record-reattempt')}>Record verified manual reattempt</button>}{canResolveFailedDelivery(order)&&<button type="button" disabled={busy} className="rounded border border-red-400 px-3 py-2 text-red-700" onClick={()=>void failedAction('confirm-customer-failure')}>Confirm customer-side second failure</button>}{failed?.state==='needs_reconciliation'&&<p>Check Shadowfax360 before sending another request; booking outcome uncertain.</p>}{message&&<p role="status">{message}</p>}</section>}
            {order.courierShipment?.trackingCode==='lost'&&!delay?.lostAt&&!['Delivered','Cancelled'].includes(order.status)&&<section className="space-y-2 rounded border border-red-200 p-4 text-sm"><h3 className="font-semibold">Confirmed parcel loss</h3><p>Shadowfax reports this shipment as lost. No reverse pickup or physical return is required.</p><button type="button" disabled={busy} onClick={()=>void recordLoss()} className="rounded bg-stone-900 px-3 py-2 text-white">Start lost parcel resolution</button>{message&&<p role="status">{message}</p>}</section>}
            {delay&&<section className="space-y-3 rounded border border-amber-200 p-4 text-sm"><h3 className="font-semibold">{delay.lostAt?'Lost parcel resolution':delay.kind==='failed_delivery'?'Failed delivery cancellation':'Delayed order cancellation'}</h3><p><strong>{delay.status}</strong></p>{delay.shippedAt&&<p>Dispatched: {new Date(delay.shippedAt).toLocaleString()}</p>}{delay.lostAt&&<p>Carrier confirmed loss: {new Date(delay.lostAt).toLocaleString()}</p>}{delay.paymentReviewRequired&&<p className="text-red-700">Payment needs reconciliation. Do not mark a refund complete without verified receipt.</p>}<p>Requested: {new Date(delay.requestedAt).toLocaleString()}</p><p>Review deadline: {new Date(delay.reviewDueAt).toLocaleString()}</p>{delay.refundDueAt&&<p>Refund deadline: {new Date(delay.refundDueAt).toLocaleString()}</p>}<p>{delay.reason}</p>{delay.decisionReason&&<p>{delay.decisionReason}</p>}{delay.rtoReference&&<p>Return reference: {delay.rtoReference}</p>}{delay.amount!==undefined&&<p>Refund amount: ₹{delay.amount}</p>}{delay.transactionRef&&<p>Transfer: {delay.method} · {delay.transactionRef}</p>}{(DELAYED_CANCEL_NEXT[delay.status]||[]).length>0&&<><p>{delay.lostAt?'No return required. Send the verified prepaid refund manually, then record the transfer. No payment is sent by this panel.':'Request return to origin in Shadowfax360 for the original forward AWB. Do not book a customer reverse pickup for an undelivered order. Confirm return receipt or loss before cancellation; no money is sent by this panel.'}</p><label className="block">Decision / courier verification note<input className="block w-full rounded border p-2" value={refundNote} onChange={e=>setRefundNote(e.target.value)} maxLength={500}/></label><label className="block">Original AWB / RTO reference<input className="block w-full rounded border p-2" value={returnWaybill} onChange={e=>setReturnWaybill(e.target.value)} maxLength={100}/></label><label className="block">Refund method<select className="block w-full rounded border p-2" value={refundMethod} onChange={e=>setRefundMethod(e.target.value as 'UPI'|'Bank transfer')}><option>UPI</option><option>Bank transfer</option></select></label><label className="block">Actual transfer reference<input className="block w-full rounded border p-2" value={refundRef} onChange={e=>setRefundRef(e.target.value)} maxLength={100}/></label><div className="flex flex-wrap gap-2">{DELAYED_CANCEL_NEXT[delay.status].map(status=><button type="button" key={status} disabled={busy} className="rounded border px-3 py-2 disabled:opacity-50" onClick={()=>void changeDelay(status)}>{status}</button>)}</div></>}{message&&<p role="status">{message}</p>}</section>}
            {!!order.orderMailEvents?.length&&<section className="space-y-2 rounded border p-4 text-xs"><h3 className="font-semibold">Order email delivery</h3>{order.orderMailEvents.map(event=>{const state=order.orderMailState?.[event]?.state||'Queued';return <div key={event} className="flex flex-wrap items-center justify-between gap-2"><span>{ORDER_MAIL_LABELS[event]} · {state}</span>{state==='failed'&&<button type="button" disabled={busy} className="underline" onClick={async()=>{setBusy(true);try{const r=await apiRetryOrderEmail(order.id,event);onShipmentUpdated?.(r.order);setMessage('Email queued for retry.');}catch(e){setMessage(e instanceof Error?e.message:'Could not queue email.');}finally{setBusy(false);}}}>Retry email</button>}{['uncertain','sending'].includes(state)&&<span>Check order inbox before retrying</span>}</div>})}</section>}
            {claim&&<section className="space-y-3 rounded border border-rose-200 p-4 text-sm"><h3 className="font-semibold">{claim.kind==='pre_dispatch'?'Cancellation refund':'Refund management'}</h3><p><strong>{claim.status}</strong> · {claim.reason}</p><p>{claim.details}</p><p>Requested: {new Date(claim.requestedAt).toLocaleString()}</p>{[['Review',claim.reviewDueAt],['Pickup request',claim.pickupDueAt],['Refund',claim.refundDueAt]].filter(([,date])=>date).map(([label,date])=><p key={label}>{label} deadline: {new Date(date!).toLocaleString()}</p>)}<p>{Number.isFinite(refundAmount)?'Full refund including fees after payment verification: ₹'+refundAmount:'Reconcile order totals before refunding.'}</p>{claim.evidenceReceived&&<button type="button" className="underline" onClick={()=>void apiDownloadRefundEvidence(order.id).catch(e=>setMessage(e.message))}>Download private evidence</button>}<p>{claim.kind==='pre_dispatch'?'No return required. Send the full verified payment back, then record the transfer reference.':'Check email for larger videos. Use the Shadowfax booking button or manually book in Shadowfax360 and record the verified reference.'} No payment is sent by this panel.</p>{claim.returnWaybill&&<p>Reverse pickup reference: {claim.returnWaybill}</p>}{claim.reverseTrackingStatus&&<p>Courier: {claim.reverseTrackingStatus}</p>}{claim.reverseBookingState==='needs_reconciliation'&&<p className="text-red-700">Check Shadowfax360 for {claim.reverseClientId} before any further action. Do not rebook blindly.</p>}{claim.kind!=='pre_dispatch'&&claim.status==='Refund Approved'&&!claim.reverseBookingState&&!claim.returnWaybill&&<button type="button" disabled={busy} onClick={()=>void reverseAction('reverse-pickup')} className="rounded bg-stone-900 px-3 py-2 text-white">Book Shadowfax reverse pickup</button>}{claim.returnWaybill&&claim.reverseClientId&&<button type="button" disabled={busy} onClick={()=>void reverseAction('reverse-track')} className="rounded border px-3 py-2">Refresh reverse tracking</button>}{claim.decisionReason&&<p>Decision: {claim.decisionReason}</p>}{claim.transactionRef&&<p>Transfer: {claim.method} · {claim.transactionRef} · ₹{claim.amount}</p>}{claim.status!=='Refund Completed'&&<><label className="block">Decision / failure reason<input className="block w-full rounded border p-2" value={refundNote} onChange={e=>setRefundNote(e.target.value)} maxLength={500}/></label>{claim.kind!=='pre_dispatch'&&<label className="block">Verified return AWB / pickup reference<input className="block w-full rounded border p-2" value={returnWaybill} onChange={e=>setReturnWaybill(e.target.value)} maxLength={100}/></label>}<label className="block">Manual refund method<select className="block w-full rounded border p-2" value={refundMethod} onChange={e=>setRefundMethod(e.target.value as 'UPI'|'Bank transfer')}><option>UPI</option><option>Bank transfer</option></select></label><label className="block">Transfer reference (only after sending money)<input className="block w-full rounded border p-2" value={refundRef} onChange={e=>setRefundRef(e.target.value)} maxLength={100}/></label><div className="flex flex-wrap gap-2">{refundNext(claim).map(status=><button key={status} type="button" disabled={busy} onClick={()=>void changeRefund(status)} className="rounded border px-3 py-2 disabled:opacity-50">{status}</button>)}</div></>}{message&&<p role="status">{message}</p>}</section>}<div className="space-y-3 border-b pb-4"><h3 className="font-semibold">Payment and historical exchange progress</h3><label className="block text-xs">Payment status<select className="block w-full rounded border p-2" value={order.paymentProgress||''} disabled={busy} onChange={async e=>{const status=e.target.value;if(!status||!confirm('Confirm payment progress: '+status+'?'))return;setBusy(true);try{const r=await apiOrderProgress(order.id,'payment',status);onShipmentUpdated?.(r.order);}catch(err){setMessage(err instanceof Error?err.message:'Update failed');}finally{setBusy(false);}}}><option value="">No additional payment update</option>{PAYMENT_PROGRESS.map(s=><option key={s}>{s}</option>)}</select></label>{order.exchangeRequest&&<label className="block text-xs">Exchange status · {order.exchangeRequest.reason}<p>{order.exchangeRequest.details}</p><select className="block w-full rounded border p-2" value={order.exchangeRequest.status} disabled={busy} onChange={async e=>{setBusy(true);try{const r=await apiOrderProgress(order.id,'exchange',e.target.value);onShipmentUpdated?.(r.order);}catch(err){setMessage(err instanceof Error?err.message:'Update failed');}finally{setBusy(false);}}}>{EXCHANGE_STATUSES.map(s=><option key={s}>{s}</option>)}</select></label>}</div><h3 className="font-semibold">Shipment management</h3><CarrierTracking order={order}/>{readyShipIntent&&<p className="text-sm font-medium text-violet-700" role="status">Ready for Ship: confirm the packed parcel, payment, date and courier charge below. The order status changes only after the courier accepts the shipment.</p>}<p className="text-sm font-medium">Delivery method: {order.deliveryMode==="express"?"Express":order.deliveryMode==="local"||order.shippingEstimate?.localDelivery?"Local":"Standard"}</p>{order.shippingEstimate?.estimatedDeliveryDate&&<p className="text-xs text-stone-600">Checkout arrival estimate: {order.shippingEstimate.estimatedDeliveryDate} · Preparation {order.shippingEstimate.preparationDays??3} days</p>}<p className="text-xs text-stone-600">Courier order reference: {order.orderNumber}</p>
            {order.shippingEstimate?.localDelivery||order.customer.pincode==='742101'?<p className="text-sm">Local delivery — arrange yourself, no courier pickup.</p>:<>
              <p className="text-sm">Customer delivery fee: ₹{order.deliveryFee} · Checkout courier estimate: {order.shippingEstimate?.shippingCharge!=null?'₹'+order.shippingEstimate.shippingCharge:'Pending parcel quote'}</p>
              {order.courierShipment?<div className="space-y-2 text-sm"><p>Carrier status: {order.courierShipment.trackingStatus||order.courierShipment.state.replaceAll('_',' ')}</p>{order.courierShipment.waybill&&<p>AWB: {order.courierShipment.waybill}</p>}{order.courierShipment.pickupId&&<p>Pickup ID: {order.courierShipment.pickupId}</p>}<p>Courier estimate ₹{order.courierShipment.estimatedCourierFee}. Check the original courier portal for label, pickup and final billing.</p><a href="https://shadowfax360.in/" target="_blank" rel="noreferrer" className="underline">Shadowfax360</a></div>:['Order Placed','Pending'].includes(order.status)&&<>
              <p className="text-xs text-stone-500">Confirm the actual exterior measurements of one packed box. The checkout estimate is not the final carrier invoice.</p>
              <div className="grid grid-cols-2 gap-2">{([['parcelLengthCm','Length (cm)'],['parcelWidthCm','Width (cm)'],['parcelHeightCm','Height (cm)'],['parcelWeightGrams','Weight (g)']] as const).map(([key,label])=><label key={key} className="text-xs">{label}<input type="number" min="0.01" step="any" value={parcel[key]||''} onChange={e=>{setParcel(p=>({...p,[key]:Number(e.target.value)}));setCourierFee(null);}} className="block w-full rounded border p-2"/></label>)}</div>
              {validParcel(parcel)&&<p className="text-xs">Estimated chargeable weight: {chargeableGrams(parcel)} g</p>}
              <button disabled={busy||!validParcel(parcel)} onClick={()=>void quote()} className="rounded border px-3 py-2 text-sm disabled:opacity-50">Recalculate courier charge</button>
              {courierFee!==null&&<p className="text-sm font-semibold">Courier estimate ₹{courierFee} · Store contribution if higher than customer fee: ₹{Math.max(0,courierFee-order.deliveryFee)}</p>}
              <div className="grid grid-cols-2 gap-2"><label className="text-xs">Pickup date<input type="date" value={pickupDate} onChange={e=>setPickupDate(e.target.value)} className="block w-full rounded border p-2"/></label><label className="text-xs">Pickup time (Delhivery; Shadowfax uses assigned or configured slot)<input type="time" value={pickupTime} onChange={e=>setPickupTime(e.target.value)} className="block w-full rounded border p-2"/></label></div>
              <p className="text-sm font-medium">{isCod?`COD · Shadowfax will collect ₹${order.totalAmount}`:paid?'Prepaid · Payment verified':'Prepaid · Mark as Paid above before shipping'}</p>
              <label className="flex gap-2 text-xs"><input type="checkbox" checked={single} onChange={e=>setSingle(e.target.checked)}/> All items packed in one box and ready for collection</label>
              <button disabled={busy||attempted||courierFee===null||!dispatchAllowed||!single} onClick={()=>void dispatch()} className="rounded bg-stone-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">Confirm Ready for Ship — request pickup</button>
              </>}{message&&<p role="status" className="text-sm text-stone-700">{message}</p>}
            </>}
          </section>
          {/* Ordered Products List */}
          <div>
            <h3 className="font-serif text-sm font-bold uppercase tracking-wider text-stone-900 border-b border-stone-200 pb-2 mb-3">
              Ordered Products ({order.items.length})
            </h3>

            <div className="space-y-2">
              {order.items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl border border-stone-200 bg-white flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    {item.bouquet.imageUrl ? (
                      <img
                        src={item.bouquet.imageUrl}
                        alt={item.bouquet.title}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-xl object-cover border border-stone-200"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center border border-rose-200 bg-rose-50 text-[10px] font-semibold uppercase tracking-wider text-rose-800">Custom</div>
                    )}
                    <div>
                      <h4 className="font-bold text-stone-900">{item.bouquet.title}</h4>
                      <p className="text-[11px] text-stone-500">
                        Qty: <strong className="text-stone-800">{item.quantity}</strong> × ₹{item.bouquet.price} • {item.selectedSize ? (productSizeFor(item.bouquet, item.selectedSize)?.name || PRODUCT_SIZE_LABELS[item.selectedSize]) + ' · ' : ''}{item.bouquet.flowerCount} flowers
                      </p>
                    </div>
                  </div>

                  <div className="text-right font-bold text-stone-900 text-sm shrink-0">
                    ₹{item.bouquet.price * item.quantity}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-between border-t border-stone-200 pt-4 text-sm text-stone-800">
              <span>{order.orderType === 'Custom' ? 'Estimated price range' : 'Products subtotal'}</span>
              <strong>{order.orderType === 'Custom' && order.customDetails
                ? `₹${order.customDetails.estimatedMin.toLocaleString('en-IN')} – ₹${order.customDetails.estimatedMax.toLocaleString('en-IN')}`
                : `₹${order.subtotal}`}</strong>
            </div>
            {order.orderType !== 'Custom' && <>
              <div className="mt-2 flex justify-between text-sm"><span>Delivery</span><strong>{order.deliveryFee ? `₹${order.deliveryFee}` : 'Free Delivery'}</strong></div>
              {Boolean(order.discountAmount) && <div className="mt-2 flex justify-between text-sm"><span>Offer discount</span><strong>−₹{order.discountAmount}</strong></div>}
              <div className="mt-2 flex justify-between text-sm"><span>Total</span><strong>₹{order.totalAmount}</strong></div>
            </>}
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-stone-100 border-t border-stone-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs uppercase tracking-wider cursor-pointer"
          >
            Close Details
          </button>
        </div>

      </div>
    </div>
  );
}
