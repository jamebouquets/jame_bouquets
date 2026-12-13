import {paymentHoursFor} from '../../shared/paymentWindow';
import {discountPercent} from '../../shared/productSizes';
import { completeAddress } from '../../shared/checkoutFields';
import { deliveryPinFor, rememberDeliveryPin } from '../deliveryPin';
import {calculateCodCharge} from '../../shared/codCharge';
import {validIndianMobile,validEmail} from '../../shared/customerInputValidation';
import {storefrontTransition} from '../services/storefrontMotion';
import {orderConsentInput} from '../../shared/orderConsent';
import { DELIVERY_ADDRESS_LIMIT, normalizeDeliveryAddress, normalizeDeliveryAddressBook, type SavedDeliveryAddress } from '../../shared/deliveryAddress';
import type { DeliveryMode } from '../../shared/deliveryModes';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, PackageCheck, X } from 'lucide-react';
import { CartItem, CustomerDetails, Order, StoreSettings, UserAccount } from '../types';
import { apiSaveDeliveryAddress, apiValidateCoupon, apiCartShippingQuote, apiShippingLocation, type CartCourierQuote } from '../services/api';

interface CheckoutModalProps {
  isOpen: boolean;
  initialDeliveryMode?: DeliveryMode;
  onClose: () => void;
  cartItems: CartItem[];
  storeSettings: StoreSettings;
  activeUser: UserAccount | null;
  onAddressSaved?: (user: UserAccount) => void;
  onTrackOrder?: (orderNumber: string) => void;
  onOrderSuccess: (order: Order) => Promise<Order>;
}

