import { productImageUrl } from '../../shared/productImages';
import CustomerCopy from './CustomerCopy';
import { useEffect, useMemo, useState, type FormEvent, type CSSProperties } from 'react';
import { ArrowRight, CheckCircle2, Flower2, Gift, Minus, Plus } from 'lucide-react';
import { DEFAULT_SITE_CONTENT } from '../../shared/siteEditor';
import { customSizeMap, PRODUCT_SIZE_KEYS, PRODUCT_SIZE_LABELS } from '../../shared/productSizes';
import type { ProductSizeKey } from '../../shared/productSizes';
import type { SiteContent, ThemeId, PageEffects, ValentinesDesign, ThemeExtras } from '../../shared/siteEditor';
import SeasonalEffects from './SeasonalEffects';
import RichText from './RichText';
import type { TextSlot, TextPresentation } from '../../shared/siteEditor';
import {
  estimateCustomBouquet, indiaDate, leadDays, minimumWrappers,
  type WrapperType,
} from '../../shared/customPricing';

interface CustomOrderSectionProps {
  key?: string;
  onSubmit: (payload: CustomEnquiryPayload) => Promise<{ orderNumber: string }>;
  mobileOpen: boolean;
  onMobileToggle: () => void;
  content?: SiteContent['custom'];
  headingScale?: number;
  sizeChart?: Record<ProductSizeKey, number>;
  theme?: ThemeId;
  effects?: PageEffects;
  valentines?: ValentinesDesign;
  themeExtras?: ThemeExtras;
  textPresentations?: Record<TextSlot, TextPresentation>;
}
export interface CustomEnquiryPayload {
  size: ProductSizeKey;
  occasion: string;
  flowers: number;
  flowerColors: string;
  wrapperColor: string;
  wrapperType: WrapperType;
  wrappers: number;
  gypsy: boolean;
  glitter: boolean;
  extraNotes: string;
  deliveryDate: string;
  address: string;
  name: string;
  email: string;
  phone: string;
  withinBerhampore: boolean;
}

const occasions = ['Wedding', 'Anniversary', 'Birthday', 'Event', 'Other'];

