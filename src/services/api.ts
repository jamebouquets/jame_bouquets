import {paymentHoursFor} from '../../shared/paymentWindow';
import {initialCatalogue} from './catalogueRequest';
import type { SeoCollection } from '../../shared/seoCollections';
import type { AboutContent } from '../../shared/about';
import { sanitizeProductSeo } from '../../shared/productSeo';
import type { BlogBanner, BlogFields, BlogPost } from '../../shared/blog';
import type { SavedDeliveryAddress } from '../../shared/deliveryAddress';
import { RibbonBouquet, Order, StoreSettings, UserAccount, OrderStatus, Coupon } from '../types';

import { API_URL } from './apiBase';

const jsonHeaders = { 'Content-Type': 'application/json', 'X-JG-Client': '1' };
const authOptions: RequestInit = { credentials: 'include' };

async function parseResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data as T;
}

export async function apiSaveDeliveryAddress(address: SavedDeliveryAddress): Promise<UserAccount> {
  const res = await fetch(`${API_URL}/api/customers/addresses`, {
    method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify(address),
  });
  const data = await parseResponse<{ success: boolean; user: UserAccount }>(res);
  return data.user;
}

import { DEFAULT_SITE_CONTENT, sanitizeSiteContent } from '../../shared/siteEditor';
import type { SiteContent } from '../../shared/siteEditor';

export interface SiteEditorVersion {
  revision: number;
  publishedAt: string | null;
  content: SiteContent;
}
export interface SiteEditorPayload {
  draft: SiteContent;
  published: SiteContent;
  revision: number;
  publishedRevision: number;
  publishedAt: string | null;
  scheduledPublishAt?:string|null;
  history: SiteEditorVersion[];
}

const knownQuery=(known?:string)=>known?'?known='+encodeURIComponent(known):'';
export async function publishedSnapshot(known?:string){
  const res=await fetch(API_URL+'/api/site-content'+knownQuery(known),{cache:'no-store'});
  const data=await parseResponse<{content?:SiteContent;revision?:string;unchanged?:boolean}>(res);
  return {revision:data.revision??known,content:data.unchanged?undefined:sanitizeSiteContent(data.content||DEFAULT_SITE_CONTENT)};
}

// Coalesce simultaneous reads of the public layout, without persisting stale results.
let publishedSiteRequest: Promise<SiteContent> | undefined;
export function apiGetPublishedSiteContent(): Promise<SiteContent> {
  if (publishedSiteRequest) return publishedSiteRequest;
  publishedSiteRequest = (async () => {
    const res = await fetch(`${API_URL}/api/site-content`, { cache: 'no-store' });
    const data = await parseResponse<{ success: boolean; content: SiteContent }>(res);
    return sanitizeSiteContent(data.content || DEFAULT_SITE_CONTENT);
  })().finally(() => { publishedSiteRequest = undefined; });
  return publishedSiteRequest;
}
export async function apiGetSiteEditor(): Promise<SiteEditorPayload> {
  const res = await fetch(`${API_URL}/api/admin/site-content`, { credentials: 'include', cache: 'no-store' });
  const data = await parseResponse<SiteEditorPayload & { success: boolean }>(res);
  return {
    draft: sanitizeSiteContent(data.draft),
    published: sanitizeSiteContent(data.published),
    revision: data.revision,
    publishedRevision: data.publishedRevision,
    publishedAt: data.publishedAt,
    scheduledPublishAt: data.scheduledPublishAt||null,
    history: Array.isArray(data.history) ? data.history : [],
  };
}
export async function apiSaveSiteEditorDraft(content: SiteContent, revision: number) {
  const res = await fetch(`${API_URL}/api/admin/site-content/draft`, {
    method: 'PUT', headers: jsonHeaders, credentials: 'include',
    body: JSON.stringify({ content, revision }),
  });
  return parseResponse<{ success: boolean; revision: number; draft: SiteContent }>(res);
}
export async function apiPublishSiteEditor(revision: number) {
  const res = await fetch(`${API_URL}/api/admin/site-content/publish`, {
    method: 'POST', headers: jsonHeaders, credentials: 'include',
    body: JSON.stringify({ revision }),
  });
  return parseResponse<{ success: boolean; revision: number; published: SiteContent; publishedAt: string }>(res);
}

export async function apiScheduleSiteEditor(revision:number,publishAt:string){
  const res=await fetch(API_URL+'/api/admin/site-content/schedule',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({revision,publishAt})});
  return parseResponse<{success:boolean;revision:number;scheduledPublishAt:string}>(res);
}
export async function apiCancelSiteSchedule(revision:number){
  const res=await fetch(API_URL+'/api/admin/site-content/cancel-schedule',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({revision})});
  return parseResponse<{success:boolean;revision:number}>(res);
}
/** Removes a previously replaced managed photo only when it is not used by the
 * published storefront, draft, or rollback history. No-op for shared photos. */
export async function apiCleanupUnusedImage(url: string): Promise<'deleted' | 'skipped'> {
  const res = await fetch(`${API_URL}/api/admin/media/cleanup`, {
    method: 'POST', credentials: 'include', headers: jsonHeaders,
    body: JSON.stringify({ url }),
  });
  const data = await parseResponse<{ success: boolean; status: 'deleted' | 'skipped' }>(res);
  return data.status;
}
export interface MongoStatusResponse {
  configured: boolean;
  connected: boolean;
  database: string;
  message: string;
  error?: string | null;
  ipWhitelistRequired?: boolean;
  activeConfig?: { uri: string; database: string };
  existingCollections?: string[];
  counts: { customers: number; Customerinfo?: number; products?: number; bouquets: number; orders: number };
}