const money = (amount: number) => '₹' + Number(amount || 0).toLocaleString('en-IN');
const displayDate = (date: string) => new Date(date + 'T12:00:00Z').toLocaleDateString('en-IN', {
  weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

export default function CheckoutModal({
  isOpen, initialDeliveryMode = 'standard', onClose, cartItems, storeSettings, activeUser, onAddressSaved, onTrackOrder, onOrderSuccess,
}: CheckoutModalProps) {
  const [adult,setAdult]=useState(false),[agree,setAgree]=useState(false);
  const [step, setStep] = useState<'details' | 'payment' | 'confirmed'>('details');
  const [submittedOrder, setSubmittedOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [couponText, setCouponText] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; email: string; items: string; freeDelivery?:boolean; sellingAt?:number|null; pin?:string; mode?:string } | null>(null);
  const [areaConfirmed, setAreaConfirmed] = useState(false);
  const [noPreferredDate, setNoPreferredDate] = useState(false);
  const [saveAddress, setSaveAddress] = useState(false);
  const [addressNotice, setAddressNotice] = useState('');
  const savedAddresses = normalizeDeliveryAddressBook(activeUser?.savedDeliveryAddresses || []) || [];
  const [initialPin] = useState(()=>deliveryPinFor(activeUser?.id,savedAddresses[0]?.pincode));
  const initialIndex = savedAddresses.findIndex(address=>address.pincode===initialPin);
  const initialAddress = savedAddresses[initialIndex];
  const fallbackAddress = savedAddresses.length ? '' : activeUser?.address || '';
  const legacyAddresses = [...new Set([activeUser?.address, ...(activeUser?.addresses || [])].filter((a): a is string => typeof a === 'string' && !!a.trim()))];
  const [addressSelection, setAddressSelection] = useState(()=>initialAddress?'saved:'+initialIndex:fallbackAddress?'legacy:0':'');
  const combinedAddress = !!addressSelection;
  const cityProtected = useRef(Boolean(initialAddress?.city));
  const [addressParts, setAddressParts] = useState({
    houseNumber: '',
    streetLocality: initialAddress?.deliveryAddress || fallbackAddress,
    landmark: '',
  });
  const [alternativePhone, setAlternativePhone] = useState(activeUser?.alternativePhone || '');
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [customer, setCustomer] = useState<CustomerDetails>({
    fullName: initialAddress?.fullName || activeUser?.name || '',
    email: initialAddress?.email || activeUser?.email || '',
    phone: initialAddress?.phone || activeUser?.phone || '',
    alternativePhone: '',
    deliveryAddress: initialAddress?.deliveryAddress || fallbackAddress,
    city: initialAddress?.city || '',
    pincode: initialPin,
    deliveryDate: '',
    deliveryTimeSlot: '',
    specialInstructions: '',
    giftNote: '',
  });
  const [shipping, setShipping] = useState<{ options: CartCourierQuote[]; subtotal: number; pin: string; key: string } | null>(null);
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(initialDeliveryMode);
  const [paymentMethod, setPaymentMethod] = useState<'PREPAID' | 'COD'>('PREPAID');
  const [shippingError, setShippingError] = useState('');
  const [shippingBusy, setShippingBusy] = useState(false);
  const [prepaidConfirmOpen, setPrepaidConfirmOpen] = useState(false);
  const [quoteRevision, setQuoteRevision] = useState(0);
  const redirectAction = useRef<() => void>(() => {});
  const shippingCartKey = cartItems.map(item => item.bouquet.id + ':' + item.quantity + ':' + (item.selectedSize || 'ONE')).join('|');
  const cartKey = cartItems.map(item => item.bouquet.id + ':' + (item.selectedSize || 'ONE') + ':' + item.quantity).join('|');
  const addressLine = completeAddress(addressParts,combinedAddress);
  const effectiveEmail = (customer.email.trim() || activeUser?.email || '').trim().toLowerCase();

  useEffect(() => {
    let cancelled = false;
    setShipping(null);
    setShippingError('');
    setShippingBusy(false);
    if (!isOpen || !/^[0-9]{6}$/.test(customer.pincode)) return;
    setShippingBusy(true);
    (async () => {
      try {
        const quote = await apiCartShippingQuote(customer.pincode, cartItems.map(item => ({ productId: item.bouquet.id, quantity: item.quantity, selectedSize: item.selectedSize })));
        if (!cancelled) {
          const options = quote.options;
          if (!Array.isArray(options) || !options.length) throw new Error('Delivery options unavailable. Please try again.');
          setShipping({ options, subtotal: quote.subtotal, pin: customer.pincode, key: shippingCartKey });
          setDeliveryMode(current => options.some(o => o.deliveryMode === current) ? current : options[0].deliveryMode);
        }
      } catch (err: any) {
        if (!cancelled) setShippingError(err?.message || 'Could not calculate courier charges.');
      } finally {
        if (!cancelled) setShippingBusy(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen, customer.pincode, shippingCartKey, quoteRevision]);

  useEffect(() => {
    let cancelled = false;
    const pin = customer.pincode;
    setLocationError('');
    if (cityProtected.current) { setLocationBusy(false); return; }
    if (!isOpen || !/^[0-9]{6}$/.test(pin)) {
      setLocationBusy(false);
      setCustomer(current => current.city ? { ...current, city: '' } : current);
      return;
    }
    setLocationBusy(true);
    const timer = window.setTimeout(() => {
      apiShippingLocation(pin).then(result => {
        if (cancelled || cityProtected.current) return;
        if (result.location?.trim()) {
          setCustomer(current => ({ ...current, city: result.location!.trim() }));
          setLocationError('');
        } else {
          setCustomer(current => ({ ...current, city: '' }));
          setLocationError('We could not find a city for this PIN. Check it or enter the city manually.');
        }
      }).catch(() => {
        if (!cancelled && !cityProtected.current) {
          setCustomer(current => ({ ...current, city: '' }));
          setLocationError('We could not fetch the city. Check the PIN or enter the city manually.');
        }
      }).finally(() => { if (!cancelled) setLocationBusy(false); });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [isOpen, customer.pincode,addressSelection]);

  const subtotal = shipping?.pin === customer.pincode && shipping.key === shippingCartKey
    ? shipping.subtotal
    : cartItems.reduce((sum, item) => sum + item.bouquet.price * item.quantity, 0);
  const couponIsCurrent = Boolean(appliedCoupon && appliedCoupon.email === effectiveEmail && appliedCoupon.items === cartKey && appliedCoupon.pin === customer.pincode && appliedCoupon.mode === deliveryMode);
  const validCoupon = couponIsCurrent ? appliedCoupon : null;
  const options = shipping?.pin === customer.pincode && shipping.key === shippingCartKey ? shipping.options : [];
  const validShipping = options.find(option => option.deliveryMode === deliveryMode) || null;
  const freeDeliveryEligible = validShipping?.freeDeliveryEligible === true;
  const deliveryFee = validShipping ? (validCoupon?.freeDelivery ? 0 : validShipping.customerDeliveryFee) : null;
  const minimumDeliveryDate = validShipping?.earliestDeliveryDate || validShipping?.estimatedDeliveryDate || null;
  const discount = validCoupon?.discount || 0;
  const threshold = Math.max(0, Number(storeSettings.freeDeliveryThreshold || 0));
  const codFee = paymentMethod === 'COD' && validCoupon?.sellingAt==null ? calculateCodCharge(Math.max(0,subtotal-discount)+(deliveryFee??0)) : 0;
  const totalMrp=cartItems.reduce((sum,item)=>sum+Math.max(Number(item.bouquet.price||0),Number(item.bouquet.originalPrice||0))*item.quantity,0);
  const [slide,setSlide]=useState(0);
  const [placed,setPlaced]=useState(false);
  const celebrationTimer=useRef<number|undefined>(undefined);
  useEffect(()=>()=>window.clearTimeout(celebrationTimer.current),[]);
  const slideLock=useRef(false);
  const finalTotal = deliveryFee === null ? 0 : Math.round((Math.max(0, subtotal - discount) + deliveryFee + codFee)*100)/100;
  useEffect(()=>{setAdult(false);setAgree(false);},[isOpen,finalTotal,paymentMethod]);

  const update = (key: keyof CustomerDetails, value: string) => {
    if (key === 'city') {
      cityProtected.current=true;
      setLocationBusy(false);
      setLocationError('');
    }
    if (key === 'pincode') {
      cityProtected.current=false;
      value = value.replace(/\D/g, '').slice(0, 6);
      rememberDeliveryPin(activeUser?.id,value);
    }
    if (['fullName', 'phone', 'email', 'city', 'deliveryAddress', 'pincode'].includes(key)) setAreaConfirmed(false);
    setCustomer(previous => ({ ...previous, [key]: value, ...(key === 'pincode' ? { deliveryDate: '', city:'' } : {}) }));
    if (key === 'email') setCouponError('');
  };
  const updateAddressPart = (key: keyof typeof addressParts, value: string) => {
    const next = { ...addressParts, [key]: value };
    setAddressParts(next);
    setCustomer(previous => ({ ...previous, deliveryAddress: [next.houseNumber, next.streetLocality, next.landmark].map(part => part.trim()).filter(Boolean).join(', ') }));
    setAreaConfirmed(false);
  };
  const chooseAddress = (value: string) => {
    setAddressSelection(value);
    setAreaConfirmed(false);
    setNoPreferredDate(false);
    setSaveAddress(false);
    setAppliedCoupon(null);
    setCouponError('');
    setError('');
    const selected = value.startsWith('saved:') ? savedAddresses[Number(value.slice(6))] : null;
    const legacy = value.startsWith('legacy:') ? legacyAddresses[Number(value.slice(7))] : '';
    const fields: SavedDeliveryAddress = selected || {
      fullName: activeUser?.name || '',
      email: activeUser?.email || '',
      phone: activeUser?.phone || '',
      city: '',
      deliveryAddress: legacy || '',
      pincode: '',
    };
    cityProtected.current=Boolean(fields.city);
    setAddressParts({ houseNumber: '', streetLocality: fields.deliveryAddress, landmark: '' });
    setAlternativePhone('');
    setCustomer(previous => ({ ...previous, ...fields, alternativePhone: '', deliveryDate: '' }));
    rememberDeliveryPin(activeUser?.id,fields.pincode);
  };

  const applyCoupon = async () => {
    const code = couponText.trim().toUpperCase();
    setAppliedCoupon(null);
    setCouponError('');
    if (!code) { setCouponError('Enter an offer code.'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(effectiveEmail)) {
      setCouponError('Add a valid email address to check this offer code.'); return;
    }
    setCouponBusy(true);
    try {
      const result = await apiValidateCoupon({
        code, email: effectiveEmail, pincode:customer.pincode, deliveryMode,
        items: cartItems.map(item => ({ productId: item.bouquet.id, quantity: item.quantity, selectedSize: item.selectedSize })),
      });
      if (!result.success || (!result.discountAmount&&!result.freeDelivery)) throw new Error(result.error || 'This offer is not available for your order.');
      setAppliedCoupon({ code, discount: result.discountAmount||0, email: effectiveEmail, items: cartKey, freeDelivery:result.freeDelivery===true, sellingAt:result.sellingAt, pin:customer.pincode, mode:deliveryMode });
    } catch (err: any) {
      setCouponError(err.message || 'Could not check this offer.');
    } finally {
      setCouponBusy(false);
    }
  };

  const continueToPayment = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!customer.fullName.trim() || !customer.phone.trim() || !addressLine || addressLine.length>500 || !customer.city.trim() || !/^[0-9]{6}$/.test(customer.pincode)) {
      setError('Complete your name, phone, house or flat, street or locality, delivery city and valid PIN code.');
      return;
    }
    if (!validIndianMobile(customer.phone)) {
      setError('Enter a valid phone number.');
      return;
    }
    if (alternativePhone.trim() && !validIndianMobile(alternativePhone)) {
      setError('Enter a valid alternative phone number or leave it blank.');
      return;
    }
    if (customer.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customer.email.trim())) {
      setError('Enter a valid email address or leave it blank.');
      return;
    }
    if (!areaConfirmed) {
      setError('Confirm that your delivery address and PIN code are correct.');
      return;
    }
    if (!noPreferredDate) {
      setError('Confirm that you have no preferred delivery date and understand the estimate may vary.');
      return;
    }
    if (deliveryFee === null || shippingBusy || locationBusy) {
      setError(shippingError || 'Wait for the PIN code and delivery estimate to finish checking.');
      return;
    }
    storefrontTransition('Preparing order review…',()=>{setStep('payment');window.scrollTo({top:0,behavior:'instant'});});
  };

  const submitOrder = async () => {
    if (!cartItems.length || busy || placed) return;
    if(!adult||!agree){setError('Confirm your age and accept the current order policies.');return;}
    if (!addressLine || !customer.city.trim() || !areaConfirmed || !noPreferredDate) {
      setStep('details');
      setError('Review and confirm your delivery details first.');
      return;
    }
    if (appliedCoupon && !couponIsCurrent) {
      setError('Your order details changed. Reapply the coupon before placing your order.');
      setStep('payment');
      return;
    }
    if (deliveryFee === null || shippingBusy) {
      setError(shippingError || 'Please wait for a valid courier shipping estimate.');
      return;
    }
    if (paymentMethod === 'COD' && (!validShipping?.codAvailable || Math.max(0, subtotal - discount) + deliveryFee + codFee <= 0)) {
      setError('Cash on delivery is unavailable for this order. Select prepaid.');
      return;
    }
    const orderCustomer = {
      ...customer,
      email: effectiveEmail,
      alternativePhone: alternativePhone.trim(),
      deliveryAddress: addressLine,
      deliveryDate: '',
    };
    const addressToSave = saveAddress && activeUser ? normalizeDeliveryAddress(orderCustomer) : null;
    if (saveAddress && activeUser && !addressToSave) {
      setError('Enter complete, valid delivery details to save your address.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const now = new Date().toISOString();
      const saved = await onOrderSuccess({
        id: '', orderNumber: '', createdAt: now, updatedAt: now,
        status: 'Order Placed', items: cartItems, subtotal,
        couponCode: validCoupon?.code, discountAmount: discount, deliveryMode,
        deliveryFee, codHandlingCharge: codFee, totalAmount: finalTotal,
        customer: orderCustomer,
        orderConsent:orderConsentInput(adult,agree),
        payment: { method: paymentMethod, paymentStatus: paymentMethod === 'COD' ? 'Pending on Delivery' : 'Awaiting Confirmation', paidAt: '' },
      });
      setSubmittedOrder(saved);
      setPrepaidConfirmOpen(false);
      setPlaced(true);setSlide(100);
      celebrationTimer.current=window.setTimeout(()=>setStep('confirmed'),window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:900);
      if (addressToSave) {
        try {
          const user = await apiSaveDeliveryAddress(addressToSave);
          onAddressSaved?.(user);
          setAddressNotice('Delivery address saved to your profile.');
        } catch {
          setAddressNotice('Your order was placed, but the address could not be saved. You can add it in My Profile.');
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to place your order. Please try again.');
      setQuoteRevision(value => value + 1);setSlide(0);
    } finally {
      setBusy(false);
    }
  };

  const confirmSlide=()=>{if(slideLock.current||busy||placed||!adult||!agree||deliveryFee===null||shippingBusy||couponBusy||(paymentMethod==='COD'&&!validShipping?.codAvailable))return;slideLock.current=true;setSlide(100);setError('');void submitOrder().finally(()=>{slideLock.current=false;});};
  const editAddress=()=>{setStep('details');setError('');};
  const goToOrders = () => {
    if (!submittedOrder) return;
    if(submittedOrder.payment.expiresAt){window.location.assign('/payment?order='+encodeURIComponent(submittedOrder.id));return;}
    onClose();
    if (activeUser) {
      window.location.assign('/profile?tab=orders');
    } else {
      onTrackOrder?.(submittedOrder.orderNumber);
    }
  };
  redirectAction.current = goToOrders;
  useEffect(() => {
    if (step !== 'confirmed' || !submittedOrder) return;
    const timer = window.setTimeout(() => redirectAction.current(), 6300);
    return () => window.clearTimeout(timer);
  }, [step, submittedOrder?.id]);

  const field = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    options: { type?: string; placeholder?: string; required?: boolean; inputMode?: 'text' | 'numeric' | 'tel' | 'email'; readOnly?: boolean; maxLength?: number } = {},
  ) => {
    const checkable=options.type==='tel'||options.type==='email'||options.inputMode==='numeric';
    const valid=options.type==='tel'?validIndianMobile(value):options.type==='email'?validEmail(value):options.inputMode==='numeric'?/^[1-9][0-9]{5}$/.test(value):false;
    const invalid=checkable&&!!value.trim()&&!valid;
    return <label className={'jb-checkout-field block text-xs font-medium text-stone-700 '+(label.startsWith('Phone number')||label.startsWith('Alternative phone')?'jb-phone-field':label.startsWith('House')||label.startsWith('Street')||label.startsWith('Full name')||label.startsWith('Email address')?'jb-wide-field':'')}>
      {label}{options.required ? ' *' : ''}
      <span className="jb-field-wrap"><input
        aria-invalid={invalid||undefined}
        type={options.type || 'text'}
        required={options.required}
        inputMode={options.inputMode}
        maxLength={options.maxLength}
        readOnly={options.readOnly}
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={options.placeholder}
        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base outline-none transition focus:border-[#650c2c] focus:ring-1 focus:ring-[#650c2c]/20 read-only:bg-stone-50"
      />{checkable&&value.trim()&&<span className={'jb-field-icon '+(valid?'is-valid':'is-invalid')} aria-hidden="true">{valid?'✓':'×'}</span>}</span>{invalid&&<span className="jb-field-error">Please enter a valid {options.type==='tel'?'number':options.type==='email'?'email':'PIN code'}</span>}
    </label>;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] min-h-[100dvh] overflow-y-auto bg-[#FCFAF7] text-stone-900" role="dialog" aria-modal="true" aria-label="Checkout">
      <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between border-b border-stone-200 bg-[#FCFAF7]/95 px-4 backdrop-blur sm:px-8">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-stone-500">Jame Bouquets · Checkout</p>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-stone-500">
            <span className={step === 'details' ? 'font-semibold text-[#650c2c]' : ''}>01 Delivery details</span>
            <span aria-hidden="true">/</span>
            <span className={step === 'payment' ? 'font-semibold text-[#650c2c]' : ''}>02 Review & payment</span>
            {step === 'confirmed' && <><span aria-hidden="true">/</span><span className="font-semibold text-[#650c2c]">03 Placed</span></>}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close checkout" className="grid h-10 w-10 place-items-center rounded-full text-stone-600 hover:bg-stone-200"><X size={20}/></button>
      </header>

      {step === 'details' && (
        <main className="jb-delivery-compact mx-auto w-full max-w-6xl px-4 py-4 sm:px-8 sm:py-8">
          <h1 className="mb-4 font-serif text-2xl sm:text-4xl">Delivery Details</h1>
          {activeUser && (savedAddresses.length > 0 || legacyAddresses.length > 0) && (
            <label className="mb-6 block max-w-2xl text-xs font-medium text-stone-700">Use a saved address
              <select className="mt-2 w-full border border-stone-300 bg-white px-4 py-3 text-sm" value={addressSelection} onChange={event => chooseAddress(event.target.value)}>
                <option value="">Enter a new address</option>
                {savedAddresses.map((address, index) => <option key={'saved' + index} value={'saved:' + index}>{address.label ? address.label + ' · ' : ''}{address.fullName} · {address.deliveryAddress}, {address.city} – {address.pincode}</option>)}
                {legacyAddresses.map((address, index) => <option key={'legacy' + index} value={'legacy:' + index}>{address} (complete remaining details)</option>)}
              </select>
            </label>
          )}

          <form onSubmit={continueToPayment}>
            <section className="grid gap-x-3 gap-y-3 border-y border-stone-200 py-3 md:gap-x-6 md:grid-cols-2">
              <div className="md:col-span-2"><h2 className="font-serif text-xl">Contact details</h2></div>
              {field('Full name', customer.fullName, value => update('fullName', value), { required: true, placeholder: 'Your full name', maxLength: 120 })}
              {field('Email address (optional)', customer.email, value => update('email', value), { type: 'email', placeholder: activeUser?.email || 'name@example.com', maxLength: 254 })}
              {field('Phone number', customer.phone, value => update('phone', value), { type: 'tel', inputMode: 'tel', required: true, placeholder: '+91', maxLength: 25 })}
              {field('Alt. phone (optional)', alternativePhone, setAlternativePhone, { type: 'tel', inputMode: 'tel', placeholder: 'Backup number', maxLength: 25 })}

              <div className="md:col-span-2 border-t border-stone-200 pt-3">
                <h2 className="font-serif text-xl">Delivery address</h2>
              </div>
              {combinedAddress ? <div className="md:col-span-2">
                {field('Full delivery address', addressParts.streetLocality, value => updateAddressPart('streetLocality',value), {required:true,placeholder:'House or flat, street, locality and landmark',maxLength:500})}
                <p className="mt-1 text-xs text-stone-500">Check that your house or flat number is included.</p>
              </div> : <>
              {field('House number / Flat number', addressParts.houseNumber, value => updateAddressPart('houseNumber', value), { required: true, placeholder: 'House / flat number', maxLength: 120 })}
              {field('Street / Locality', addressParts.streetLocality, value => updateAddressPart('streetLocality', value), { required: true, placeholder: 'Street, area or locality', maxLength: 250 })}</>}
              {field('PIN code', customer.pincode, value => update('pincode', value), { inputMode: 'numeric', required: true, placeholder: '6-digit PIN code', maxLength: 6 })}
              <div className="relative jb-city-field">
                {field('City', customer.city, value => update('city', value), { required: true, placeholder: locationBusy ? 'Finding city…' : 'Auto-filled', maxLength: 120 })}
                {locationBusy && <span className="absolute right-3 top-9 text-[10px] text-stone-400">Looking up</span>}
                {locationError && <p role="status" className="mt-1 text-[11px] text-amber-800">{locationError}</p>}
              </div>
              {!combinedAddress && field('Landmark (optional)', addressParts.landmark, value => updateAddressPart('landmark', value), { placeholder: 'Nearby landmark', maxLength: 120 })}
              
            </section>

            <section className="grid gap-x-3 gap-y-3 border-b border-stone-200 py-3 md:grid-cols-2">
              <h2 className="font-serif text-xl md:col-span-2">Delivery</h2>
              {options.length > 0 && (
                <fieldset className="md:col-span-2 space-y-2">
                  <legend className="sr-only">Delivery option</legend>
                  {options.map(option => (
                    <label key={option.deliveryMode} className={'flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ' + (deliveryMode === option.deliveryMode ? 'border-[#650c2c] bg-rose-50/50' : 'border-stone-200 bg-white')}>
                      <input type="radio" name="deliveryMode" checked={deliveryMode === option.deliveryMode} onChange={() => { setDeliveryMode(option.deliveryMode); setCustomer(value => ({ ...value, deliveryDate: '' })); }} className="accent-[#650c2c]"/>
                      <span className="min-w-0 flex-1 text-sm font-medium">{option.deliveryMode === 'local' ? 'Local delivery' : option.deliveryMode === 'express' ? 'Express delivery' : 'Standard delivery'}<span className="mt-1 block text-xs font-normal text-stone-500">{option.estimatedDeliveryDate ? 'Within ' + displayDate(option.estimatedDeliveryDate) : 'Date estimate pending'}</span></span>
                      <span className="text-sm font-medium">{option.customerDeliveryFee === 0 ? 'Free' : money(option.customerDeliveryFee)}</span>
                    </label>
                  ))}
                </fieldset>
              )}
              {shippingBusy && <p role="status" className="text-xs text-stone-500 md:col-span-2">Checking delivery…</p>}
              {shippingError && <p role="alert" className="text-xs text-red-700 md:col-span-2">{shippingError} <button type="button" className="underline" onClick={()=>setQuoteRevision(v=>v+1)}>Retry</button></p>}
              {threshold>0&&deliveryMode!=='express'&&<div className="jb-free-card md:col-span-2"><div className="jb-free-icon"><PackageCheck size={26}/></div><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-stone-900">{deliveryFee===0?'Free Delivery unlocked':'Free Delivery on '+money(threshold)}</p><div className="mt-2 flex items-center gap-2"><div className="jb-free-track" role="progressbar" aria-label="Free delivery progress" aria-valuemin={0} aria-valuemax={threshold} aria-valuenow={deliveryFee===0?threshold:Math.min(subtotal,threshold)}><span style={{width:(deliveryFee===0?100:Math.min(100,subtotal/threshold*100))+'%'}}/></div><span className="shrink-0 text-[11px] font-medium text-stone-700">{deliveryFee===0?'Unlocked':subtotal>=threshold?'Reached':money(threshold-subtotal)+' left'}</span></div></div></div>}
            </section>

            <div className="grid gap-2 border-b border-stone-200 py-3 md:grid-cols-2">
              <label className="flex items-start gap-2 text-xs leading-5 text-stone-700 md:col-span-2"><input type="checkbox" required checked={areaConfirmed&&noPreferredDate} onChange={e=>{setAreaConfirmed(e.target.checked);setNoPreferredDate(e.target.checked);}} className="mt-1 h-4 w-4 shrink-0 accent-blue-700"/>I confirm my delivery address and PIN are correct, have no preferred delivery date, and understand delivery estimates may vary.</label>
              {activeUser && savedAddresses.length < DELIVERY_ADDRESS_LIMIT && <label className="flex items-center gap-3 text-xs text-stone-700 md:col-span-2"><input type="checkbox" checked={saveAddress} onChange={event => setSaveAddress(event.target.checked)} className="h-4 w-4 accent-[#650c2c]"/>Save this delivery address for future orders</label>}
              {activeUser && savedAddresses.length >= DELIVERY_ADDRESS_LIMIT && <p className="text-xs text-stone-500 md:col-span-2">Address book full. Remove an address in My Profile to save another.</p>}
            </div>
            {error && <p role="alert" className="mt-5 text-sm text-red-700">{error}</p>}
            <div className="flex flex-col-reverse gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
              <button type="button" onClick={onClose} className="px-1 py-3 text-sm text-stone-600 hover:text-stone-900">Return to cart</button>
              <button type="submit" disabled={shippingBusy || locationBusy || deliveryFee === null} className="flex items-center justify-center rounded-lg bg-[#650c2c] px-8 py-3 text-sm font-semibold text-white transition hover:bg-[#4a071f] disabled:cursor-not-allowed disabled:opacity-50">Proceed to Pay</button>
            </div>
          </form>
        </main>
      )}

      {step === 'payment' && (
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
          <div className="mb-4"><button type="button" onClick={editAddress} className="mb-2 inline-flex items-center gap-1 text-xs text-stone-500"><ArrowLeft size={13}/> Delivery details</button><p className="text-[10px] uppercase tracking-[0.22em] text-[#8a6670]">Review Order and Complete Payment</p></div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,.8fr)]">
            <section>
              <h2 className="mb-4 font-serif text-xl">Cart</h2>
              <div className="divide-y divide-stone-200 border-y border-stone-200">
                {cartItems.map((item, index) => {
                  const price = Number(item.bouquet.price || 0);
                  const mrp = Math.max(price, Number(item.bouquet.originalPrice || price));
                  const quantity = item.quantity;
                  const lineDiscount = Math.max(0, mrp - price) * quantity;
                  return <article key={item.bouquet.id + '-' + item.selectedSize + '-' + index} className="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-3 py-4 sm:grid-cols-[92px_minmax(0,1fr)_auto] sm:gap-5">
                    {item.bouquet.imageUrl ? <img src={item.bouquet.imageUrl} alt="" className="h-[72px] w-[72px] object-cover sm:h-[92px] sm:w-[92px]"/> : <div className="grid h-[72px] w-[72px] place-items-center bg-stone-100"><PackageCheck size={22}/></div>}
                    <div className="min-w-0"><h3 className="truncate text-sm font-medium text-stone-900">{item.bouquet.title}</h3><p className="mt-1 text-xs text-stone-500">Quantity: {quantity}{item.selectedSize ? ' · ' + item.selectedSize : ''}</p><div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-stone-500"><span>MRP {money(mrp)} each</span>{discountPercent(price,mrp) > 0 && <span className="text-emerald-800">Discount −{money(lineDiscount)}</span>}</div></div>
                    <div className="text-right"><p className="text-sm font-semibold">{money(price * quantity)}</p>{discountPercent(price,mrp) > 0 && <p className="mt-1 text-[10px] text-stone-400 line-through">{money(mrp * quantity)}</p>}</div>
                  </article>;
                })}
              </div>

              <section aria-label="Apply an offer code" className="mt-4 rounded-xl border border-stone-200 bg-white p-3"><label htmlFor="checkout-coupon" className="block text-sm font-medium">Have a Coupon Code?</label>
                <div className="mt-3 flex max-w-lg gap-2">
                  <input id="checkout-coupon" type="text" maxLength={30} autoCapitalize="characters" value={couponText} onChange={event => { setCouponText(event.target.value.toUpperCase()); setAppliedCoupon(null); setCouponError(''); }} placeholder="Enter code" className="min-w-0 flex-1 border border-stone-300 bg-white px-3 py-3 text-sm uppercase tracking-wide outline-none focus:border-[#650c2c]"/>
                  <button type="button" aria-busy={couponBusy} disabled={couponBusy || !couponText.trim()} onClick={applyCoupon} className="rounded-lg bg-[#650c2c] px-5 py-3 text-xs font-medium text-white hover:bg-[#4a071f] disabled:opacity-40">{couponBusy && <span className="jb-touch-spinner" aria-hidden="true"/>}{couponBusy ? 'Checking…' : 'Apply'}</button>
                </div>
                {!effectiveEmail && <p className="mt-2 text-[11px] text-stone-500">An email address is required to validate a coupon code.</p>}
                {couponError && <p role="alert" className="mt-2 text-xs text-red-700">{couponError}</p>}
                {validCoupon && <p className="mt-2 text-xs text-emerald-800">Code {validCoupon.code} applied {discount>0?' · Save '+money(discount):''}{validCoupon.freeDelivery?' · Free delivery':''}</p>}
                {appliedCoupon && !couponIsCurrent && <p className="mt-2 text-xs text-amber-800">Order details changed. Reapply the coupon to confirm eligibility.</p>}
              </section>

              <section className="mt-4">
                <h2 className="mb-3 font-serif text-xl">Payment method</h2>
                <div className="space-y-3">
                  <div className={'border p-4 transition ' + (paymentMethod === 'PREPAID' ? 'border-[#650c2c] bg-rose-50/40' : 'border-stone-200 bg-white')}>
                    <label className="flex cursor-pointer items-center gap-3"><input type="radio" name="payment-method" checked={paymentMethod === 'PREPAID'} onChange={() => setPaymentMethod('PREPAID')} className="accent-[#650c2c]"/><span className="text-sm font-semibold">Prepaid</span></label>
                    {paymentMethod === 'PREPAID' && finalTotal>0 && <p className="mt-3 text-xs leading-5">Pay by QR code or UPI ID within {paymentHoursFor(storeSettings.prepaidPaymentHours)} hours of placing your order. We’ll confirm your order after verifying payment.</p>}
                    {paymentMethod === 'PREPAID' && finalTotal>0 && <div className="jb-prepaid-timeline mt-4" aria-label="Prepaid order process: Order placed, QR or UPI ID, Complete payment, Payment verified, Order confirmed">{["Order placed","QR or UPI ID","Complete payment","Payment verified","Order confirmed"].map((label,i)=><div key={label} className="jb-prepaid-stage"><span className="jb-prepaid-dot" aria-hidden="true">{i+1}</span><span>{label}</span></div>)}</div>}
                  </div>
                  <div className={'border p-4 transition ' + (paymentMethod === 'COD' ? 'border-[#650c2c] bg-rose-50/40' : 'border-stone-200 bg-white')}>
                    <label className="flex cursor-pointer items-center gap-3"><input type="radio" name="payment-method" checked={paymentMethod === 'COD'} disabled={!validShipping?.codAvailable} onChange={() => setPaymentMethod('COD')} className="accent-[#650c2c] disabled:opacity-50"/><span className="text-sm font-semibold">Cash on Delivery</span>{!validShipping?.codAvailable && <span className="text-[11px] text-stone-500">Unavailable for this PIN</span>}</label>
                    {paymentMethod === 'COD' && <p className="ml-7 mt-2 text-xs text-stone-600">Pay when you receive the order.</p>}
                  </div>
                </div>
              </section>
            </section>

            <aside className="self-start border-y border-stone-200 py-5 lg:sticky lg:top-28">
              <h2 className="font-serif text-xl">Bill details</h2>
              <div className="mt-5 space-y-3 text-sm">
                {discountPercent(subtotal,totalMrp)>0 && <div className="flex justify-between gap-3"><span>Total MRP</span><span className="line-through text-stone-500">{money(totalMrp)}</span></div>}<div className="flex justify-between gap-3"><span>Total price</span><span>{money(subtotal)}</span></div>
                {validCoupon && discount>0 && <div className="flex justify-between gap-3 text-emerald-800"><span>Discount coupon · {validCoupon.code}</span><span>−{money(discount)}</span></div>}
                <div className="flex justify-between gap-3"><span>Delivery charge</span><span>{deliveryFee === null ? 'Checking…' : deliveryFee === 0 ? 'Free' : money(deliveryFee)}</span></div>
                {paymentMethod === 'COD' && <div className="flex justify-between gap-3"><span>Cash On Delivery Charge<small className="block text-[10px] text-stone-500">Pay online to avoid this fee</small></span><span>{money(codFee)}</span></div>}
                {deliveryFee!==null&&deliveryFee>0&&threshold>0&&deliveryMode!=='express'&&<p className="text-xs italic text-stone-500">Free Delivery over {money(threshold)}</p>}<div className="flex justify-between gap-3 border-t border-stone-200 pt-3 text-lg font-semibold"><span>Final price to pay</span><span>{money(finalTotal)}</span></div>
              </div>
              <div className="mt-5 border-t border-stone-200 pt-4 text-xs leading-5 text-stone-600">
                <p><strong>Delivering to</strong> {addressLine}, {customer.city} · {customer.pincode}</p><button type="button" onClick={editAddress} className="mt-1 text-xs underline text-stone-500">Change Address</button>
              </div>
              <fieldset className="mt-4 border-t pt-3 text-xs leading-5"><label className="flex items-start gap-2"><input type="checkbox" checked={adult&&agree} onChange={e=>{setAdult(e.target.checked);setAgree(e.target.checked);}} className="mt-1 h-4 w-4 shrink-0 accent-blue-700"/><span>I confirm I am at least 18 years old and agree to the <a className="underline" href="/?policy=terms" target="_blank" rel="noopener noreferrer">Terms &amp; Conditions</a>, <a className="underline" href="/?policy=privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>, and <a className="underline" href="/?policy=returns" target="_blank" rel="noopener noreferrer">Cancellation &amp; Refund Policy</a>.</span></label></fieldset>
              {error && <p role="alert" className="mt-5 text-sm text-red-700">{error}</p>}
              <div className="jb-slide-wrap mt-5"><div className={'jb-order-slide jb-brand-slide '+(placed?'is-placed':'')} style={{'--slide':slide+'%'} as import('react').CSSProperties}><div className="jb-slide-fill" aria-hidden="true"/><span className="jb-slide-label" aria-live="polite">{placed?'Placed':busy?'Placing…':'Slide to Place Order'}</span><span className="jb-slide-knob" aria-hidden="true">{placed?'✓':'»'}</span>{placed&&<span className="jb-slide-confetti" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i} style={{'--angle':i*30+'deg','--hue':i%2?'#d8a0b4':'#e6bb76'} as import('react').CSSProperties}/>)}</span>}<input aria-label="Slide to place order" type="range" min={0} max={100} value={slide} disabled={placed||busy||prepaidConfirmOpen||!adult||!agree||deliveryFee===null||shippingBusy||couponBusy||(paymentMethod==='COD'&&!validShipping?.codAvailable)} onChange={e=>setSlide(Number(e.target.value))} onPointerUp={e=>{if(Number(e.currentTarget.value)>=95)confirmSlide();else setSlide(0);}} onPointerCancel={()=>setSlide(0)} onKeyUp={e=>{if(e.key==='End'||Number(e.currentTarget.value)>=95)confirmSlide();}}/></div></div>
            </aside>
          </div>
        </main>
      )}

      {step === 'confirmed' && submittedOrder && (
        <main className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-3xl flex-col items-center justify-center px-5 py-10 text-center">
          <img src="/order-confirmation.svg" alt="" className="h-56 w-64 max-w-full object-contain sm:h-64 sm:w-80"/>
          <h1 className="mt-3 font-serif text-2xl sm:text-4xl">Your Order is Placed</h1>
          <p role="img" aria-label="Celebration" className="mt-2 text-2xl">🎉 🎉</p>
          <p className="mt-3 max-w-xl text-sm leading-6 text-stone-600">{submittedOrder.payment.method === 'COD' ? 'Pay ' + money(submittedOrder.totalAmount) + ' when it is delivered.' : submittedOrder.payment.expiresAt?'Complete your payment using the QR or UPI ID. We will verify it and confirm the order. We may contact you only if needed.':'Our team will contact you if payment arrangements are needed.'}</p>
          <div className="mt-6 border-y border-stone-200 py-4 text-sm"><p>Order reference <strong>{submittedOrder.orderNumber}</strong></p><p className="mt-1">Total {money(submittedOrder.totalAmount)}</p></div>
          {addressNotice && <p role="status" className="mt-3 text-xs text-stone-600">{addressNotice}</p>}
          <p className="mt-4 text-xs text-stone-500">{submittedOrder.payment.expiresAt?'Taking you to your payment page in a moment.':'Taking you to your orders in a moment.'}</p>
          <button type="button" onClick={goToOrders} className="mt-6 bg-stone-900 px-7 py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-stone-700">{submittedOrder.payment.expiresAt?'Complete payment':'View my orders'}</button>
          <button type="button" onClick={onClose} className="mt-3 px-4 py-2 text-xs text-stone-500 underline underline-offset-4">Continue shopping</button>
        </main>
      )}

      {prepaidConfirmOpen && step === 'payment' && (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-black/50 px-4" role="alertdialog" aria-modal="true" aria-labelledby="prepaid-confirm-title">
          <section className="w-full max-w-md border border-stone-200 bg-[#FCFAF7] p-6 shadow-2xl">
            <h2 id="prepaid-confirm-title" className="font-serif text-2xl">Confirm prepaid order</h2>
            <p className="mt-3 text-sm leading-6 text-stone-700">Complete payment after placing the order. We will verify it manually. Do not share OTPs.</p>
            <p className="mt-2 text-xs text-stone-500">Please confirm only if this number is correct and you’re ready to proceed.</p>
            {error && <p role="alert" className="mt-3 text-xs text-red-700">{error}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => { setPrepaidConfirmOpen(false); setSlide(0); setError(''); }} className="border border-stone-300 px-5 py-3 text-xs font-medium text-stone-700 hover:bg-stone-100">Cancel</button>
              <button type="button" disabled={busy} onClick={() => void submitOrder()} className="bg-[#650c2c] px-5 py-3 text-xs font-semibold text-white hover:bg-[#4a071f] disabled:opacity-50">{busy && <span className="jb-touch-spinner" aria-hidden="true"/>}{busy ? 'Placing…' : 'Okay, confirm order'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
