import {openOrderInvoice} from '../services/orderInvoice';
import {invoiceModel} from '../../shared/orderInvoice';
import CustomQuoteConsent from './CustomQuoteConsent';
import OrderCustomerActions from './OrderCustomerActions';
import CarrierTracking from './CarrierTracking';
import CustomerCopy from './CustomerCopy';
import { PRODUCT_SIZE_LABELS, productSizeFor } from '../../shared/productSizes';
import { useState, useEffect, type FormEvent } from 'react';
import { X, Search, CheckCircle2, Clock, Truck, XCircle, PackageCheck, MapPin, Calendar, Phone, ArrowRight, FileText, Mail, Instagram, ChevronRight, RefreshCw, ArrowLeft } from 'lucide-react';
import { Order, OrderStatus, StoreSettings, UserAccount } from '../types';
import { apiLookupOrder } from '../services/api';

interface OrderTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSignIn: () => void;
  orders: Order[];
  activeUser: UserAccount | null;
  storeSettings: StoreSettings;
  preselectedOrderId?: string;
  page?: boolean;
}

export default function OrderTrackingModal({
  isOpen,
  onClose,
  onSignIn,
  orders,
  activeUser,
  preselectedOrderId, page=false,
}: OrderTrackingModalProps) {
  const [searchQuery, setSearchQuery] = useState(preselectedOrderId || '');
  const [requestedReference, setRequestedReference] = useState(preselectedOrderId || '');
  const [refreshCount, setRefreshCount] = useState(0);
  const [lookup, setLookup] = useState<{ reference: string; email: string; order?: Order; error?: string } | null>(null);
  const email = activeUser?.email.toLowerCase();
  const userPastOrders = email ? orders.filter(order => order.customer?.email?.toLowerCase() === email).slice().sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)) : [];
  const reference = requestedReference;
  const currentLookup = lookup?.reference === reference && lookup.email === email ? lookup : null;
  const selectedOrder = currentLookup?.order ?? null;
  useEffect(()=>{setSearchQuery(preselectedOrderId||'');setRequestedReference(preselectedOrderId||'');setLookup(null);},[preselectedOrderId,email]);

  useEffect(() => {
    if (!isOpen || !email || !reference) return;
    let cancelled = false;
    const refresh = async (initial: boolean) => {
      try{const result = await apiLookupOrder(reference);
      if (cancelled) return;
      if (result.success && result.order) setLookup({ reference, email, order: result.order });
      else if (initial) setLookup({ reference, email, error: result.error || 'Could not load this order.' });}catch{if(!cancelled&&initial)setLookup({reference,email,error:'Could not load this order. Try again.'});}
    };
    void refresh(true);
    const timer = window.setInterval(() => void refresh(false), 30000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [isOpen, email, reference, refreshCount]);

  if (!isOpen) return null;

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setRequestedReference(searchQuery.trim());
    setLookup(null);
    setRefreshCount(count => count + 1);
  };

  const getStatusStepIndex = (status: OrderStatus): number => {
    switch (status) {
      case 'Order Placed':
        return 1;
      case 'Pending':
        return 2;
      case 'Ready for Ship':
        return 3;
      case 'Delivered':
        return 4;
      case 'Cancelled':
        return -1;
      default:
        return 1;
    }
  };

  const currentStep = selectedOrder ? getStatusStepIndex(selectedOrder.status) : 1;

  return (
    <div className={page?'mx-auto min-h-[65vh] max-w-5xl px-3 py-5 sm:px-6 sm:py-10':'fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200'}>
      <div data-flow-box="tracking.panel" className={'jb-customer-panel relative w-full bg-white rounded-2xl border border-stone-200 overflow-hidden '+(page?'':'max-w-2xl shadow-2xl my-8')}>
        
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-rose-50 via-white to-amber-50 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
              <PackageCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-bold text-stone-900">
                <CustomerCopy id="tracking.heading" fallback="Track Your Order"/>
              </h2>
              <p className="text-xs text-stone-500">
                <CustomerCopy id="tracking.description" fallback="Order progress, courier updates and estimated delivery"/>
              </p>
            </div>
          </div>
          <button
            data-studio-action="close-tracking" onClick={onClose} type="button" aria-label={page?'Back to shop':'Close tracking'}
            className="p-2 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-100 transition-colors"
          >
            {page?<ArrowLeft className="w-5 h-5"/>:<X className="w-5 h-5"/>}
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-6 border-b border-stone-100 bg-stone-50/50">
          <form data-flow-box="tracking.form" onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
              <input
                type="text"
                aria-label="Order reference"
                placeholder="Enter your order reference"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-3 py-2.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-rose-700 text-white font-semibold text-xs transition-colors shrink-0 cursor-pointer"
            >
              Track
            </button>
          </form>

          {!email && <p className="mt-3 text-xs text-stone-600">
            <button type="button" onClick={onSignIn} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"><CustomerCopy id="tracking.signIn" fallback="Sign in"/></button>
            {' with the email used at checkout to track your order.'}
          </p>}
          {email && reference && !currentLookup && <p role="status" className="mt-3 text-xs text-stone-600">Checking order status…</p>}
          {currentLookup?.error && <p role="alert" className="mt-3 text-xs text-rose-800">{currentLookup.error}</p>}

          {userPastOrders.length > 0 && <section className="mt-5 space-y-3" aria-label="Choose an order to track">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-stone-800">Select an order to track</h3>{reference&&<button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50" onClick={()=>{setSearchQuery('');setRequestedReference('');setLookup(null);}}>Clear selection</button>}</div>
            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-3">
              {userPastOrders.map(ord=>{const image=ord.items?.[0]?.bouquet?.imageUrl;const title=ord.items?.[0]?.bouquet?.title||'Your order';const selected=reference===ord.orderNumber;return <button type="button" key={ord.id} aria-pressed={selected} onClick={()=>{setSearchQuery(ord.orderNumber);setRequestedReference(ord.orderNumber);setLookup(null);setRefreshCount(n=>n+1);}} className={'snap-start flex w-[260px] max-w-[85vw] shrink-0 items-center gap-3 rounded-xl border p-3 text-left focus-visible:outline focus-visible:outline-2 '+(selected?'border-rose-700 bg-rose-50':'border-stone-200 bg-white hover:border-stone-400')}>
              {image?<img src={image} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-lg object-cover"/>:<PackageCheck className="h-10 w-10 shrink-0 text-stone-400"/>}<span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{title}</span><span className="block break-all text-[11px] text-stone-500">{ord.orderNumber}</span><span className="mt-1 block text-xs font-medium text-stone-700">{ord.status} · ₹{ord.totalAmount}</span></span><ChevronRight size={17} className="shrink-0"/></button>;})}
            </div></section>}

        </div>

        {/* Order Details Body */}
        <div className={'p-4 sm:p-8 space-y-6 '+(page?'':'overflow-y-auto max-h-[48vh] sm:max-h-[60vh]')}>
          {!selectedOrder ? (
            <div className="text-center py-12 space-y-3">
              <p className="text-sm font-semibold text-stone-700">{!email ? 'Sign in to see your delivery updates' : currentLookup?.error ?
                <CustomerCopy id={"tracking.1"} fallback={"Could not load order tracking"}/> :
                reference ? 'Loading delivery updates' : 'Choose an order to see its tracking details'}</p>
              <p className="text-xs text-stone-400 max-w-sm mx-auto">
                Use the order reference from your confirmation.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              
              {/* Order Meta Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-stone-50 border border-stone-200">
                <div>
                  <span className="text-[10px] font-bold tracking-wider uppercase text-stone-500">
                    Order Reference
                  </span>
                  <p className="font-mono text-xl font-bold text-stone-900">
                    {selectedOrder.orderNumber}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Placed on {new Date(selectedOrder.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>

                <div className="sm:text-right">
                  <span className="text-[10px] font-bold tracking-wider uppercase text-stone-500">
                    {selectedOrder.orderType === 'Custom' ? 'Estimated quote' : 'Total Amount'}
                  </span>
                  <p className="text-xl font-bold text-rose-700">
                    {selectedOrder.orderType === 'Custom' ? `₹${selectedOrder.customDetails?.estimatedMin?.toLocaleString('en-IN')} – ₹${selectedOrder.customDetails?.estimatedMax?.toLocaleString('en-IN')}` : `₹${selectedOrder.totalAmount.toLocaleString('en-IN')}`}
                  </p>
                  <span className="inline-block text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md mt-0.5">
                    {selectedOrder.orderType==='Custom'?'Quote pending':`${selectedOrder.payment.method==='COD'?'Cash on Delivery':'Prepaid'} · ${selectedOrder.payment.paymentStatus==='Verified'?'Paid':selectedOrder.payment.paymentStatus==='Refunded'?'Refunded':'Unpaid'}`}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2"><button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50" onClick={()=>setRefreshCount(n=>n+1)}><RefreshCw size={16}/>Refresh tracking</button>{email&&currentLookup?.order&&invoiceModel(currentLookup.order)&&<button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50" onClick={()=>{try{openOrderInvoice(currentLookup.order!);}catch(e){window.alert(e instanceof Error?e.message:'Invoice unavailable.');}}}><FileText size={16}/>View invoice</button>}</div>
              <CarrierTracking order={selectedOrder}/>
              {email&&currentLookup?.order&&<CustomQuoteConsent key={'quote-'+selectedOrder.id} order={selectedOrder} onUpdated={order=>setLookup({reference,email,order})}/>}
              {email&&currentLookup?.order&&<OrderCustomerActions key={selectedOrder.id} order={selectedOrder} onUpdated={order=>setLookup({reference,email,order})}/> }
              {/* Status Stepper: Order Placed | Pending | Delivered | Cancelled */}
              {selectedOrder.status === 'Cancelled' ? (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center gap-3 text-red-800">
                  <XCircle className="w-6 h-6 text-red-600 shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider">Order Status: Cancelled</h4>
                    <p className="text-xs text-red-700 mt-0.5">
                      This order has been cancelled. Contact our team if you need assistance.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-2">
                  <div className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-4">
                    Tracking Progress:
                  </div>

                  <div className="relative flex items-center justify-between">
                    {/* Progress Bar Background */}
                    <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-1 bg-stone-200 z-0" />
                    
                    {/* Active Progress Fill */}
                    <div
                      className="absolute left-6 top-1/2 -translate-y-1/2 h-1 bg-rose-500 z-0 transition-all duration-500"
                      style={{
                        width:
                          currentStep === 1
                            ? '10%'
                            : currentStep === 2
                            ? '34%'
                            : currentStep === 3 ? '66%' : '88%',
                      }}
                    />

                    {/* Step 1: Order Placed */}
                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                          currentStep >= 1
                            ? 'bg-rose-600 text-white shadow-md ring-4 ring-rose-100'
                            : 'bg-stone-100 text-stone-400'
                        }`}
                      >
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-stone-900 mt-2">Order Placed</span>
                      <span className="text-[10px] text-stone-500">Details Received</span>
                    </div>

                    {/* Step 2: Pending */}
                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                          currentStep >= 2
                            ? 'bg-amber-500 text-white shadow-md ring-4 ring-amber-100'
                            : 'bg-stone-100 text-stone-400'
                        }`}
                      >
                        <Clock className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-stone-900 mt-2">Pending</span>
                      <span className="text-[10px] text-stone-500">Hand-rolling Ribbons</span>
                    </div>

                    {/* Step 3: Ready for Ship */}
                    <div className="relative z-10 flex flex-col items-center text-center"><div className={`w-10 h-10 rounded-full flex items-center justify-center ${currentStep>=3?'bg-violet-600 text-white':'bg-stone-100 text-stone-400'}`}><Truck className="w-5 h-5"/></div><span className="text-xs font-bold text-stone-900 mt-2">Ready for Ship</span><span className="text-[10px] text-stone-500">Packed</span></div>
                    {/* Step 4: Delivered */}
                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                          currentStep >= 4
                            ? 'bg-emerald-600 text-white shadow-md ring-4 ring-emerald-100'
                            : 'bg-stone-100 text-stone-400'
                        }`}
                      >
                        <Truck className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-stone-900 mt-2">Delivered</span>
                      <span className="text-[10px] text-stone-500">Received with Joy</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Items List */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-600 mb-3">
                  Bouquet Items:
                </h4>
                <div className="space-y-2.5">
                  {selectedOrder.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-stone-200/80 bg-stone-50/50 flex items-center gap-3"
                    >
                      {item.bouquet.imageUrl && <img
                        src={item.bouquet.imageUrl}
                        alt={item.bouquet.title}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-lg object-cover border border-stone-200"
                      />}
                      <div className="flex-1 min-w-0 text-xs">
                        <p className="font-bold text-stone-900 truncate">{item.bouquet.title}</p>
                        <p className="text-stone-500 text-[11px]">
                          {selectedOrder.orderType === 'Custom' ? `${item.bouquet.flowerCount} custom flowers · Enquiry` :
                            `${item.quantity} piece(s) · ${item.selectedSize ? (productSizeFor(item.bouquet, item.selectedSize)?.name || PRODUCT_SIZE_LABELS[item.selectedSize]) + ' · ' : ''}${item.bouquet.category.toLowerCase().includes('keychain') ? 'Handmade keepsake' : item.bouquet.flowerCount + ' handmade flowers'}`}
                        </p>
                      </div>
                      <span className="font-bold text-stone-900 text-xs shrink-0">
                        {selectedOrder.orderType === 'Custom' ? 'Quote pending' : `₹${(item.bouquet.price * item.quantity).toLocaleString('en-IN')}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Contact-first ordering: no payment is taken on the website. */}
              <div className="p-4 border border-stone-200 bg-[#FAF8F5] text-sm text-stone-700">
                <p className="font-medium text-stone-900">{selectedOrder.orderType === 'Custom' ? 'Final price confirmed by our team' : `Products subtotal · ₹${selectedOrder.subtotal.toLocaleString('en-IN')}`}</p>
                <p className="mt-1 text-xs text-stone-500">{selectedOrder.orderType==='Custom'?'Our team will contact you to confirm the quote.':selectedOrder.payment.paymentStatus==='Verified'?'Payment received.':selectedOrder.payment.paymentStatus==='Refunded'?'Payment refunded.':selectedOrder.payment.method==='COD'?'Pay the order amount on delivery.':selectedOrder.payment.expiresAt?'Complete the payment before the deadline. We will verify it manually.':'Our team will contact you to arrange prepaid payment before dispatch.'}</p>
              </div>

              {selectedOrder.payment.expiresAt&&<a className="block rounded-lg bg-[#650c2c] px-4 py-3 text-center text-white text-sm" href={'/payment?order='+encodeURIComponent(selectedOrder.id)}>View payment details</a>}
              {/* Delivery Details Card */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-stone-200 bg-white">
                  <div className="flex items-center gap-1.5 font-bold text-stone-800 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-rose-600" />
                    <span><CustomerCopy id={"tracking.2"} fallback={"Delivery Address"}/></span>
                  </div>
                  <p className="text-stone-700">{selectedOrder.customer.deliveryAddress}</p>
                  <p className="text-stone-500 text-[11px]">
                    {[selectedOrder.customer.city, selectedOrder.customer.pincode].filter(Boolean).join(' · ')}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-stone-200 bg-white">
                  <div className="flex items-center gap-1.5 font-bold text-stone-800 mb-1">
                    <Calendar className="w-3.5 h-3.5 text-rose-600" />
                    <span><CustomerCopy id={"tracking.3"} fallback={"Requested Delivery Date"}/></span>
                  </div>
                  <p className="text-stone-700 font-medium">{selectedOrder.customer.deliveryDate || 'To be confirmed'}</p>
                  <p className="text-stone-500 text-[11px]">
                    {selectedOrder.customer.deliveryTimeSlot || 'Standard Delivery'}
                  </p>
                </div>
              </div>

              {/* Contact Shop for Updates */}
              <div className="p-4 bg-stone-100/70 rounded-2xl flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-stone-800"><CustomerCopy id={"trackingExtra.1"} fallback={"Need immediate help with this order?"}/></p>
                  <p className="text-stone-500 text-[11px]"><CustomerCopy id={"trackingExtra.2"} fallback={"Contact Jame Bouquets ribbon studio"}/></p>
                </div>
                <div className="flex flex-wrap gap-2"><a className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50" href={'mailto:mail@jamebouquets.in?subject='+encodeURIComponent('Order '+selectedOrder.orderNumber)}><Mail size={16}/>Email us</a><a className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50" href="https://www.instagram.com/jamebouquets" target="_blank" rel="noopener noreferrer"><Instagram size={16}/>Instagram</a></div>
              </div>

            </div>
          )}
        </div>

      </div>
    </div>
  );
}