export async function ownerLogin(email: string, password: string, otp?: string, pin?: string, trustDevice = false) {
  const res = await fetch(`${API_URL}/api/admin/login`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify({ email, password, otp, pin, trustDevice }) });
  if(res.status===401){const data=await res.clone().json().catch(()=>({}));if(data.code==='OWNER_MFA_REQUIRED')return {success:false,requiresMfa:true,requiresPin:Boolean(data.requiresPin),error:String(data.error||'Verification required.')};}
  return parseResponse<{ success: boolean; user?: { email: string }; error?: string; requiresMfa?: boolean; requiresPin?: boolean }>(res);
}

export async function ownerSession() {
  const res = await fetch(`${API_URL}/api/admin/session`, { credentials: 'include' });
  return parseResponse<{ authenticated: boolean; email?: string | null }>(res);
}

export async function ownerLogout() {
  const res = await fetch(`${API_URL}/api/admin/logout`, { method: 'POST', headers: jsonHeaders, credentials: 'include' });
  return parseResponse<{ success: boolean }>(res);
}

export async function checkMongoStatus(): Promise<MongoStatusResponse> {
  try {
    const res = await fetch(`${API_URL}/api/mongodb/status`, authOptions);
    return await parseResponse<MongoStatusResponse>(res);
  } catch (err: any) {
    return { configured: false, connected: false, database: 'jerrysgarden', message: err.message || 'Could not reach database status endpoint.', error: err.message, counts: { customers: 0, bouquets: 0, orders: 0 } };
  }
}

export async function apiBuildCollections(payload: { customers?: any[]; bouquets?: any[]; orders?: any[]; settings?: any }) {
  try {
    const res = await fetch(`${API_URL}/api/mongodb/build-collections`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify(payload) });
    return await parseResponse<any>(res);
  } catch (err: any) { return { success: false, message: err.message, error: err.message }; }
}

export async function apiBuildCollectionsForCustomersAndProducts(payload?: { customers?: any[]; products?: any[]; bouquets?: any[] }) {
  try {
    const res = await fetch(`${API_URL}/api/mongodb/build-customers-products`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify(payload || {}) });
    return await parseResponse<any>(res);
  } catch (err: any) { return { success: false, message: err.message, error: err.message }; }
}

export async function apiUpdateMongoConfig(uri: string, database?: string) {
  try {
    const res = await fetch(`${API_URL}/api/mongodb/config`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify({ uri, database }) });
    return await parseResponse<any>(res);
  } catch (err: any) { return { success: false, message: err.message, error: err.message }; }
}

export async function syncDataToMongo(payload: { customers?: any[]; bouquets?: any[]; orders?: any[]; settings?: any }) {
  try {
    const res = await fetch(`${API_URL}/api/mongodb/seed`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify(payload) });
    return await parseResponse<any>(res);
  } catch (err: any) { return { success: false, message: err.message }; }
}

export async function apiGetCustomers(directory=false): Promise<{ connected: boolean; customers: UserAccount[]; vipVersions?:import("../../shared/vipBadges").VipBadgeVersion[] }> {
  try {
    const res = await fetch(`${API_URL}/api/customers${directory?'?directory=1':''}`, { credentials: 'include',cache:'no-store' });
    const data = await parseResponse<any>(res);
    return { connected: data.connected ?? false, customers: data.customers || [],vipVersions:data.vipVersions };
  } catch { return { connected: false, customers: [] }; }
}

export async function apiRegisterCustomer(customer: {
  name: string; email: string; phone?: string; address?: string; password?: string; verificationToken: string; consent: {adult:boolean;termsAccepted:boolean;privacyAccepted:boolean;version:string};
}): Promise<{ success: boolean; connected: boolean; user?: UserAccount; error?: string }> {
  try {
    const res = await fetch(`${API_URL}/api/customers/register`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify(customer) });
    return await parseResponse<any>(res);
  } catch (err: any) { return { success: false, connected: false, error: err.message }; }
}

export type CustomerLoginResponse = {
  success: boolean;
  connected: boolean;
  role?: 'admin';
  user?: UserAccount;
  error?: string;
  fallbackToClient?: boolean;
};

export async function apiLoginCustomer(email: string, password?: string, otp?: string): Promise<CustomerLoginResponse> {
  try {
    const res = await fetch(`${API_URL}/api/customers/login`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify({ email, password, otp }) });
    return await parseResponse<CustomerLoginResponse>(res);
  } catch (err: any) { return { success: false, connected: false, error: err.message, fallbackToClient: false }; }
}

export async function storefrontSession():Promise<{owner:boolean;user?:UserAccount}>{
  const res=await fetch(API_URL+'/api/customers/session?storefront=1',{credentials:'include',cache:'no-store'});
  const data=await parseResponse<{owner?:boolean;authenticated:boolean;user?:UserAccount}>(res);
  // Older backends only return the customer session during a rolling deployment.
  const owner=data.owner??(await ownerSession()).authenticated;
  return {owner,user:!owner&&data.authenticated?data.user:undefined};
}

export async function apiCustomerSession() {
  try {
    const res = await fetch(`${API_URL}/api/customers/session`, { credentials: 'include' });
    return await parseResponse<{ authenticated: boolean; user?: UserAccount }>(res);
  } catch { return { authenticated: false }; }
}