export default function CustomOrderSection({ onSubmit, mobileOpen, onMobileToggle, content = DEFAULT_SITE_CONTENT.custom, headingScale = 1, sizeChart, theme = 'default', effects = DEFAULT_SITE_CONTENT.effects, valentines, themeExtras, textPresentations }: CustomOrderSectionProps) {
  // Images are optional decorations. Missing or failed Cloudinary photos must not
  // change the order form's calculations or cause a render crash.
  const customPhoto = valentines
    ? (typeof valentines.customImageUrl === 'string' ? valentines.customImageUrl : '')
    : (typeof themeExtras?.customImageUrl === 'string' ? themeExtras.customImageUrl : '');
  const mobilePhoto = !valentines ? (themeExtras?.customMobileImageUrl || '') : '';
  const photoPosition = valentines ? valentines.customImagePosition : (themeExtras?.customImagePosition ?? 60);
  const customCrop = themeExtras?.customCrop;
  const photoOverlay = valentines ? valentines.customOverlay : (themeExtras?.customOverlay ?? .72);
  const [occasion, setOccasion] = useState('Wedding');
  const [size, setSize] = useState<ProductSizeKey>('S');
  const sizes = customSizeMap(sizeChart);
  const flowers = sizes[size];
  const [flowerColors, setFlowerColors] = useState('');
  const [wrapperColor, setWrapperColor] = useState('');
  const [wrapperType, setWrapperType] = useState<WrapperType>('paper');
  const [wrappers, setWrappers] = useState(minimumWrappers(25));
  const [gypsy, setGypsy] = useState(false);
  const [glitter, setGlitter] = useState(false);
  const [extraNotes, setExtraNotes] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [address, setAddress] = useState('');
  const [withinBerhampore, setWithinBerhampore] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [contactStep, setContactStep] = useState(false);

  useEffect(() => {
    setWrappers(current => Math.max(current, minimumWrappers(flowers)));
  }, [flowers]);
  const minWrappers = minimumWrappers(flowers);
  const dateMin = indiaDate(7);
  const quote = useMemo(() => estimateCustomBouquet({
    flowers, wrappers, wrapperType, gypsy, glitter, deliveryDate,
  }), [flowers, wrappers, wrapperType, gypsy, glitter, deliveryDate]);
  const selectSize = (next: ProductSizeKey) => {
    setSize(next);
    setWrappers(minimumWrappers(sizes[next]));
  };

  const continueToContact = () => {
    if (flowers < 25 || flowers > 100 || flowers % 5 !== 0 || wrappers < minWrappers) {
      setError('Please review your bouquet size and wrapper quantity.'); return;
    }
    if (!flowerColors.trim() || !wrapperColor.trim()) {
      setError('Enter flower and wrapper colours to continue.'); return;
    }
    if (!deliveryDate || leadDays(deliveryDate) < 7) {
      setError('Choose a delivery date at least seven days from today.'); return;
    }
    setError('');
    setContactStep(true);
  };

  async function send(e: FormEvent) {
    e.preventDefault();
    if (sending || !contactStep) return;
    if (flowers < 25 || flowers > 100 || flowers % 5 !== 0 || wrappers < minWrappers) {
      setError('Please review the flower and wrapper quantities.');
      return;
    }
    if (!deliveryDate || leadDays(deliveryDate) < 7) {
      setError('Please choose a delivery date at least 7 days from today.');
      return;
    }
    if (!flowerColors.trim() || !wrapperColor.trim() || !address.trim() || !name.trim() || !phone.trim()) {
      setError('Please complete all required fields.');
      return;
    }
    if (!withinBerhampore) {
      setError('Custom delivery is currently available within Berhampore only. Please confirm your location.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const result = await onSubmit({
        occasion, size, flowers, flowerColors: flowerColors.trim(), wrapperColor: wrapperColor.trim(),
        wrapperType, wrappers, gypsy, glitter, extraNotes: extraNotes.trim(),
        deliveryDate, address: address.trim(), name: name.trim(),
        email: email.trim(), phone: phone.trim(), withinBerhampore,
      });
      setConfirmed(result.orderNumber);
    } catch (err: any) {
      setError(err?.message || 'We could not send your enquiry. Please try again.');
    } finally {
      setSending(false);
    }
  }

  const fieldClass = 'mt-2 w-full border border-stone-200 bg-white/80 px-4 py-3 text-sm text-stone-900 outline-none transition focus:border-stone-700 focus:ring-0';
  const labelClass = 'block text-[11px] uppercase tracking-[0.14em] text-stone-600';
  return (
    <section id="custom-builder"
      className={`jb-custom-surface relative isolate overflow-hidden border-y border-stone-200/70 py-14 sm:py-20 lg:py-28 ${theme === 'valentines' ? 'jb-valentine-custom' : ''} ${themeExtras && (theme !== 'default' || customPhoto || mobilePhoto) ? 'jb-themed-custom' : ''}`}
      style={{ '--val-custom-overlay': String(photoOverlay), '--jb-custom-overlay': String(photoOverlay) } as CSSProperties}>
      {themeExtras && (theme !== 'default' || customPhoto || mobilePhoto) && (
        <div className="jb-val-custom-photo-layer pointer-events-none absolute inset-0" aria-hidden="true">
          {(customPhoto || mobilePhoto) && (
            <picture>
              {mobilePhoto && <source media="(max-width: 680px)" srcSet={productImageUrl(mobilePhoto, 800)}/>}
              <img className="jb-custom-photo absolute inset-0 h-full w-full object-cover"
                src={productImageUrl(customPhoto || mobilePhoto, 1440)}
                alt="" loading="lazy" decoding="async"
                onError={event => { const img=event.currentTarget; if(img.dataset.originalFallback !== '1'){img.dataset.originalFallback='1';img.parentElement?.querySelector('source')?.removeAttribute('srcset');img.src=customPhoto||mobilePhoto;}else img.style.visibility='hidden'; }}
                style={{
                  '--jb-custom-desktop-crop': `${customCrop?.desktop.x ?? 50}% ${customCrop?.desktop.y ?? photoPosition}%`,
                  '--jb-custom-mobile-crop': `${customCrop?.mobile.x ?? 50}% ${customCrop?.mobile.y ?? photoPosition}%`,
                } as CSSProperties}/>
            </picture>
          )}
          <div className="jb-val-custom-photo-shade absolute inset-0"/>
        </div>
      )}
      <SeasonalEffects settings={effects} theme={theme} layer="support"/>
      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
        <div className="mb-0 lg:hidden">
          <p className="text-[10px] uppercase tracking-[0.3em] text-stone-500"><RichText value={content.eyebrow} presentation={textPresentations?.['custom.eyebrow']} editorSlot="custom.eyebrow"/></p>
          <h2 className="site-editable-heading mt-3 font-serif text-stone-900" style={{ fontSize: `${1.85 * headingScale}rem` }}><RichText value={content.heading} presentation={textPresentations?.['custom.heading']} editorSlot="custom.heading"/><span className="jb-accent-copy" style={{ color: 'var(--site-accent, #9E777C)' }}><RichText value={content.accentLine} presentation={textPresentations?.['custom.accentLine']} editorSlot="custom.accentLine"/></span></h2>
          <p className="site-body-copy mt-3 leading-6 text-stone-600"><RichText value={content.description} presentation={textPresentations?.['custom.description']} editorSlot="custom.description"/></p>
          <button
            type="button"
            onClick={onMobileToggle}
            aria-expanded={mobileOpen}
            aria-controls="custom-order-content"
            className="site-primary-button mt-6 flex w-full items-center justify-center gap-3 px-6 py-4 text-xs font-semibold uppercase tracking-[0.16em]"
          >
            {mobileOpen ? 'Close Custom Order' : <RichText value={content.button} presentation={textPresentations?.['custom.button']} editorSlot="custom.button" inline/>} <ArrowRight className={`h-4 w-4 transition-transform ${mobileOpen ? '-rotate-90' : ''}`}/>
          </button>
        </div>
        <div id="custom-order-content" className={`${mobileOpen ? 'grid mt-8' : 'hidden'} items-start gap-12 lg:mt-0 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-20`}>
          <div className="hidden lg:block lg:sticky lg:top-28">
            <p className="text-[10px] uppercase tracking-[0.32em] text-stone-500"><RichText value={content.eyebrow} presentation={textPresentations?.['custom.eyebrow']} editorSlot="custom.eyebrow"/></p>
            <h2 className="site-editable-heading mt-5 font-serif leading-[1.1] tracking-tight text-stone-900" style={{ fontSize: `clamp(${2.8 * headingScale}rem, ${4.6 * headingScale}vw, ${3.8 * headingScale}rem)` }}>
              <RichText value={content.heading} presentation={textPresentations?.['custom.heading']} editorSlot="custom.heading"/><span className="jb-accent-copy" style={{ color: "var(--site-accent, #9E777C)" }}><RichText value={content.accentLine} presentation={textPresentations?.['custom.accentLine']} editorSlot="custom.accentLine"/></span>
            </h2>
            <p className="site-body-copy mt-6 max-w-sm leading-7 text-stone-600">
              <RichText value={content.description} presentation={textPresentations?.['custom.description']} editorSlot="custom.description"/>
            </p>
            <div className="jb-price-card mt-10 border border-stone-300/80 bg-[#FCFAF7] p-7 sm:p-9">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-stone-500"><CustomerCopy id={"custom.0"} fallback={"Approximate price"}/></p>
                  <p className="mt-3 font-serif text-3xl tracking-tight text-stone-900 sm:text-4xl">
                    ₹{quote.minimum.toLocaleString('en-IN')} – ₹{quote.maximum.toLocaleString('en-IN')}
                  </p>
                </div>

              </div>
              <div className="mt-5 h-1.5 bg-stone-100">
                <div className="h-full bg-[#B79499] transition-all duration-300" style={{ width: `${((flowers - 25) / 75) * 80 + 20}%` }}/>
              </div>
              <div className="mt-4 flex justify-between gap-4 text-xs text-stone-500">
                <span>{flowers} handmade flowers</span>
                <span>{wrappers} wrappers</span>
              </div>
              <p className="mt-5 text-xs leading-5 text-stone-500">
                <CustomerCopy id="custom.estimateNote" fallback="Live estimate only, not a payment request. Final design, delivery and price will be confirmed by our team."/>
              </p>
            </div>
            <p className="mt-5 flex items-center gap-2 text-xs text-stone-500"><Gift className="h-4 w-4"/> <CustomerCopy id="custom.noPayment" fallback="No online payment required"/></p>
          </div>

          <div className="jb-order-form-shell border border-stone-200/80 bg-[#FCFAF7] p-6 shadow-sm sm:p-10">
            <div className="mb-7 border-b border-stone-200 pb-6 lg:hidden" aria-live="polite">
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-stone-500"><CustomerCopy id={"custom.2"} fallback={"Live approximate price"}/></p>
              <p className="mt-3 font-serif text-2xl text-stone-900">₹{quote.minimum.toLocaleString('en-IN')} – ₹{quote.maximum.toLocaleString('en-IN')}</p>
              <p className="mt-2 text-xs leading-5 text-stone-500"><CustomerCopy id={"custom.3"} fallback={"Estimate only. Our team will confirm the final price before your order."}/></p>
            </div>
            {confirmed && (
              <div className="fixed inset-0 z-[80] flex items-center justify-center bg-stone-950/60 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Custom enquiry received">
                <div className="w-full max-w-md border border-stone-200 bg-[#FCFAF7] px-8 py-12 text-center shadow-2xl">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-stone-700" strokeWidth={1.25}/>
                  <h3 className="mt-6 font-serif text-3xl text-stone-900"><CustomerCopy id={"custom.4"} fallback={"Enquiry received."}/></h3>
                  <p className="mt-4 text-sm leading-7 text-stone-600">
                    Our team will contact <strong>{name}</strong> at <strong>{phone}</strong> to discuss your custom order.
                  </p>
                  <p className="mt-4 text-xs text-stone-500">Reference: {confirmed}</p>
                  <button type="button" onClick={() => { setConfirmed(null); setError(''); }}
                    className="mt-8 bg-stone-900 px-8 py-3 text-xs uppercase tracking-widest text-white hover:bg-stone-700">Close</button>
                </div>
              </div>
            )}
            <form onSubmit={send}>
                <div className="flex items-center gap-3 border-b border-stone-200 pb-6">
                  <Flower2 className="h-6 w-6 text-[#9E777C]" strokeWidth={1.4}/>
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-stone-500"><CustomerCopy id={"custom.5"} fallback={"Custom order"}/></p>
                    <h3 className="mt-1 font-serif text-2xl text-stone-900"><CustomerCopy id={"custom.6"} fallback={"Create your arrangement"}/></h3>
                  </div>
                </div>

                <div className="mb-5 flex items-center justify-between border-b border-stone-200 pb-4 text-[11px] font-semibold uppercase tracking-[.12em]">
                  <span className={contactStep ? 'text-stone-400' : 'text-stone-900'}><CustomerCopy id={"custom.7"} fallback={"01 · Bouquet"}/></span>
                  <span className={contactStep ? 'text-stone-900' : 'text-stone-400'}><CustomerCopy id={"custom.8"} fallback={"02 · Contact details"}/></span>
                </div>
                {!contactStep && <div className="space-y-7 py-7">
                  <div>
                    <span className={labelClass}><CustomerCopy id={"custom.9"} fallback={"Occasion"}/></span>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {occasions.map(value => (
                        <button key={value} type="button" onClick={() => setOccasion(value)}
                          className={`border px-3.5 py-2.5 text-xs transition ${occasion === value ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 text-stone-600 hover:border-stone-500'}`}>
                          {value}
                        </button>
                      ))}
                    </div>
                  </div>
                  <section aria-label="Custom bouquet size">
                    <span className={labelClass}><CustomerCopy id={"custom.10"} fallback={"Choose bouquet size"}/></span>
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {PRODUCT_SIZE_KEYS.map(key => (
                        <button key={key} type="button" aria-pressed={size === key} onClick={() => selectSize(key)}
                          className={`min-h-20 border px-3 py-3 text-left transition ${size === key ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-white text-stone-800 hover:border-stone-500'}`}>
                          <span className="block text-xs font-semibold">{PRODUCT_SIZE_LABELS[key]}</span>
                          <span className="mt-2 block text-[11px]">{sizes[key]} flowers</span>
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs leading-5 text-stone-500">Selected: {PRODUCT_SIZE_LABELS[size]} · {flowers} flowers. Our team confirms your final design and quote.</p>
                  </section>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <label className={labelClass}>Flower colour(s) *
                      <input required maxLength={200} value={flowerColors} onChange={e => setFlowerColors(e.target.value)}
                        placeholder="e.g. Ivory, blush pink" className={fieldClass}/>
                    </label>
                    <label className={labelClass}>Wrapper colour *
                      <input required maxLength={120} value={wrapperColor} onChange={e => setWrapperColor(e.target.value)}
                        placeholder="e.g. Matte black" className={fieldClass}/>
                    </label>
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <label className={labelClass}>Wrapper material
                      <select value={wrapperType} onChange={e => setWrapperType(e.target.value as WrapperType)} className={fieldClass}>
                        <option value="paper"><CustomerCopy id={"custom.11"} fallback={"Paper"}/></option>
                        <option value="net">Net</option>
                      </select>
                    </label>
                    <div>
                      <span className={labelClass}>Number of wrappers · Min {minWrappers}</span>
                      <div className="mt-2 flex items-center gap-4">
                        <button type="button" onClick={() => setWrappers(n => Math.max(minWrappers,n-1))} disabled={wrappers <= minWrappers} className="border border-stone-300 p-3 disabled:opacity-30" aria-label="Remove wrapper"><Minus size={15}/></button>
                        <span className="min-w-8 text-center text-lg text-stone-900">{wrappers}</span>
                        <button type="button" onClick={() => setWrappers(n => Math.min(100,n+1))} className="border border-stone-300 p-3" aria-label="Add wrapper"><Plus size={15}/></button>
                      </div>
                    </div>
                  </div>
                  <div>
                    <span className={labelClass}><CustomerCopy id={"custom.12"} fallback={"Decorations"}/></span>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <label className="flex cursor-pointer items-center gap-3 border border-stone-200 px-4 py-4 text-sm text-stone-800">
                        <input type="checkbox" checked={gypsy} onChange={e => setGypsy(e.target.checked)} className="h-4 w-4 accent-stone-900"/> Gypsy accents
                      </label>
                      <label className="flex cursor-pointer items-center gap-3 border border-stone-200 px-4 py-4 text-sm text-stone-800">
                        <input type="checkbox" checked={glitter} onChange={e => setGlitter(e.target.checked)} className="h-4 w-4 accent-stone-900"/> Glitter finish
                      </label>
                    </div>
                  </div>
                  <label className={labelClass}>Anything extra?
                    <textarea maxLength={1200} rows={3} value={extraNotes} onChange={e => setExtraNotes(e.target.value)}
                      placeholder="Your preferred style, card, wrapping or other details…" className={fieldClass}/>
                  </label>
                  <label className={labelClass}>Delivery date · 7 days notice *
                    <input required type="date" min={dateMin} value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} className={fieldClass}/>
                  </label>
                </div>}
                {contactStep && <div className="border-t border-stone-200 pt-7">
                  <button type="button" className="mb-4 text-xs font-medium underline underline-offset-4 text-stone-700"
                    onClick={() => { setContactStep(false); setError(''); }}><CustomerCopy id={"custom.13"} fallback={"Back to bouquet details"}/></button>
                  <p className="text-[10px] uppercase tracking-[0.23em] text-stone-500"><CustomerCopy id={"custom.14"} fallback={"Your contact details"}/></p>
                  <h4 className="mt-2 font-serif text-2xl text-stone-900"><CustomerCopy id={"custom.15"} fallback={"Where should we reach you?"}/></h4>
                  <div className="mt-6 grid gap-5 sm:grid-cols-2">
                    <label className={labelClass}>Full name *
                      <input required maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name" className={fieldClass}/>
                    </label>
                    <label className={labelClass}>Phone number *
                      <input required type="tel" inputMode="tel" minLength={10} maxLength={20} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Contact number" className={fieldClass}/>
                    </label>
                    <label className={labelClass}>Email · optional
                      <input type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" className={fieldClass}/>
                    </label>
                    <label className={labelClass}>Delivery location · Berhampore only *
                      <input required maxLength={500} autoComplete="street-address" value={address} onChange={e=>setAddress(e.target.value)}
                        placeholder="Address, area and PIN code" className={fieldClass}/>
                    </label>
                  </div>
                  <label className="mt-5 flex items-start gap-3 text-xs leading-5 text-stone-700">
                    <input type="checkbox" required checked={withinBerhampore}
                      onChange={event => setWithinBerhampore(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-stone-900"/>
                    I confirm the delivery address is within Berhampore, Murshidabad. Other locations are not yet supported.
                  </label>
                </div>}
                {error && <p className="mt-5 text-sm text-red-700" role="alert">{error}</p>}
                {!contactStep ? (
                  <button type="button" onClick={continueToContact}
                    className="jb-order-submit mt-8 flex w-full items-center justify-center gap-3 bg-stone-900 px-6 py-4 text-xs uppercase tracking-[0.18em] text-white transition hover:bg-stone-700">
                    Next · Contact details <ArrowRight size={17}/>
                  </button>
                ) : (
                  <>
                    <button disabled={sending} type="submit" className="jb-order-submit mt-8 flex w-full items-center justify-center gap-3 bg-stone-900 px-6 py-4 text-xs uppercase tracking-[0.18em] text-white transition hover:bg-stone-700 disabled:opacity-50">
                      {sending ? 'Sending enquiry…' : 'Send Enquiry'} <ArrowRight size={17}/>
                    </button>
                    <p className="mt-4 text-center text-[11px] text-stone-500"><CustomerCopy id={"custom.16"} fallback={"Our team will call to confirm the design, availability and final price."}/></p>
                  </>
                )}
              </form>
          </div>
        </div>
      </div>
    </section>
  );
}