export async function apiGetMyOrders(): Promise<{ connected: boolean; orders: Order[] }> {
  try {
    const res = await fetch(`${API_URL}/api/customers/orders`, { headers: { 'X-JG-Client': '1' }, credentials: 'include' });
    const data = await parseResponse<any>(res);
    return { connected: data.connected ?? false, orders: data.orders || [] };
  } catch { return { connected: false, orders: [] }; }
}

export async function apiLogoutCustomer() {
  try { await fetch(`${API_URL}/api/customers/logout`, { method: 'POST', headers: jsonHeaders, credentials: 'include' }); } catch { /* ignore */ }
}

/**
 * MongoDB may contain older product documents without the fields expected by
 * current UI components. Normalize public reads without modifying the catalog.
 */
export function normalizeCatalogProducts(value: unknown): RibbonBouquet[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: any): RibbonBouquet[] => {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id.trim()) return [];
    const price = Number(item.price);
    if (!Number.isFinite(price) || price < 0) return [];
    return [{
      ...item,
      ...sanitizeProductSeo(item),
      id: item.id,
      title: typeof item.title === 'string' ? item.title : 'Handmade bouquet',
      category: typeof item.category === 'string' ? item.category : 'Ribbon Bouquets',
      description: typeof item.description === 'string' ? item.description : '',
      imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : '',
      price,
      originalPrice: Number.isFinite(Number(item.originalPrice)) && Number(item.originalPrice) > 0
        ? Number(item.originalPrice) : undefined,
      flowerCount: Number.isFinite(Number(item.flowerCount)) ? Math.max(0, Number(item.flowerCount)) : 0,
      ribbonColors: Array.isArray(item.ribbonColors)
        ? item.ribbonColors.filter((color: unknown): color is string => typeof color === 'string') : [],
      ribbonMaterial: typeof item.ribbonMaterial === 'string' ? item.ribbonMaterial : '',
      whatsInside: Array.isArray(item.whatsInside)
        ? item.whatsInside.filter((line: unknown): line is string => typeof line === 'string') : [],
      sizeOptions: Array.isArray(item.sizeOptions) ? item.sizeOptions : undefined,
      inStock: item.inStock !== false,
      featured: item.featured === true,
      featuredSize: ['S','M','L','XL'].includes(item.featuredSize) ? item.featuredSize : undefined,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
    }];
  });
}

export async function apiGetBouquets(known?:string): Promise<{ revision?:string; unchanged?:boolean; connected: boolean; bouquets: RibbonBouquet[] }> {
  try {
    const res = known ? await fetch(`${API_URL}/api/bouquets${knownQuery(known)}`) : await initialCatalogue();
    const data = await parseResponse<any>(res);
    return { revision:data.revision, unchanged:data.unchanged, connected: data.connected === true, bouquets: normalizeCatalogProducts(data.bouquets) };
  } catch { return { connected: false, bouquets: [] }; }
}

export interface ProductReview {
  imageUrl?:string;
  id?: string;
  productId: string;
  productTitle?: string;
  rating: number;
  comment: string;
  customerName: string;
  createdAt: string;
  verifiedPurchase: true;
}
export interface ReviewSummary {
  average: number;
  count: number;
}
export interface ProductReviewsResponse {
  success: boolean;
  reviews: ProductReview[];
  summary: ReviewSummary;
  canReview: boolean;
  isSignedIn: boolean;
  hasReviewed: boolean;
  hasDeliveredPurchase: boolean;
}
export async function apiGetReviewSummaries(): Promise<Record<string, ReviewSummary>> {
  const response = await fetch(`${API_URL}/api/reviews/summary`);
  const data = await parseResponse<{ success: boolean; summary: Record<string, ReviewSummary> }>(response);
  return data.summary || {};
}
export async function apiGetReviewHighlights(): Promise<ProductReview[]> {
  const response = await fetch(`${API_URL}/api/reviews/highlights`);
  const data = await parseResponse<{ success: boolean; reviews: ProductReview[] }>(response);
  return data.reviews || [];
}
export async function apiGetProductReviews(productId: string): Promise<ProductReviewsResponse> {
  const response = await fetch(`${API_URL}/api/reviews/${encodeURIComponent(productId)}`, { credentials: 'include' });
  return parseResponse<ProductReviewsResponse>(response);
}
export async function apiSubmitProductReview(productId: string, rating: number, comment: string,image?:string): Promise<void> {
  const response = await fetch(`${API_URL}/api/reviews/${encodeURIComponent(productId)}`, {
    method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify({ rating, comment,image }),
  });
  await parseResponse<{ success: boolean }>(response);
}

export type ReviewModerationStatus = 'pending' | 'approved' | 'hidden';
export interface OwnerReview {
  imageUrl?:string;
  id: string;
  productId: string;
  productTitle: string;
  rating: number;
  comment: string;
  customerName: string;
  createdAt: string;
  status: ReviewModerationStatus;
  verifiedPurchase: true;
}
export async function apiGetOwnerReviews(): Promise<OwnerReview[]> {
  const res = await fetch(`${API_URL}/api/admin/reviews`, { credentials: 'include' });
  const data = await parseResponse<{ success: boolean; reviews: OwnerReview[] }>(res);
  return data.reviews || [];
}
export async function apiModerateReview(id: string, status: ReviewModerationStatus): Promise<void> {
  const res = await fetch(`${API_URL}/api/admin/reviews/status`, {
    method: 'PATCH', headers: jsonHeaders, credentials: 'include', body: JSON.stringify({ id, status }),
  });
  await parseResponse<{ success: boolean }>(res);
}

export interface ProductMutationResponse {
  success: boolean;
  cleanupWarning?: string;
  bouquet?: RibbonBouquet;
  error?: string;
}
export async function apiSaveBouquet(bouquet: RibbonBouquet): Promise<ProductMutationResponse> {
  try {
    const res = await fetch(`${API_URL}/api/bouquets`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify(bouquet) });
    const data = await res.json().catch(() => ({}));
    return { success: Boolean(res.ok && data.success), bouquet: normalizeCatalogProducts([data.bouquet])[0], cleanupWarning: data.cleanupWarning, error: data.error };
  } catch (err: any) { return { success: false, error: err?.message || 'Unable to save product.' }; }
}

export async function apiDeleteBouquet(id: string): Promise<ProductMutationResponse> {
  try {
    const res = await fetch(`${API_URL}/api/bouquets/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { 'X-JG-Client': '1' }, credentials: 'include' });
    const data = await res.json().catch(() => ({}));
    return { success: Boolean(res.ok && data.success && data.deleted), cleanupWarning: data.cleanupWarning, error: data.error };
  } catch (err: any) { return { success: false, error: err?.message || 'Unable to delete product.' }; }
}

export async function apiGetOrders(known?:string): Promise<{ revision?:string; unchanged?:boolean; connected: boolean; orders: Order[] }> {
  try {
    const res = await fetch(`${API_URL}/api/orders${knownQuery(known)}`, { credentials: 'include' });
    const data = await parseResponse<any>(res);
    return { revision:data.revision, unchanged:data.unchanged, connected: data.connected ?? false, orders: data.orders || [] };
  } catch { return { connected: false, orders: [] }; }
}

import { checkoutAttempt } from './checkoutAttempt';

export async function apiCreateOrder(order: Order): Promise<{ success: boolean; order?: Order; error?: string }> {
  try {
    const attempt=await checkoutAttempt(order);
    const res = await fetch(`${API_URL}/api/orders`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify({...order,checkoutKey:attempt.key}) });
    const result=await parseResponse<any>(res);
    if(result.success && result.order?.id) attempt.complete();
    if(result.order?.id&&result.paymentToken){try{localStorage.setItem('jb-payment-'+result.order.id,result.paymentToken);}catch{try{sessionStorage.setItem('jb-payment-'+result.order.id,result.paymentToken);}catch{}}}
    return result;
  } catch (err: any) { return { success: false, error: err.message }; }
}

export async function apiLookupOrder(orderNumber: string): Promise<{ success: boolean; order?: Order; error?: string }> {
  try {
    const res = await fetch(`${API_URL}/api/orders/lookup`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify({ orderNumber }) });
    return await parseResponse<any>(res);
  } catch (err: any) { return { success: false, error: err.message }; }
}

export async function apiUpdateOrderStatus(id: string, status: OrderStatus): Promise<Order|null> {
  try {
    const res = await fetch(`${API_URL}/api/orders/${encodeURIComponent(id)}/status`, { method: 'PATCH', headers: jsonHeaders, credentials: 'include', body: JSON.stringify({ status }) });
    return res.ok ? (await res.json()).order ?? null : null;
  } catch { return null; }
}

export async function apiGetSettings(): Promise<{ connected: boolean; settings: StoreSettings | null }> {
  try {
    const res = await fetch(`${API_URL}/api/settings`, { cache: 'no-store', credentials:'include' });
    const data = await parseResponse<any>(res);
    if (!data.connected || !data.settings || typeof data.settings !== 'object') {
      return { connected: false, settings: null };
    }
    // Store settings migrated from older releases may have missing or null fields.
    const s = data.settings;
    const safeString = (value: unknown, fallback: string) =>
      typeof value === 'string' ? value : fallback;
    const settings: StoreSettings = {
      storeName: safeString(s.storeName, 'Jame Bouquets'),
      tagline: safeString(s.tagline, 'Everlasting, by hand.'),
      ownerEmail: safeString(s.ownerEmail, ''),
      upiId: safeString(s.upiId, ''),
      upiName: safeString(s.upiName, ''),
      prepaidPaymentHours: paymentHoursFor(s.prepaidPaymentHours),
      prepaidQrUrl: typeof s.prepaidQrUrl==='string'?s.prepaidQrUrl:undefined,
      phone: safeString(s.phone, 'Contact on Order Confirmation'),
      whatsapp: safeString(s.whatsapp, 'Available on Order Confirmation'),
      city: safeString(s.city, 'Berhampore, Murshidabad'),
      address: safeString(s.address, 'Berhampore, Murshidabad, West Bengal'),
      logoUrl: safeString(s.logoUrl, ''),
      deliveryFee: Number.isFinite(Number(s.deliveryFee)) ? Number(s.deliveryFee) : 0,
      codHandlingCharge: Number.isInteger(Number(s.codHandlingCharge)) && Number(s.codHandlingCharge) >= 0 ? Number(s.codHandlingCharge) : 0,
      freeDeliveryThreshold: Number.isFinite(Number(s.freeDeliveryThreshold)) ? Number(s.freeDeliveryThreshold) : 0,
      preparationDays: Number.isInteger(s.preparationDays)&&s.preparationDays>=0&&s.preparationDays<=30?s.preparationDays:3,
      standardDeliveryEnabled:s.standardDeliveryEnabled!==false,
      expressDeliveryEnabled:s.expressDeliveryEnabled!==false,
      customSizeFlowers: s.customSizeFlowers,
      productCategories: Array.isArray(s.productCategories) ? s.productCategories.filter((v: unknown) => typeof v === 'string') : undefined,
    };
    return { connected: true, settings };
  } catch { return { connected: false, settings: null }; }
}

export async function apiUpdateSettings(settings: StoreSettings): Promise<{ success: boolean; settings?: StoreSettings; error?: string; cleanupWarning?: string }> {
  try {
    const res = await fetch(`${API_URL}/api/settings`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify(settings) });
    return await parseResponse<any>(res);
  } catch (err: any) { return { success: false, error: err.message }; }
}


export async function apiGetCoupons(): Promise<{ connected: boolean; coupons: Coupon[] }> {
  try { const res = await fetch(`${API_URL}/api/coupons`, { credentials: 'include' }); const data = await parseResponse<any>(res); return { connected: data.connected ?? false, coupons: data.coupons || [] }; }
  catch { return { connected: false, coupons: [] }; }
}

export async function apiSaveCoupon(coupon: Coupon): Promise<{ success: boolean; coupon?: Coupon; error?: string }> {
  try { const res = await fetch(`${API_URL}/api/coupons`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify(coupon) }); return await parseResponse<any>(res); }
  catch (err: any) { return { success: false, error: err.message }; }
}

export async function apiDeleteCoupon(id: string): Promise<boolean> {
  try { const res = await fetch(`${API_URL}/api/coupons/${encodeURIComponent(id)}`, { method: 'DELETE', headers: jsonHeaders, credentials: 'include' }); return res.ok; } catch { return false; }
}

export async function apiValidateCoupon(payload: { code: string; email: string; pincode?:string; deliveryMode?:string; items: { productId: string; quantity: number; selectedSize?: import('../../shared/productSizes').ProductSizeKey }[] }): Promise<{ success: boolean; coupon?: Coupon; discountAmount?: number; freeDelivery?:boolean; sellingAt?:number|null; error?: string }> {
  try { const res = await fetch(`${API_URL}/api/coupons/validate`, { method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify(payload) }); return await parseResponse<any>(res); }
  catch (err: any) { return { success: false, error: err.message }; }
}

export interface CustomEnquiryResponse { success: boolean; orderNumber: string; }
export async function apiSendCustomEnquiry(payload: import('../components/CustomOrdersPage').CustomEnquiryPayload): Promise<CustomEnquiryResponse> {
  const res = await fetch(`${API_URL}/api/orders/custom`, {
    method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify(payload),
  });
  return parseResponse<CustomEnquiryResponse>(res);
}

export async function apiSetCustomOrderPrice(id:string,price:number):Promise<{success:boolean;order:Order}>{
  return parseResponse(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/custom-price',{method:'PATCH',headers:jsonHeaders,credentials:'include',body:JSON.stringify({price})}));
}
export async function apiAdjustStock(id: string, amount: number, direction: 'add' | 'reduce'): Promise<{success: boolean; bouquet?: RibbonBouquet; error?: string}> {
  try {
    const res = await fetch(`${API_URL}/api/admin/stock/${encodeURIComponent(id)}/${direction}`, {
      method: 'POST', headers: jsonHeaders, credentials: 'include', body: JSON.stringify({ amount }),
    });
    return await parseResponse<any>(res);
  } catch (error: any) { return { success: false, error: error.message }; }
}

export const apiAddStock = (id: string, amount: number) => apiAdjustStock(id, amount, 'add');

export interface CourierQuote {
  success: boolean;
  pincode: string;
  shippingCharge: number;
  chargeableWeightGrams: number;
  estimatedDeliveryDate: string | null;
  preparationDays: number;
  deliveryMode: import('../../shared/deliveryModes').DeliveryMode;
  transitDays?:number|null;
  estimatedDispatchDate?:string;
  earliestDeliveryDate?:string;
  approximate: boolean;
  estimateStatus?: string;
  codAvailable?: boolean;
}
export async function apiShippingQuote(pincode: string, weightGrams: number): Promise<CourierQuote> {
  const params = new URLSearchParams({ pincode, weightGrams: String(weightGrams) });
  return parseResponse<CourierQuote>(await fetch(`${API_URL}/api/shipping/quote?${params}`, { cache: 'no-store' }));
}
export async function apiShippingLocation(pincode:string):Promise<{success:boolean;pincode:string;location:string|null}>{
  return parseResponse(await fetch(API_URL+'/api/shipping/location?pincode='+encodeURIComponent(pincode),{cache:'no-store'}));
}
export async function apiShippingServiceability(pincode: string): Promise<{ success: boolean; serviceable: boolean; city: string | null; prepaid: boolean }> {
  return parseResponse(await fetch(`${API_URL}/api/shipping/serviceability?pincode=${encodeURIComponent(pincode)}`, { cache: 'no-store' }));
}

export type CartCourierQuote = Omit<CourierQuote,'shippingCharge'> & {
  shippingCharge:number|null;
  customerDeliveryFee:number;
  freeDeliveryEligible:boolean;
};
export async function apiCartShippingQuote(pincode:string,items:{productId:string;quantity:number;selectedSize?:string}[]):Promise<CartCourierQuote & {subtotal:number;options:CartCourierQuote[]}>{
  return parseResponse(await fetch(API_URL+'/api/shipping/cart-quote',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({pincode,items}),cache:'no-store'}));
}
export async function apiAdminParcelQuote(id:string,parcel:import('../../shared/parcelShipping').Parcel):Promise<CourierQuote>{
  return parseResponse(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/parcel-quote',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({parcel})}));
}
export async function apiMarkOrderPaid(id:string):Promise<{success:boolean;order:Order}>{
  return parseResponse(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/payment',{method:'PATCH',headers:jsonHeaders,credentials:'include',body:JSON.stringify({confirmReceived:true})}));
}
export async function apiReadyForPickup(id:string,payload:{parcel:import('../../shared/parcelShipping').Parcel;pickupDate:string;pickupTime:string;paymentConfirmed:boolean;confirmSingleBox:boolean;acceptedCourierFee:number}):Promise<{success:boolean;order:Order}>{
  return parseResponse(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/ready-for-pickup',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify(payload)}));
}

export async function apiListBlogPosts() {
  const res = await fetch(`${API_URL}/api/admin/blog`, authOptions);
  return (await parseResponse<{ posts: BlogPost[] }>(res)).posts;
}

export async function apiSaveBlogPost(fields: BlogFields, publish: boolean, slug?: string) {
  const res = await fetch(`${API_URL}/api/admin/blog`, {
    ...authOptions, method: 'PUT', headers: jsonHeaders, body: JSON.stringify({ ...fields, publish, slug }),
  });
  return (await parseResponse<{ post: BlogPost }>(res)).post;
}

export async function apiGetBlogBanner() {
  const res = await fetch(`${API_URL}/api/admin/blog/banner`, authOptions);
  return (await parseResponse<{ banner: BlogBanner }>(res)).banner;
}

export async function apiSaveBlogBanner(banner: BlogBanner) {
  const res = await fetch(`${API_URL}/api/admin/blog/banner`, {
    ...authOptions, method: 'PUT', headers: jsonHeaders, body: JSON.stringify(banner),
  });
  return (await parseResponse<{ banner: BlogBanner }>(res)).banner;
}

export async function apiGetAbout(): Promise<AboutContent> {
  const res = await fetch(`${API_URL}/api/admin/about`, { ...authOptions, cache: 'no-store' });
  return (await parseResponse<{ content: AboutContent }>(res)).content;
}
export async function apiSaveAbout(content: AboutContent): Promise<AboutContent> {
  const res = await fetch(`${API_URL}/api/admin/about`, { ...authOptions, method: 'PUT', headers: jsonHeaders, body: JSON.stringify(content) });
  return (await parseResponse<{ content: AboutContent }>(res)).content;
}

export async function apiListSeoCollections(){return (await parseResponse<{pages:SeoCollection[]}>(await fetch(API_URL+'/api/admin/seo-collections',authOptions))).pages;}
export async function apiSaveSeoCollection(page:SeoCollection){return (await parseResponse<{page:SeoCollection}>(await fetch(API_URL+'/api/admin/seo-collections',{...authOptions,method:'PUT',headers:jsonHeaders,body:JSON.stringify(page)}))).page;}

export async function apiGetWishlist():Promise<string[]>{return (await parseResponse<{ids:string[]}>(await fetch(API_URL+'/api/customers/wishlist',{credentials:'include',headers:{'X-JG-Client':'1'},cache:'no-store'}))).ids;}
export async function apiSetWishlistItem(id:string,saved:boolean):Promise<string[]>{return (await parseResponse<{ids:string[]}>(await fetch(API_URL+'/api/customers/wishlist',{method:'PUT',credentials:'include',headers:jsonHeaders,body:JSON.stringify({id,saved})}))).ids;}

export async function apiGenerateCoupons(payload:Pick<Coupon,'discountType'|'discountValue'|'expiresAt'|'applicableProductIds'|'firstOrderOnly'|'active'|'freeDelivery'|'freeDeliveryPinCodes'>&{prefix:string;quantity:number}):Promise<Coupon[]>{
 const response=await fetch(API_URL+'/api/coupons/generate',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify(payload)});
 return (await parseResponse<{coupons:Coupon[]}>(response)).coupons;
}

export async function apiUpdateCouponExpiries(edits:{id:string;expiresAt:string}[]):Promise<Coupon[]>{
 const response=await fetch(API_URL+'/api/coupons/expiry',{method:'PATCH',headers:jsonHeaders,credentials:'include',body:JSON.stringify({edits})});
 return (await parseResponse<{coupons:Coupon[]}>(response)).coupons;
}

export async function apiSetCouponActive(id:string,active:boolean):Promise<Coupon>{
 return (await parseResponse<{coupon:Coupon}>(await fetch(API_URL+'/api/coupons/'+encodeURIComponent(id)+'/active',{method:'PATCH',headers:jsonHeaders,credentials:'include',body:JSON.stringify({active})}))).coupon;
}

export async function apiSyncGoogleSheets(kind:'users'|'orders'):Promise<{rows:number;tabs:string[];url:string}>{return parseResponse(await fetch(API_URL+'/api/admin/sheets/'+kind,{method:'POST',credentials:'include',headers:jsonHeaders,body:'{}'}));}

export async function apiRequestRecovery(email:string){return parseResponse<{success:boolean;message:string}>(await fetch(API_URL+'/api/customers/recovery/request',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({email})}));}
export async function apiResetPassword(email:string,otp:string,password:string){return parseResponse<{success:boolean}>(await fetch(API_URL+'/api/customers/recovery/reset',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({email,otp,password})}));}

export async function apiManageCustomer(id:string,payload:{action:'delete'|'ban'|'unban';confirmation:string;days?:number;permanent?:boolean}){return parseResponse<{success:boolean;user:UserAccount|null}>(await fetch(API_URL+'/api/admin/customers/'+encodeURIComponent(id)+'/manage',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify(payload)}));}
export async function apiDeleteOrder(id:string,confirmation:string,testOnly=false){return parseResponse<{success:boolean;warning?:string}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id),{method:'DELETE',headers:jsonHeaders,credentials:'include',body:JSON.stringify({confirmation,testOnly})}));}
export async function apiMarkOrderUnpaid(id:string){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/payment',{method:'PATCH',headers:jsonHeaders,credentials:'include',body:JSON.stringify({correctUnpaid:true})}));}
export async function apiCustomerOrderAction(id:string,action:'cancel'|'exchange'|'refund'|'delayed-cancellation',reason:string,details='',payout?:import('../../shared/refundPayout').RefundPayoutInput){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/customers/orders/'+encodeURIComponent(id)+'/'+action,{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({reason,details,payout})}));}

export async function apiAvatar(image?:string){return parseResponse<{url:string}>(await fetch(API_URL+'/api/customers/avatar',{method:'POST',credentials:'include',headers:jsonHeaders,body:JSON.stringify(image?{image}:{remove:true})}));}

export async function apiGetRewards(){return parseResponse<{versionId:string;tiers:import('../../shared/rewards').RewardProgress[];restriction?:string}>(await fetch(API_URL+'/api/customers/rewards',{credentials:'include',headers:jsonHeaders}));}
export async function apiGetRewardPrograms(){return parseResponse<{versions:import('../../shared/rewards').RewardVersion[]}>(await fetch(API_URL+'/api/admin/rewards',{credentials:'include',headers:jsonHeaders}));}
export async function apiPublishRewards(tiers:{mode?:import('../../shared/rewards').MilestoneMode;amount?:number;id?:string;orders:number;minimum:number;productId:string;size?:string;title?:string;worth?:number;imageUrl?:string;bannerUrl?:string;active?:boolean}[]){return parseResponse<{version:import('../../shared/rewards').RewardVersion}>(await fetch(API_URL+'/api/admin/rewards',{method:'POST',credentials:'include',headers:jsonHeaders,body:JSON.stringify({tiers})}));}

export async function apiGetVipBadge(){return parseResponse<import('../../shared/vipBadges').VipBadge>(await fetch(API_URL+'/api/customers/vip-badge',{credentials:'include',headers:jsonHeaders,cache:'no-store'}));}
export async function apiGetVipBadgeRules(){return parseResponse<{revision:string|null;rules:import('../../shared/vipBadges').VipBadgeRule[]}>(await fetch(API_URL+'/api/admin/vip-badges',{credentials:'include',headers:jsonHeaders,cache:'no-store'}));}
export async function apiSaveVipBadgeRules(rules:import('../../shared/vipBadges').VipBadgeRule[],revision:string|null){return parseResponse<{revision:string|null;rules:import('../../shared/vipBadges').VipBadgeRule[]}>(await fetch(API_URL+'/api/admin/vip-badges',{method:'POST',credentials:'include',headers:jsonHeaders,body:JSON.stringify({rules,revision})}));}

export type PersonalDetailsInput={firstName:string;lastName:string;alternativePhone:string;birthDate:string};
export async function apiSavePersonalDetails(details:PersonalDetailsInput){return (await parseResponse<{user:UserAccount}>(await fetch(API_URL+'/api/customers/personal-details',{method:'PATCH',credentials:'include',headers:jsonHeaders,body:JSON.stringify(details)}))).user;}
export async function apiSaveAddressBook(addresses:SavedDeliveryAddress[]){return (await parseResponse<{user:UserAccount}>(await fetch(API_URL+'/api/customers/address-book',{method:'PUT',credentials:'include',headers:jsonHeaders,body:JSON.stringify({addresses})}))).user;}

export async function apiDeletionOtp(action:'request'|'withdraw'){return parseResponse<{success:boolean}>(await fetch(API_URL+'/api/customers/deletion/otp',{method:'POST',credentials:'include',headers:jsonHeaders,body:JSON.stringify({action})}));}
export async function apiConfirmDeletion(action:'request'|'withdraw',otp:string,confirmation:string){return (await parseResponse<{user:UserAccount}>(await fetch(API_URL+'/api/customers/deletion/confirm',{method:'POST',credentials:'include',headers:jsonHeaders,body:JSON.stringify({action,otp,confirmation})}))).user;}
export interface RewardRestrictionAdminData {customers:Pick<UserAccount,'id'|'customerId'|'name'|'email'|'phone'|'accountDeletion'|'rewardRestriction'>[];registry:{previousCustomerId:string;requestedAt:string;completedAt:string;reason:string;active:boolean}[];waitingDays:number;enabled:boolean;total:number;page?:number;history:{action:string;targetId:string;at:string}[]}
export async function apiRewardRestrictions(q='',view:'summary'|'customers'|'deletion'='summary',filter='all',page=1){return parseResponse<RewardRestrictionAdminData>(await fetch(API_URL+'/api/admin/reward-restrictions?q='+encodeURIComponent(q)+'&view='+view+'&filter='+encodeURIComponent(filter)+'&page='+page,{credentials:'include',headers:jsonHeaders,cache:'no-store'}));}
export async function apiManageRewardRestrictions(payload:{action:'settings'|'restrict'|'restore'|'finalize'|'global';id?:string;reason?:string;waitingDays?:number;enabled?:boolean}){return parseResponse<{success:boolean}>(await fetch(API_URL+'/api/admin/reward-restrictions',{method:'POST',credentials:'include',headers:jsonHeaders,body:JSON.stringify(payload)}));}

export type ProductOffer=Pick<Coupon,'code'|'discountType'|'discountValue'|'applicableProductIds'>;
export async function apiProductOffers(){return parseResponse<{offers:ProductOffer[]}>(await fetch(API_URL+'/api/customers/product-offers',{headers:jsonHeaders,credentials:'include',cache:'no-store'}));}

export async function apiGetAppDownloads(){const res=await fetch(API_URL+'/api/admin/app-downloads',{credentials:'include',cache:'no-store'});return parseResponse<{total:number;recent:{id:string;version:string;at:string;customer:string}[]}>(res);}

export async function apiOrderProgress(id:string,kind:'payment'|'exchange',status:string){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/progress',{method:'PATCH',headers:jsonHeaders,credentials:'include',body:JSON.stringify({kind,status})}));}

export type AdminTrustedDevice={id:string;userAgent:string;createdAt:string;lastUsedAt:string;expiresAt:string;current:boolean};
export async function apiAdminTrustedDevices(){return parseResponse<{enabled:boolean;devices:AdminTrustedDevice[]}>(await fetch(API_URL+'/api/admin/trusted-devices',{credentials:'include',cache:'no-store'}));}
export async function apiRevokeAdminDevice(id:string,password:string,otp:string,pin:string){return parseResponse<{success:boolean;currentRevoked:boolean}>(await fetch(API_URL+'/api/admin/trusted-devices/'+encodeURIComponent(id)+'/revoke',{method:'POST',credentials:'include',headers:jsonHeaders,body:JSON.stringify({password,otp,pin})}));}

export async function apiRefundProgress(id:string,status:string,extra:Record<string,unknown>={}){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/refund',{method:'PATCH',headers:jsonHeaders,credentials:'include',body:JSON.stringify({status,...extra})}));}
export async function apiUploadRefundEvidence(id:string,evidence:string){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/customers/orders/'+encodeURIComponent(id)+'/refund/evidence',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({evidence})}));}
export async function apiDownloadRefundEvidence(id:string){const response=await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/refund/evidence',{headers:jsonHeaders,credentials:'include'});if(!response.ok)throw new Error('Evidence unavailable.');const blob=await response.blob();const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='refund-evidence.'+({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'}[blob.type]||'bin');link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

export async function apiReversePickup(id:string,action:'reverse-pickup'|'reverse-track'){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/refund/'+action,{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({confirmBooking:action==='reverse-pickup'})}));}

export async function apiDelayedCancellationProgress(id:string,status:string,extra:Record<string,unknown>={}){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/delayed-cancellation',{method:'PATCH',headers:jsonHeaders,credentials:'include',body:JSON.stringify({status,...extra})}));}

export async function apiFailedDelivery(id:string,action:'reattempt'|'record-reattempt'|'confirm-customer-failure',note:string){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/failed-delivery',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({action,note,confirm:true})}));}

export async function apiRecordParcelLoss(id:string){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/parcel-loss',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({confirm:true})}));}

export async function apiSaveRefundPayout(id:string,payout:import('../../shared/refundPayout').RefundPayoutInput){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/customers/orders/'+encodeURIComponent(id)+'/refund/payout',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({payout})}));}
export async function apiReadRefundPayout(id:string){return parseResponse<{success:boolean;payout:import('../../shared/refundPayout').RefundPayout}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/refund/payout',{headers:jsonHeaders,credentials:'include',cache:'no-store'}));}

export async function apiAcceptCustomQuote(id:string,body:{agree:boolean;version:string;quoteRevision:string;amount:number}){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/customers/orders/'+encodeURIComponent(id)+'/custom-consent',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify(body)}));}

export async function apiRetryOrderEmail(id:string,event:import('../../shared/orderMail').OrderMailEvent){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/retry-email',{method:'POST',headers:jsonHeaders,credentials:'include',body:JSON.stringify({event})}));}

export type PaymentView={serverNow:number;canPay:boolean;upiId:string;upiName:string;qrUrl:string;order:{id:string;orderNumber:string;status:string;totalAmount:number;subtotal:number;deliveryFee:number;discountAmount?:number;items:{title:string;quantity:number;price:number}[];payment:{paymentStatus:string;expiresAt:string;submittedAt?:string;transactionRef?:string};cancellationReason?:string}};
function paymentToken(id:string){try{return localStorage.getItem('jb-payment-'+id)||sessionStorage.getItem('jb-payment-'+id)||'';}catch{return '';}}
export async function apiPaymentView(id:string){return parseResponse<PaymentView>(await fetch(API_URL+'/api/customers/orders/'+encodeURIComponent(id)+'/payment-view',{method:'POST',credentials:'include',headers:jsonHeaders,body:JSON.stringify({token:paymentToken(id)})}));}
export async function apiSubmitPayment(id:string,transactionRef:string){return parseResponse<{success:boolean}>(await fetch(API_URL+'/api/customers/orders/'+encodeURIComponent(id)+'/payment-submission',{method:'POST',credentials:'include',headers:jsonHeaders,body:JSON.stringify({token:paymentToken(id),transactionRef})}));}
export async function apiPaymentWindow(id:string,action:'extend'|'reject',hours?:number,reviewedSubmission?:string){return parseResponse<{success:boolean;order:Order}>(await fetch(API_URL+'/api/admin/orders/'+encodeURIComponent(id)+'/payment-window',{method:'PATCH',credentials:'include',headers:jsonHeaders,body:JSON.stringify({action,hours,reviewedSubmission,receiptChecked:!!reviewedSubmission})}));}
