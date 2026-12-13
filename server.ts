import {extensionHoursLeft, paymentHoursFor, validPaymentHours} from './shared/paymentWindow';
import {milestoneTarget} from './shared/rewards';
import {pollRevision,catalogueFields,orderFields,unchanged} from './server/pollRevision';
import { retryIdentity, recoverCheckout } from './server/checkoutRetry';
import { shadowfaxEstimates } from './shared/shadowfaxEstimates';
import {validSignupPassword} from './shared/signupPassword';
import {registerChatbot} from './server/chatbot.js';
import {calculateCodCharge} from './shared/codCharge';
import {validIndianMobile,validSignupEmail} from './shared/customerInputValidation';
import {renderProductSeoPage,productSitemapEntry} from './server/productSearchPage';
import {readFile as readSeoFile} from 'node:fs/promises';
import {ORDER_MAIL_EVENTS,orderMailAdd,statusMailEvent,type OrderMailEvent} from './shared/orderMail';
import {recordOrderConsent,recordCustomQuoteConsent,hasCustomQuoteConsent} from './shared/orderConsent';
import {GRIEVANCE_CATEGORIES,GRIEVANCE_NEXT,grievanceDeadlines,grievanceText,type GrievanceStatus,type Grievance} from './shared/grievance';
import {normalizeRefundPayout,payoutEditable,validateRefundCompletion} from './shared/refundPayout';
import {readPrivatePayout,erasePrivatePayout} from './server/refundPayout';
import {mongoRefundWithPayout} from './server/mongodb';
import { isStockAdjustmentAmount } from './shared/stockRules';
import {OAuth2Client} from 'google-auth-library';
import {validSignupConsent,recordSignupConsent} from './shared/signupConsent';
import {marketingSubscribed,recordMarketingPreference,recordResubscribeRequest} from './shared/marketingConsent';
import {mongoSetMarketingPreference} from './server/mongodb';
import {brevoMarketingStatus,removeMarketingContact,marketingContactSuppressed} from './server/brevoMarketing';
import {marketingEnabled,reconcileMarketing,syncMarketingIfConfigured} from './server/marketingCampaigns';
import {brevoCampaignPage,brevoCampaignReport,analyticsError} from './server/brevoAnalytics';
import {setAccountDeletion,processDueAccountDeletions,finalizeAccountDeletion,accountOrderFilter} from './server/mongodb';
import {currentBadges,prepareBadges,resolveVipBadge,type VipBadgeVersion,type VipBadgeRule} from './shared/vipBadges';
import {customerRewards} from './server/rewards';
import {hasProductSizes as rewardHasSizes,productSizeFor as rewardSizeFor,PRODUCT_SIZE_LABELS as rewardSizeLabels} from './shared/productSizes';
import {otpEmail,orderStatusEmail} from './server/emailTemplates';
import {canSetManualStatus,matchesApprovedRefund,accountBanned,FULFILMENT_STATUSES,EXCHANGE_STATUSES,REFUND_NEXT,refundNext,refundDeadline,refundTotal,canRequestDelayedCancellation,dispatchTime,DELAYED_CANCEL_NEXT,delayedCancellationOpen,canReattemptDelivery,canResolveFailedDelivery,ndrFailureEvents,secondDeliveryFailure,lossResolutionPatch,PAYMENT_PROGRESS,PREPARATION_STATUSES,SHIPPING_STATUSES} from './shared/accountOrderRules';
import {syncGoogleSheets} from './server/googleSheets';
import {normalizeExpiryEdits,validCouponExpiry} from './shared/couponExpiry';
import {generateCouponCode,normalizeCouponPrefix,MAX_COUPON_BATCH,uniqueCouponUnavailable} from './shared/uniqueCoupons';
import {normalizeWishlist,validWishlistId,WISHLIST_LIMIT} from './shared/wishlist';
import { notifyIndexNow } from './server/indexNow';
import { sanitizeProductSeo } from './shared/productSeo';
import { registerBlogRoutes } from './server/blog';
import { registerAboutRoutes } from './server/about';
import { registerSeoCollections } from './server/seoCollections';
import { normalizeDeliveryAddress, normalizeDeliveryAddressBook } from './shared/deliveryAddress.js';
import { preparationDaysFor, enabledCourierModes, carrierModeCode, carrierShippingName, customerShippingFee, qualifiesForFreeDelivery, type CourierMode, type DeliveryMode } from './shared/deliveryModes';
import { validParcel, estimateParcel, chargeableGrams } from './shared/parcelShipping';
import type { Parcel } from './shared/parcelShipping';
import express from 'express';
import { shadowfaxWebhook, startShadowfaxReconciliation } from './server/shadowfaxTracking.js';
import crypto from 'crypto';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';
import { DEFAULT_CUSTOM_PRICING, estimateCustomOrder, sanitizeCustomPricing } from './shared/customPricing.js';
import { isValidCustomDeliveryDate, isValidCustomPhone, isValidCustomEmail } from './shared/customOrderValidation.js';
import { isServiceableCity, isValidOptionalDeliveryDate, SERVICE_CITY } from './shared/orderRules.js';
import { customerReviewId, reviewerDisplayName, reviewInputError } from './shared/reviewRules.js';
import { PRODUCT_SIZE_LABELS, PRODUCT_SIZE_KEYS, isProductSize, hasProductSizes, productDeliveryTotal, isValidProductSizeOption, normalizeProductSizes, productSizeFor, customSizeMap, validateCustomSizeFlowers } from './shared/productSizes.js';
import { DEFAULT_SITE_CONTENT, sanitizeSiteContent } from './shared/siteEditor.js';
import type { SiteContent } from './shared/siteEditor.js';
import {
  getMongoStatus,
  seedMongoCollections,
  buildCollections,
  buildCollectionsForCustomersAndProducts,
  setCustomMongoUri,
  getActiveMongoConfig,
  mongoGetCustomers,
  mongoSaveCustomer,
  mongoCompleteBasicDetails,
  mongoUpdateCustomerProfile,
  mongoVerifyCustomerLogin,
  mongoResetCustomerPassword,
  mongoManageCustomer,
  mongoCancelOrder,
  mongoDeleteSafeOrder,
  mongoGetBouquets,
  mongoSaveBouquet,
  mongoAdjustProductStock,
  mongoDeleteBouquet,
  mongoGetOrders,
  mongoFindOrderForCustomer,
  mongoFindCustomerByEmail,
  mongoGetOrdersForCustomer,
  mongoCreateOrder,
  getMongoDb,
  mongoGetSettings,
  mongoUpdateSettings,
  mongoGetCoupons,
  mongoSaveCoupon,
  mongoSetCouponActive,
  mongoCreateUniqueCoupons,
  mongoUpdateUniqueCouponExpiries,
  mongoDeleteCoupon,
  mongoFindCoupon,
  mongoCountCustomerCouponUses,
  mongoHasCustomerOrder,
} from './server/mongodb.js';

dotenv.config();

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
// Optional upgrades: a salted scrypt password hash and TOTP authenticator MFA.
const ADMIN_PASSWORD_SCRYPT = process.env.ADMIN_PASSWORD_SCRYPT || '';
const ADMIN_TOTP_SECRET = (process.env.ADMIN_TOTP_SECRET || '').replace(/\s/g, '').toUpperCase();
const ADMIN_PIN_SCRYPT = process.env.ADMIN_PIN_SCRYPT || '';
const AUTH_SECRET = process.env.AUTH_SECRET || '';
const isProduction = process.env.NODE_ENV === 'production';
const OWNER_COOKIE = 'jg_owner_session';
const OWNER_DEVICE_COOKIE = 'jg_owner_device';
const CUSTOMER_COOKIE = 'jg_customer_session';
const CLIENT_HEADER = 'x-jg-client';

if (!AUTH_SECRET) {
  console.warn('[Security] AUTH_SECRET is not configured. Admin/customer authentication will be unavailable until it is set.');
}

function base64Url(value: string) {
  return Buffer.from(value).toString('base64url');
}

function signToken(payload: Record<string, unknown>, ttlSeconds: number) {
  if (!AUTH_SECRET) throw new Error('AUTH_SECRET is not configured');
  const body = base64Url(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds }));
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string | undefined) {
  if (!token || !AUTH_SECRET) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(body).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload as { role: string; email?: string; exp: number; verified?: boolean; sessionVersion?:string; ownerSessionId?:string; ownerEpoch?:string };
  } catch {
    return null;
  }
}

function parseCookies(req: express.Request) {
  const raw = req.headers.cookie || '';
  return Object.fromEntries(raw.split(';').map(v => v.trim()).filter(Boolean).map(v => {
    const i = v.indexOf('=');
    return i === -1 ? [v, ''] : [v.slice(0, i), decodeURIComponent(v.slice(i + 1))];
  }));
}

function setAuthCookie(res: express.Response, name: string, token: string, maxAgeSeconds?: number) {
  const sameSite = isProduction ? 'SameSite=None; Secure' : 'SameSite=Lax';
  res.append('Set-Cookie', `${name}=${encodeURIComponent(token)}; Path=/; HttpOnly; ${maxAgeSeconds ? 'Max-Age='+maxAgeSeconds+'; ' : ''}${sameSite}`);
}

function clearAuthCookie(res: express.Response, name: string) {
  const sameSite = isProduction ? 'SameSite=None; Secure' : 'SameSite=Lax';
  res.append('Set-Cookie', `${name}=; Path=/; HttpOnly; Max-Age=0; ${sameSite}`);
}

function requireClientHeader(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (req.headers[CLIENT_HEADER] !== '1') return res.status(403).json({ success: false, error: 'Invalid client request.' });
  next();
}

const ADMIN_SESSION_SECONDS = 60 * 60 * 12;
const ADMIN_TRUST_SECONDS = 60 * 60 * 24 * 30;
function safeAdminCredentials(email: string, password: string): boolean {
  if (!ADMIN_EMAIL || !AUTH_SECRET || (!ADMIN_PASSWORD && !ADMIN_PASSWORD_SCRYPT)) return false;
  const suppliedEmail = crypto.createHmac('sha256', AUTH_SECRET).update(email).digest();
  const expectedEmail = crypto.createHmac('sha256', AUTH_SECRET).update(ADMIN_EMAIL).digest();
  const emailValid = crypto.timingSafeEqual(suppliedEmail, expectedEmail);
  let passwordValid = false;
  if (ADMIN_PASSWORD_SCRYPT) {
    const [salt, encodedHash] = ADMIN_PASSWORD_SCRYPT.split(':');
    try {
      if (salt && encodedHash && /^[a-f0-9]{32,}$/i.test(salt) && /^[a-f0-9]{128}$/i.test(encodedHash)) {
        const candidate = crypto.scryptSync(password, Buffer.from(salt, 'hex'), 64);
        passwordValid = crypto.timingSafeEqual(candidate, Buffer.from(encodedHash, 'hex'));
      }
    } catch { passwordValid = false; }
  } else {
    const supplied = crypto.createHmac('sha256', AUTH_SECRET).update(password).digest();
    const expected = crypto.createHmac('sha256', AUTH_SECRET).update(ADMIN_PASSWORD).digest();
    passwordValid = crypto.timingSafeEqual(supplied, expected);
  }
  return emailValid && passwordValid;
}
function decodeBase32(secret: string): Buffer | null {
  if (!/^[A-Z2-7]+=*$/.test(secret)) return null;
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, value = 0;
  const output: number[] = [];
  for (const character of secret.replace(/=+$/, '')) {
    value = (value << 5) | alphabet.indexOf(character);
    bits += 5;
    if (bits >= 8) { bits -= 8; output.push((value >>> bits) & 255); }
  }
  return output.length >= 10 ? Buffer.from(output) : null;
}
function adminTotpStep(code: string): number | null {
  if (!ADMIN_TOTP_SECRET || !/^\d{6}$/.test(code)) return null;
  const secret = decodeBase32(ADMIN_TOTP_SECRET);
  if (!secret) return null;
  const counter = Math.floor(Date.now() / 30000);
  for (let offset = -1; offset <= 1; offset++) {
    const buffer = Buffer.alloc(8);
    buffer.writeBigUInt64BE(BigInt(counter + offset));
    const digest = crypto.createHmac('sha1', secret).update(buffer).digest();
    const position = digest[digest.length - 1] & 0x0f;
    const number = ((digest[position] & 0x7f) << 24) | (digest[position + 1] << 16)
      | (digest[position + 2] << 8) | digest[position + 3];
    const expected = String(number % 1000000).padStart(6, '0');
    if (crypto.timingSafeEqual(Buffer.from(code), Buffer.from(expected))) return counter + offset;
  }
  return null;
}
// Only password-verified requests reach this code. Trust tokens are independent
// random secrets; MongoDB holds only their digests. No browser fingerprint is trusted.
type OwnerDevice = {_id:string; tokenHash:string; epoch:string; createdAt:Date; expiresAt:Date; lastUsedAt:Date; userAgent:string};
type OwnerSession = {_id:string; epoch:string; deviceId:string|null; expiresAt:Date};
type OwnerMfaState = {_id:string; window:number; attempts:number; lastStep?:number};
function ownerEpoch() {
  return crypto.createHmac('sha256',AUTH_SECRET).update(JSON.stringify([ADMIN_EMAIL,ADMIN_PASSWORD_SCRYPT||ADMIN_PASSWORD,ADMIN_TOTP_SECRET,ADMIN_PIN_SCRYPT])).digest('hex');
}
function ownerTokenHash(value:string) {return crypto.createHash('sha256').update(value).digest('hex');}
function ownerMfaConfigured(){return Boolean(ADMIN_TOTP_SECRET);}
function ownerChallenge(res:express.Response) {
  res.status(401).json({success:false,code:'OWNER_MFA_REQUIRED',requiresPin:Boolean(ADMIN_PIN_SCRYPT),error:'Enter a fresh authenticator code'+(ADMIN_PIN_SCRYPT?' and security PIN.':'.')});
}
async function verifyOwnerSecondFactor(req:express.Request,res:express.Response):Promise<boolean>{
  if (!ADMIN_TOTP_SECRET) {res.status(503).json({success:false,error:'Owner verification is not configured.'});return false;}
  const otp=String(req.body?.otp||'').trim(),pin=String(req.body?.pin||'').trim();
  if(!otp||(ADMIN_PIN_SCRYPT&&!pin)){ownerChallenge(res);return false;}
  const db=await getMongoDb();if(!db){res.status(503).json({success:false,error:'Verification temporarily unavailable.'});return false;}
  const states=db.collection<OwnerMfaState>('owner_mfa_state'),key=ownerEpoch(),now=Date.now(),window=Math.floor(now/(15*60*1000));
  // Atomic account-wide verification budget shared by all backend instances.
  const state=await states.findOneAndUpdate({_id:key},[{$set:{attempts:{$cond:[{$eq:['$window',window]},{$add:[{$ifNull:['$attempts',0]},1]},1]},window}}],{upsert:true,returnDocument:'after'});
  if(!state||state.attempts>5){res.status(429).json({success:false,error:'Too many verification attempts. Try again later.'});return false;}
  let pinValid=!ADMIN_PIN_SCRYPT;
  if(ADMIN_PIN_SCRYPT&&/^\d{6}$/.test(pin)){
    const [salt,hash]=ADMIN_PIN_SCRYPT.split(':');
    if(/^[a-f0-9]{32,}$/i.test(salt||'')&&/^[a-f0-9]{128}$/i.test(hash||'')){
      try{pinValid=crypto.timingSafeEqual(await new Promise<Buffer>((resolve,reject)=>crypto.scrypt(pin,Buffer.from(salt,'hex'),64,(err,key)=>err?reject(err):resolve(key))),Buffer.from(hash,'hex'));}catch{pinValid=false;}
    }
  }
  const step=adminTotpStep(otp);
  if(!pinValid||step===null){ownerChallenge(res);return false;}
  // Reject reuse across both login endpoints and sensitive-operation verification.
  const used=await states.updateOne({_id:key,$or:[{lastStep:{$exists:false}},{lastStep:{$lt:step}}]},{$set:{lastStep:step}});
  if(!used.modifiedCount){ownerChallenge(res);return false;}
  return true;
}
async function findOwnerDevice(req:express.Request){
  const token=parseCookies(req)[OWNER_DEVICE_COOKIE];
  if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
  const db=await getMongoDb();if(!db)return null;
  return db.collection<OwnerDevice>('owner_trusted_devices').findOne({tokenHash:ownerTokenHash(token),epoch:ownerEpoch(),expiresAt:{$gt:new Date()}});
}
async function issueOwnerLogin(req:express.Request,res:express.Response,email:string){
  if(ADMIN_PIN_SCRYPT&&!ADMIN_TOTP_SECRET)return res.status(503).json({success:false,error:'Owner verification is not configured correctly.'});
  if(!ownerMfaConfigured()){
    setAuthCookie(res,OWNER_COOKIE,signToken({role:'owner',email,ownerEpoch:ownerEpoch()},7200),7200);
    return res.json({success:true,connected:true,role:'admin',user:{email}});
  }
  const db=await getMongoDb();if(!db)return res.status(503).json({success:false,error:'Owner authentication unavailable.'});
  let device=await findOwnerDevice(req);
  const now=new Date(),epoch=ownerEpoch();
  if(!device){
    if(!await verifyOwnerSecondFactor(req,res))return;
    if(req.body?.trustDevice===true&&ADMIN_PIN_SCRYPT){
      const raw=crypto.randomBytes(32).toString('hex');
      device={_id:crypto.randomUUID(),tokenHash:ownerTokenHash(raw),epoch,createdAt:now,lastUsedAt:now,expiresAt:new Date(now.getTime()+ADMIN_TRUST_SECONDS*1000),userAgent:String(req.headers['user-agent']||'Unknown browser').slice(0,300)};
      await db.collection<OwnerDevice>('owner_trusted_devices').insertOne(device);
      setAuthCookie(res,OWNER_DEVICE_COOKIE,raw,ADMIN_TRUST_SECONDS);
    }
  } else {
    await db.collection<OwnerDevice>('owner_trusted_devices').updateOne({_id:device._id},{$set:{lastUsedAt:now}});
  }
  const sessionId=crypto.randomUUID();
  const expiresAt=new Date(Math.min(now.getTime()+ADMIN_SESSION_SECONDS*1000,device?.expiresAt.getTime()??Infinity));
  await db.collection<OwnerSession>('owner_sessions').insertOne({_id:sessionId,epoch,deviceId:device?._id??null,expiresAt});
  const ttl=Math.max(1,Math.floor((expiresAt.getTime()-now.getTime())/1000));
  setAuthCookie(res,OWNER_COOKIE,signToken({role:'owner',email,ownerSessionId:sessionId,ownerEpoch:epoch},ttl),ttl);
  return res.json({success:true,connected:true,role:'admin',user:{email}});
}
async function getOwnerAuth(req:express.Request){
  const auth=verifyToken(parseCookies(req)[OWNER_COOKIE]);
  if(!auth||auth.role!=='owner'||auth.email!==ADMIN_EMAIL||auth.ownerEpoch!==ownerEpoch())return null;
  if(!ownerMfaConfigured())return auth;
  if(!auth.ownerSessionId)return null;
  const db=await getMongoDb();if(!db)return null;
  const session=await db.collection<OwnerSession>('owner_sessions').findOne({_id:auth.ownerSessionId,epoch:ownerEpoch(),expiresAt:{$gt:new Date()}});
  if(!session)return null;
  if(session.deviceId&&!await db.collection<OwnerDevice>('owner_trusted_devices').findOne({_id:session.deviceId,epoch:ownerEpoch(),expiresAt:{$gt:new Date()}}))return null;
  return auth;
}
async function requireOwner(req:express.Request,res:express.Response,next:express.NextFunction){
  try{if(!await getOwnerAuth(req))return res.status(401).json({success:false,error:'Owner authentication required.'});next();}
  catch{return res.status(503).json({success:false,error:'Owner authentication unavailable.'});}
}

async function verifiedCustomerSession(req: express.Request) {
  const auth=verifyToken(parseCookies(req)[CUSTOMER_COOKIE]);
  if(auth?.role!=='customer'||!auth.email)return null;
  const account=await mongoFindCustomerByEmail(auth.email);
  if(!account||String(account.sessionVersion||'')!==String(auth.sessionVersion||''))return null;
  if(account.bannedUntil==='permanent'||Date.parse(account.bannedUntil||'')>Date.now())return null;
  return {auth,account};
}
async function getCustomerAuth(req: express.Request) {
  return (await verifiedCustomerSession(req))?.auth ?? null;
}

// Configure Cloudinary using environment variables only (no hardcoded credentials)
const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || '';
const CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || '';
const CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || '';

if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
}

// Email delivery uses AgentMail's HTTPS API instead of SMTP so it works on Render Free.
const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY || '';
const AGENTMAIL_INBOX_ID = process.env.AGENTMAIL_INBOX_ID || '';
const AGENTMAIL_ORDERS_INBOX_ID = process.env.AGENTMAIL_ORDERS_INBOX_ID?.trim() || '';
const AGENTMAIL_SUPPORT_INBOX_ID = process.env.AGENTMAIL_SUPPORT_INBOX_ID?.trim() || '';

async function sendEmailWithAgentMail({
  to,
  subject,
  html,text,channel='security',replyTo,
}: {
  to: string;
  subject: string;
  html: string;
  text?:string;
  channel?:'security'|'orders'|'support';
  replyTo?:string;
}) {
  const inbox=channel==='orders'?AGENTMAIL_ORDERS_INBOX_ID:channel==='support'?AGENTMAIL_SUPPORT_INBOX_ID:AGENTMAIL_INBOX_ID;
  if (!AGENTMAIL_API_KEY || !inbox) {
    throw new Error('Email verification service is not configured. Please set AGENTMAIL_API_KEY and AGENTMAIL_INBOX_ID in the Render environment variables.');
  }

  const response = await fetch(
    `https://api.agentmail.to/v0/inboxes/${encodeURIComponent(inbox)}/messages/send`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AGENTMAIL_API_KEY}`,
      },
      body: JSON.stringify({
        to: [to],
        subject,
        html,
        ...(text?{text}:{}),
        ...(replyTo?{reply_to:[replyTo]}:{}),
      }),
      signal:AbortSignal.timeout(12000),
    },
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      data?.message ||
      data?.error?.message ||
      data?.detail ||
      `Email API returned HTTP ${response.status}`;
    throw Object.assign(new Error(message),{httpStatus:response.status});
  }

  return data;
}

// In-memory OTP storage (10-minute validity)
interface OtpRecord {
  code: string;
  expiresAt: number;
  attempts: number;
}
const otpStore = new Map<string, OtpRecord>();
const otpRequestLog = new Map<string, number[]>();
const otpIpLog = new Map<string, number[]>();
const loginAttemptLog = new Map<string, number[]>();

function allowLoginAttempt(ip: string, max = 10) {
  const now = Date.now();
  const recent = (loginAttemptLog.get(ip) || []).filter(t => now - t < 15 * 60 * 1000);
  if (recent.length >= max) return false;
  recent.push(now);
  loginAttemptLog.set(ip, recent);
  return true;
}

function indiaTodayPlusDays(days: number) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
  const d = new Date(Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day) + days));
  return d.toISOString().slice(0, 10);
}

function couponDeliverySettings(c: any) {
  if(c.freeDelivery!==true)return {freeDelivery:false,freeDeliveryPinCodes:[]};
  const pins=c.freeDeliveryPinCodes;
  if(!Array.isArray(pins)||pins.length>500||pins.some((p:any)=>typeof p!=='string'||!/^\d{6}$/.test(p)))return null;
  return {freeDelivery:true,freeDeliveryPinCodes:[...new Set<string>(pins)]};
}
function couponFreeDelivery(coupon:any,pin:unknown,mode:unknown){
  return coupon?.freeDelivery===true && mode!=='express' && typeof pin==='string' && /^\d{6}$/.test(pin) && Array.isArray(coupon.freeDeliveryPinCodes) && (coupon.freeDeliveryPinCodes.length===0||coupon.freeDeliveryPinCodes.includes(pin));
}
function couponApplicableBase(coupon: any, items: any[]) {
  const applicableIds = Array.isArray(coupon.applicableProductIds)
    ? coupon.applicableProductIds.map((id: any) => String(id).trim()).filter(Boolean)
    : [];

  // An empty list means the coupon applies to every product. For a restricted
  // coupon, compare normalized product IDs only. Items reaching this helper
  // have already had their prices resolved from the database.
  const applicable = items.filter((item: any) => {
    const id = String(item?.bouquet?.id || item?.productId || '').trim();
    const size = item?.selectedSize || item?.bouquet?.selectedSize;
    return id && (applicableIds.length === 0 || applicableIds.includes(id) || (isProductSize(size) && applicableIds.includes(id+'::'+size)));
  });

  const base = applicable.reduce((sum: number, item: any) => {
    const price = Number(item?.bouquet?.price ?? item?.price ?? 0);
    const quantity = Number(item?.quantity ?? 0);
    return sum + (Number.isFinite(price) && price > 0 ? price : 0) * (Number.isFinite(quantity) ? quantity : 0);
  }, 0);

  return base;
}
function fixedSellingPrice(coupon:any,items:any[]){
  if(coupon?.discountType!=='SELL_AT')return null;
  const value=Number(coupon.discountValue);
  const base=couponApplicableBase(coupon,items);
  // Restrict to one eligible item to prevent unlimited merchandise at a single fixed order price.
  if(items.length!==1||items[0].quantity!==1||!Number.isFinite(value)||value<=0||value>base||base<=0)return null;
  return Math.round(value*100)/100;
}
function calculateCouponDiscount(coupon:any,items:any[]){
  const base=couponApplicableBase(coupon,items);
  if (base <= 0) return 0;
  const value = Number(coupon.discountValue || 0);
  if (!Number.isFinite(value) || value <= 0) return 0;
  const discount = coupon.discountType === 'SELL_AT' ? base-(fixedSellingPrice(coupon,items)??base) : coupon.discountType === 'PERCENT' ? base * value / 100 : value;
  return Math.min(Math.max(0, Math.round(discount * 100) / 100), base);
}

async function resolveCouponItems(items: any[], database: any) {
  const pricedItems: any[] = [];
  for (const item of items) {
    const productId = String(item?.productId || item?.bouquet?.id || '').trim();
    const quantity = Number(item?.quantity);
    if (!productId || !Number.isInteger(quantity) || quantity < 1) continue;

    if (productId.startsWith('custom-bouq-')) {
      pricedItems.push({ productId, quantity, price: 899 });
      continue;
    }

    // The products collection is the authoritative catalogue.
    // Coupon validation must use the same fallback as the public catalogue.
    const product = await database.collection('products').findOne({ id: productId });
    if (product) {
      const size = item?.selectedSize || item?.bouquet?.selectedSize || 'M';
      const variant = hasProductSizes({ category: product.category, sizeOptions: product.sizeOptions })
        ? productSizeFor(product as any, size) : null;
      if (hasProductSizes({ category: product.category, sizeOptions: product.sizeOptions }) && !variant) continue;
      pricedItems.push({
        productId: String(product.id || productId), quantity, selectedSize: variant?.size,
        price: variant ? variant.price : Number(product.price || 0),
      });
    }
  }
  return pricedItems;
}

async function startServer() {

  const app = express();
  app.disable('x-powered-by');
  if (isProduction) app.set('trust proxy', 1);
  const PORT = Number(process.env.PORT) || 3000;

  // Allow the Vercel frontend to call this Render backend.
  // Add FRONTEND_URL in Render Environment Variables.
  const allowedOrigins = [
    'http://localhost:5173',
    'https://jamebouquets.vercel.app',
    'https://jamebouquets.in',
    'https://www.jamebouquets.in',
    'https://jerrys-garden.vercel.app',
    'https://jerrysgarden-iggf6pgbv-jabedsprojects.vercel.app',
    ...(process.env.FRONTEND_URL || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  ].map((origin) => origin.replace(/\/$/, ''));

  app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && allowedOrigins.includes(origin)) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Vary', 'Origin');
    }

    res.header(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, OPTIONS'
    );
    res.header(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-JG-Client'
    );

    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('X-Content-Type-Options', 'nosniff');
    res.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.header('X-Frame-Options', req.method==='GET' && req.query['studio-preview']==='1' && !req.path.startsWith('/api/') ? 'SAMEORIGIN' : 'DENY');
    if (isProduction) res.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    if (req.path.startsWith('/api/')) res.header('Cache-Control', 'no-store');
    const fetchSite = req.headers['sec-fetch-site'];
    if (origin && !allowedOrigins.includes(origin)) return res.status(403).json({ success: false, error: 'Origin not allowed.' });
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !origin && fetchSite === 'cross-site') {
      return res.status(403).json({ success: false, error: 'Origin required.' });
    }

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }

    next();
  });

  // Body parsing for base64 uploads (up to 30mb)
  app.use('/api', (req, res, next) => {
    if (!allowLoginAttempt(`api:${String(req.ip || 'unknown')}`, 240)) return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
    next();
  });
  // Dedicated authenticated server-to-server callbacks, with a small JSON limit.
  const trackingOrders=async()=> (await getMongoDb())?.collection('orders')??null;
  app.post('/api/webhooks/shadowfax',express.json({limit:'32kb'}),shadowfaxWebhook('production',trackingOrders));
  app.post('/api/webhooks/shadowfax/staging',express.json({limit:'32kb'}),shadowfaxWebhook('staging',trackingOrders));
  app.use(express.json({ limit: '10mb' }));

  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  registerChatbot(app, requireOwner, requireClientHeader, getCustomerAuth);
  registerBlogRoutes(app, requireOwner, requireClientHeader);
  registerAboutRoutes(app, requireOwner, requireClientHeader);
  registerSeoCollections(app, requireOwner, requireClientHeader);

  // Download requests, not verified installations.
  app.post('/api/app-downloads',requireClientHeader,async(req,res)=>{
    try{
      if(!allowLoginAttempt('app-download:'+String(req.ip||'unknown'),20))return res.sendStatus(429);
      const version=String(req.body?.version||'');
      if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,39}$/.test(version))return res.sendStatus(400);
      const db=await getMongoDb();if(!db)return res.sendStatus(503);
      const auth=await getCustomerAuth(req);
      const account=auth?.email?await mongoFindCustomerByEmail(auth.email):null;
      await db.collection('app_downloads').insertOne({version,at:new Date(),customerRef:account?.id||null});
      return res.status(201).json({success:true});
    }catch{return res.sendStatus(503);}
  });
  app.get('/api/admin/app-downloads',requireOwner,async(_req,res)=>{
    try{
      const db=await getMongoDb();if(!db)return res.sendStatus(503);
      const events=db.collection('app_downloads');
      const [total,rows]=await Promise.all([events.countDocuments({}),events.find({}).sort({_id:-1}).limit(50).toArray()]);
      const refs=[...new Set(rows.map(r=>r.customerRef).filter(Boolean))];
      const customers=await db.collection('customers').find({id:{$in:refs}},{projection:{id:1,customerId:1,name:1}}).toArray();
      const byId=new Map(customers.map(c=>[c.id,c]));
      return res.json({success:true,total,recent:rows.map(r=>{const c=byId.get(r.customerRef);return {id:String(r._id),version:r.version,at:r.at,customer:c?String(c.customerId||c.name||'Registered customer'):'Guest / unavailable'};})});
    }catch{return res.status(503).json({success:false,error:'Download statistics unavailable'});}
  });
  // API Health check
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: "Jame Bouquets Bouquet API",
      auth: { ownerConfigured: Boolean(ADMIN_EMAIL && (ADMIN_PASSWORD || ADMIN_PASSWORD_SCRYPT) && AUTH_SECRET) },
      cloudinary: {
        configured: Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET),
      },
      email: {
        configured: Boolean(AGENTMAIL_API_KEY && AGENTMAIL_INBOX_ID),
      },
    });
  });

  // Cloudinary Upload API endpoint
  app.post('/api/upload-image', requireOwner, requireClientHeader, async (req, res) => {
    try {
      if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
        return res.status(500).json({
          success: false,
          error: 'Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in your .env file.',
        });
      }

      const { image, folder } = req.body;
      if (!image || typeof image !== 'string') return res.status(400).json({ success: false, error: 'No image data provided' });
      if (image.length > 7 * 1024 * 1024) return res.status(413).json({ success: false, error: 'Image is too large. Maximum size is 5 MB.' });
      if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(image)) return res.status(400).json({ success: false, error: 'Only JPEG, PNG and WebP images are allowed.' });

      const managedFolder = folder === 'jame_bouquets_branding' ? 'jame_bouquets_branding'
        : folder === 'jame_bouquets_payments' ? 'jame_bouquets_payments'
        : folder === 'jame_bouquets_collections' ? 'jame_bouquets_collections'
        : folder === 'jame_bouquets_themes' ? 'jame_bouquets_themes'
        : folder === 'jame_bouquets_blog' ? 'jame_bouquets_blog'
        : 'jerrys_garden_bouquets';
      const payload = image.split(',')[1] || '';
      const bytes = Buffer.from(payload, 'base64');
      if (!bytes.length || bytes.length > 5 * 1024 * 1024) {
        return res.status(413).json({ success: false, error: 'Invalid image or image exceeds 5 MB.' });
      }
      // Content-based IDs make repeated uploads of exactly the same image
      // idempotent, even if renamed locally or used in several editor slots.
      // Never overwrite an asset that might be referenced by live pages/history.
      const digest = crypto.createHash('sha256').update(bytes).digest('hex');
      const publicId = `${managedFolder}/jb_${digest.slice(0, 44)}`;
      let uploadResponse: any;
      let reused = false;
      try {
        uploadResponse = await cloudinary.uploader.upload(image, {
          folder: managedFolder,
          public_id: `jb_${digest.slice(0, 44)}`,
          unique_filename: false,
          overwrite: false,
          resource_type: 'image',
        });
        reused = uploadResponse.existing === true;
      } catch (err: any) {
        // Some Cloudinary configurations reply 409 instead of returning
        // {existing:true}. Re-read only that exact content-addressed asset.
        const code = Number(err?.http_code || err?.statusCode || err?.status || 0);
        if (code !== 409) throw err;
        const existing = await cloudinary.api.resource(publicId, { resource_type: 'image', type: 'upload' });
        uploadResponse = existing;
        reused = true;
      }

      return res.json({
        success: true,
        url: uploadResponse.secure_url,
        public_id: uploadResponse.public_id,
        width: uploadResponse.width,
        height: uploadResponse.height,
        format: uploadResponse.format,
        reused,
      });
    } catch (error: any) {
      console.error('Cloudinary upload error:', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to upload image to Cloudinary',
      });
    }
  });

  // Managed assets are never deleted while any draft, public page or
  // rollback version still references them.
  type ManagedFolder = 'jerrys_garden_bouquets' | 'jame_bouquets_branding'
    | 'jame_bouquets_collections' | 'jame_bouquets_themes';
  function managedCloudinaryId(imageUrl: unknown, expectedFolder: ManagedFolder): string | null {
    if (typeof imageUrl !== 'string' || !CLOUDINARY_CLOUD_NAME) return null;
    try {
      const url = new URL(imageUrl);
      if (url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com') return null;
      const parts = decodeURIComponent(url.pathname).split('/').filter(Boolean);
      if (parts[0] !== CLOUDINARY_CLOUD_NAME || parts[1] !== 'image' || parts[2] !== 'upload') return null;
      let start = 3;
      // Theme Editor saves Cloudinary URLs with non-destructive c_crop
      // transformations. Treat the transformed image as a reference to the
      // same underlying public_id, otherwise cleanup could delete a source
      // still used by the live website.
      while (/^(?:c_crop,x_\d+,y_\d+,w_\d+,h_\d+|f_auto,q_auto(?::best)?,w_\d+,c_limit)$/.test(parts[start] || '')) {
        start++;
      }
      if (/^v[0-9]+$/.test(parts[start] || '')) start++;
      if (parts.length !== start + 2 || parts[start] !== expectedFolder) return null;
      const filename = parts[start + 1];
      const match = /^([A-Za-z0-9_-]+)\.(?:png|jpe?g|webp|gif|avif)$/i.exec(filename);
      return match ? `${expectedFolder}/${match[1]}` : null;
    } catch {
      return null;
    }
  }

  async function cleanupUnreferencedCloudinaryImage(
    imageUrl: unknown,
    folder: ManagedFolder
  ): Promise<{ status: 'deleted' | 'skipped' | 'failed'; warning?: string }> {
    const publicId = managedCloudinaryId(imageUrl, folder);
    if (!publicId) return { status: 'skipped' };
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      return { status: 'failed', warning: 'Image cleanup was skipped because Cloudinary is not configured.' };
    }
    try {
      const database = await getMongoDb();
      // Fail closed: don't delete when references cannot be verified.
      if (!database) return { status: 'failed', warning: 'Image cleanup could not check database references.' };
      const imageRefs = await database.collection('products').find({}, { projection: { imageUrl: 1, 'sizeOptions.images': 1 } }).toArray();
      if (imageRefs.some(doc => [doc.imageUrl, ...(doc.sizeOptions ?? []).flatMap((option: any) => option.images ?? [])]
        .some(url => managedCloudinaryId(url, folder) === publicId))) return { status: 'skipped' };
      const currentSettings = await database.collection('settings').findOne({ key: 'store_settings' });
      if (managedCloudinaryId(currentSettings?.data?.logoUrl, folder) === publicId) return { status: 'skipped' };
      const siteContent = await database.collection('site_content').findOne({ key: 'homepage' });
      const usesImage = (config: any) => {
        const usesCollectionCover = Array.isArray(config?.collections?.cards)
          && config.collections.cards.some((card: any) => managedCloudinaryId(card.imageUrl, folder) === publicId);
        const usesPageBlock = Array.isArray(config?.blocks)
          && config.blocks.some((block: any) =>
            managedCloudinaryId(block.imageUrl, folder) === publicId
            || (Array.isArray(block.images)
              && block.images.some((url: string) => managedCloudinaryId(url, folder) === publicId)));
        const allMedia = [
          ...(Array.isArray(config?.studioPro?.pages)?config.studioPro.pages.flatMap((p:any)=>[p.socialImage,...(Array.isArray(p.sections)?p.sections.map((s:any)=>s.image):[])]):[]),
          ...(Array.isArray(config?.studioPro?.templates)?config.studioPro.templates.map((t:any)=>t.section?.image):[]),
          ...Object.values(config?.themeMedia || {}),
          ...Object.values(config?.themeMobileMedia || {}),
          ...Object.values(config?.originalImages || {}),
          ...Object.values(config?.valentines || {}).filter((v: any) => typeof v === 'string'),
          ...Object.values(config?.themeBanners || {}).map((b: any) => b?.imageUrl),
          ...Object.values(config?.themeExtras || {}).flatMap((p: any) => [
            p?.customImageUrl, p?.customMobileImageUrl, p?.navImageUrl, p?.navMobileImageUrl,
            p?.footerSceneUrl, p?.footerImageUrl, p?.footerMobileImageUrl,
          ]),
        ];
        return usesCollectionCover || usesPageBlock
          || allMedia.some(url => managedCloudinaryId(url, folder) === publicId);
      };
      if (siteContent && (
        usesImage(siteContent.draft) || usesImage(siteContent.published) || usesImage(siteContent.scheduled?.content) ||
        (Array.isArray(siteContent.history) && siteContent.history.some((version: any) => usesImage(version.content)))
      )) return { status: 'skipped' };

      const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
      if (result.result !== 'ok' && result.result !== 'not found') {
        console.error('[Cloudinary cleanup] Unexpected result for managed asset:', publicId, result.result);
        return { status: 'failed', warning: 'The old Cloudinary image could not be deleted. Check server logs.' };
      }
      return { status: 'deleted' };
    } catch (error) {
      console.error('[Cloudinary cleanup] Failed:', publicId, error);
      return { status: 'failed', warning: 'The old Cloudinary image could not be deleted. Check server logs.' };
    }
  }

  // A safe owner-only cleanup route for assets removed from their editor slot.
  // A referenced photo (including a rollback) is deliberately retained.
  app.post('/api/admin/media/cleanup', requireOwner, requireClientHeader, async (req, res) => {
    const url = req.body?.url;
    const folders: ManagedFolder[] = [
      'jame_bouquets_themes', 'jame_bouquets_collections',
      'jame_bouquets_branding', 'jerrys_garden_bouquets',
    ];
    const folder = folders.find(name => Boolean(managedCloudinaryId(url, name)));
    if (!folder) return res.status(400).json({ success: false, error: 'Not a managed Cloudinary image.' });
    const result = await cleanupUnreferencedCloudinaryImage(url, folder);
    if (result.status === 'failed') return res.status(503).json({ success: false, ...result });
    return res.json({ success: true, ...result });
  });

  // Owner authentication
  app.post('/api/admin/login', requireClientHeader, async (req, res) => {
    try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!allowLoginAttempt(String(req.ip || 'unknown'), 8)) return res.status(429).json({ success: false, error: 'Too many login attempts. Please try again later.' });
    if (!ADMIN_EMAIL || (!ADMIN_PASSWORD && !ADMIN_PASSWORD_SCRYPT) || !AUTH_SECRET) {
      return res.status(503).json({ success: false, error: 'Owner authentication is not configured on the server.' });
    }
    if (!email || !password || !safeAdminCredentials(email, password)) {
      return res.status(401).json({ success: false, error: 'Invalid owner credentials.' });
    }
    return await issueOwnerLogin(req,res,email);
    } catch {return res.status(503).json({success:false,error:'Owner authentication unavailable.'});}
  });

  app.get('/api/admin/session', async (req,res)=>{
    res.set('Cache-Control','no-store');
    try{const auth=await getOwnerAuth(req);return res.json({authenticated:Boolean(auth),email:auth?ADMIN_EMAIL:null});}
    catch{return res.status(503).json({authenticated:false,email:null});}
  });
  app.post('/api/admin/logout',requireClientHeader,async(req,res)=>{
    try{
      const auth=verifyToken(parseCookies(req)[OWNER_COOKIE]);
      if(auth?.role==='owner'&&auth.ownerSessionId){
        const db=await getMongoDb();if(!db)return res.status(503).json({success:false,error:'Logout unavailable.'});
        await db.collection<OwnerSession>('owner_sessions').deleteOne({_id:auth.ownerSessionId});
      }
      clearAuthCookie(res,OWNER_COOKIE);
      return res.json({success:true});
    }catch{return res.status(503).json({success:false,error:'Logout unavailable.'});}
  });
  app.get('/api/admin/trusted-devices',requireOwner,async(req,res)=>{
    try{
      res.set('Cache-Control','no-store');
      const db=await getMongoDb();if(!db)return res.sendStatus(503);
      const current=await findOwnerDevice(req);
      const devices=await db.collection<OwnerDevice>('owner_trusted_devices').find({epoch:ownerEpoch(),expiresAt:{$gt:new Date()}}).sort({lastUsedAt:-1}).limit(100).toArray();
      return res.json({enabled:ownerMfaConfigured()&&Boolean(ADMIN_PIN_SCRYPT),devices:devices.map(d=>({id:d._id,userAgent:d.userAgent,createdAt:d.createdAt,lastUsedAt:d.lastUsedAt,expiresAt:d.expiresAt,current:d._id===current?._id}))});
    }catch{return res.sendStatus(503);}
  });
  app.post('/api/admin/trusted-devices/:id/revoke',requireOwner,requireClientHeader,async(req,res)=>{
    try{
      if(!allowLoginAttempt('owner-revoke:'+String(req.ip||'unknown'),5))return res.sendStatus(429);
      if(!safeAdminCredentials(ADMIN_EMAIL,String(req.body?.password||'')))return res.status(401).json({success:false,error:'Invalid password.'});
      if(!await verifyOwnerSecondFactor(req,res))return;
      const db=await getMongoDb();if(!db)return res.sendStatus(503);
      const current=await findOwnerDevice(req),id=req.params.id;
      await db.collection<OwnerDevice>('owner_trusted_devices').deleteOne({_id:id,epoch:ownerEpoch()});
      await db.collection<OwnerSession>('owner_sessions').deleteMany({deviceId:id,epoch:ownerEpoch()});
      if(current?._id===id){clearAuthCookie(res,OWNER_DEVICE_COOKIE);clearAuthCookie(res,OWNER_COOKIE);}
      return res.json({success:true,currentRevoked:current?._id===id});
    }catch{return res.sendStatus(503);}
  });

  // OTP Email Verification Endpoints
  // 1. Send OTP to customer's email address
  function existingSignup(res:express.Response,email?:string) {
    return res.status(409).json({success:false,code:'ACCOUNT_EXISTS',error:'An account with this email already exists. Please sign in.',email});
  }
  app.post('/api/customers/signup-email',requireClientHeader,async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    if(!allowLoginAttempt('signup-check:'+String(req.ip||'unknown'),15))return res.sendStatus(429);
    const email=typeof req.body?.email==='string'?req.body.email.trim().toLowerCase():'';
    if(email.length>254||!/^\S+@[^@\s]+\.[^@\s]+$/.test(email))return res.sendStatus(400);
    try {
      const exists=email===ADMIN_EMAIL||Boolean(await mongoFindCustomerByEmail(email));
      return res.json({exists});
    }catch{return res.sendStatus(503);}
  });
  app.post('/api/send-otp', async (req, res) => {
    try {
      if(!validSignupConsent(req.body?.consent))return res.status(400).json({success:false,error:'Confirm your age and accept the current terms and privacy notice before requesting a signup code.'});
      const { email, name } = req.body;
      if (!email || typeof email !== 'string' || !email.includes('@')) {
        return res.status(400).json({ success: false, error: 'A valid email address is required.' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (!validSignupEmail(normalizedEmail)) return res.status(400).json({ success: false, error: 'Please enter a valid email from Gmail, Outlook, Yahoo or Hotmail.' });
      const nowMs = Date.now();
      const ipKey = String(req.ip || req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
      const recentIp = (otpIpLog.get(ipKey) || []).filter(t => nowMs - t < 15 * 60 * 1000);
      if (recentIp.length >= 10) return res.status(429).json({ success: false, error: 'Too many verification requests from this network. Please try again later.' });
      recentIp.push(nowMs);
      otpIpLog.set(ipKey, recentIp);
      if (normalizedEmail === ADMIN_EMAIL || await mongoFindCustomerByEmail(normalizedEmail)) return existingSignup(res);
      if (!AGENTMAIL_API_KEY || !AGENTMAIL_INBOX_ID) {
        return res.status(500).json({
          success: false,
          error: 'Email verification service is not configured. Please set AGENTMAIL_API_KEY and AGENTMAIL_INBOX_ID in the Render environment variables.',
        });
      }

      const recent = (otpRequestLog.get(normalizedEmail) || []).filter(t => nowMs - t < 15 * 60 * 1000);
      if (recent.length >= 3) return res.status(429).json({ success: false, error: 'Too many verification requests. Please try again later.' });
      recent.push(nowMs);
      otpRequestLog.set(normalizedEmail, recent);
      if (otpStore.has(normalizedEmail) && nowMs - (otpStore.get(normalizedEmail)!.expiresAt - 10 * 60 * 1000) < 60 * 1000) {
        return res.status(429).json({ success: false, error: 'Please wait 60 seconds before requesting another code.' });
      }
      // Generate a cryptographically secure 6-digit verification code
      const code = crypto.randomInt(100000, 1000000).toString();
      const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes expiry

      otpStore.set(normalizedEmail, {
        code,
        expiresAt,
        attempts: 0,
      });

      const recipientName = name ? String(name).trim() : 'Valued Customer';

      // Send email through AgentMail's HTTPS API (port 443), avoiding SMTP restrictions on Render Free.
      const branding=await mongoGetSettings();
      await sendEmailWithAgentMail({to:normalizedEmail,...otpEmail('signup',code,branding?.logoUrl,recipientName)});

      console.log(`[Jame Bouquets] OTP email successfully dispatched to: ${normalizedEmail}`);

      // Crucial: do NOT return the code to the frontend!
      return res.json({
        success: true,
        message: `A 6-digit verification code has been sent to ${normalizedEmail}. Please check your inbox or spam folder.`,
      });
    } catch (error: any) {
      console.error('[Jame Bouquets] Failed to send OTP email:', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to send verification email. Please check your email and try again.',
      });
    }
  });

  // 2. Verify OTP entered by customer
  app.post('/api/verify-otp', (req, res) => {
    try {
      const { email, otp } = req.body;
      if (!email || !otp) {
        return res.status(400).json({ success: false, error: 'Email and verification code are required.' });
      }

      const normalizedEmail = String(email).trim().toLowerCase();
      const enteredOtp = String(otp).trim();

      const record = otpStore.get(normalizedEmail);
      if (!record) {
        return res.status(400).json({
          success: false,
          error: 'No active verification code found for this email, or it has expired. Please request a new code.',
        });
      }

      if (Date.now() > record.expiresAt) {
        otpStore.delete(normalizedEmail);
        return res.status(400).json({
          success: false,
          error: 'Verification code has expired (valid for 10 minutes). Please request a new code.',
        });
      }

      record.attempts += 1;
      if (record.attempts > 5) {
        otpStore.delete(normalizedEmail);
        return res.status(429).json({
          success: false,
          error: 'Too many incorrect attempts. Please request a new verification code.',
        });
      }

      if (record.code !== enteredOtp) {
        return res.status(400).json({
          success: false,
          error: 'Invalid verification code. Please check your email and enter the 6-digit code again.',
        });
      }

      // Verification successful! Clean up record
      otpStore.delete(normalizedEmail);
      const verificationToken = signToken({ role: 'otp', email: normalizedEmail, verified: true }, 15 * 60);
      return res.json({
        success: true,
        message: 'Email verified successfully!',
        verificationToken,
      });
    } catch (error: any) {
      console.error('[Jame Bouquets] Error verifying OTP:', error);
      return res.status(500).json({
        success: false,
        error: 'Failed to verify code. Please try again.',
      });
    }
  });

  // ==========================================
  // MongoDB / admin-only operations
  // ==========================================

  app.get('/api/mongodb/status', requireOwner, async (req, res) => {
    try { return res.json(await getMongoStatus()); }
    catch (err: any) { return res.status(500).json({ configured: false, connected: false, error: 'Request failed. Please try again.' }); }
  });

  // Disabled in production unless explicitly enabled during supervised maintenance.
  const requireMaintenance = (_req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (isProduction && process.env.ALLOW_DATABASE_MAINTENANCE !== 'true') {
      return res.status(403).json({ success: false, error: 'Database maintenance is disabled in production.' });
    }
    next();
  };
  // Development/database maintenance endpoints are owner-only.
  app.post('/api/mongodb/build-collections', requireOwner, requireClientHeader, requireMaintenance, async (req, res) => {
    try {
      const results = await buildCollections(req.body || {});
      return res.json({ success: true, message: 'Collections verified successfully.', results });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  app.post('/api/mongodb/build-customers-products', requireOwner, requireClientHeader, requireMaintenance, async (req, res) => {
    try {
      const results = await buildCollectionsForCustomersAndProducts(req.body || {});
      return res.json({ success: true, message: 'Collections verified successfully.', results });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  app.post('/api/mongodb/config', requireOwner, requireClientHeader, requireMaintenance, async (req, res) => {
    // Intentionally retained for the existing dashboard, but now owner-only.
    try {
      const { uri, database } = req.body || {};
      if (!uri || typeof uri !== 'string' || !uri.startsWith('mongodb')) return res.status(400).json({ success: false, error: 'A valid MongoDB URI is required.' });
      setCustomMongoUri(uri, database);
      return res.json({ success: true, message: 'MongoDB configuration updated.', status: await getMongoStatus() });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  app.post('/api/mongodb/seed', requireOwner, requireClientHeader, requireMaintenance, async (req, res) => {
    try {
      const results = await seedMongoCollections(req.body || {});
      return res.json({ success: true, message: 'Data synchronized with MongoDB.', results });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  app.post('/api/admin/sheets/:kind',requireOwner,requireClientHeader,async(req,res)=>{
    const kind=req.params.kind;if(kind!=='users'&&kind!=='orders')return res.sendStatus(404);
    try{const customers=kind==='users'?await mongoGetCustomers():[];const orders=await mongoGetOrders();if(!customers||!orders)return res.status(503).json({success:false,error:'Database unavailable.'});const result=await syncGoogleSheets(kind,customers,orders);return res.json({success:true,...result});}catch(err:any){return res.status(502).json({success:false,error:typeof err?.message==='string'&&/^(Google|Spreadsheet|Use two|A synchronization)/.test(err.message)?err.message:'Spreadsheet sync failed. Check credentials and permissions.'});}
  });

  // Customers: only owner can list customers. Registration/login are public.
  app.get('/api/customers', requireOwner, async (req, res) => {
    try {
      res.set('Cache-Control','private, no-store');
      const directory=req.query.directory==='1';
      const db=await getMongoDb();
      if(!db)return res.sendStatus(503);
      const [accounts,config]=await Promise.all([
        mongoGetCustomers(),
        directory?db.collection('vip_badges').findOne({key:'active'},{projection:{versions:1,_id:0}}):null
      ]);
      if(!accounts)return res.status(503).json({success:false,connected:false,customers:[]});
      const customers=accounts.map(c=>({
        id:c.id,customerId:c.customerId,createdAt:c.createdAt,name:c.name,email:c.email,phone:c.phone,
        address:c.address,alternativePhone:c.alternativePhone,birthDate:c.birthDate,isVerified:c.isVerified,
        savedDeliveryAddresses:c.savedDeliveryAddresses,addresses:c.addresses,bannedUntil:c.bannedUntil,
        accountDeletion:c.accountDeletion,rewardRestriction:c.rewardRestriction,marketingPreference:c.marketingPreference
      }));
      return res.json({success:true,connected:true,customers,...(directory?{vipVersions:config?.versions??[]}:{})});
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  app.post('/api/admin/customers/:id/manage',requireOwner,requireClientHeader,async(req,res)=>{
    const action=req.body?.action,confirmation=req.body?.confirmation;
    if(!['delete','ban','unban'].includes(action)||confirmation!==(action==='delete'?'DELETE USER':action==='ban'?'BAN USER':'UNBAN USER'))return res.status(400).json({success:false,error:'Confirmation text does not match.'});
    const days=Number(req.body?.days),permanent=req.body?.permanent===true;
    if(action==='ban'&&!permanent&&(!Number.isInteger(days)||days<1||days>3650))return res.status(400).json({success:false,error:'Choose 1–3650 days or permanent.'});
    try{const result=await mongoManageCustomer(req.params.id,action,action==='ban'?(permanent?'permanent':new Date(Date.now()+days*86400000).toISOString()):null,ADMIN_EMAIL);if(result===null)return res.sendStatus(503);if(!result)return res.status(404).json({success:false,error:'Customer not found.'});return res.json({success:true,user:action==='delete'?null:result});}catch{return res.status(500).json({success:false,error:'Account update failed.'});}
  });
  const googleAudience=process.env.GOOGLE_CLIENT_ID?.trim();
  const googleVerifier=new OAuth2Client();
  app.get('/api/customers/google-config',(_req,res)=>res.json({clientId:googleAudience||''}));
  app.post('/api/customers/google',requireClientHeader,async(req,res)=>{
    if(!googleAudience)return res.status(503).json({error:'Google sign-in is awaiting setup.'});
    if(!allowLoginAttempt(String(req.ip||'unknown'),10))return res.status(429).json({error:'Please try again later.'});
    try {
      const ticket=await googleVerifier.verifyIdToken({idToken:String(req.body?.credential||''),audience:googleAudience});
      const identity=ticket.getPayload();
      const email=identity?.email?.trim().toLowerCase();
      if(!identity?.email_verified||!email||(!email.endsWith('@gmail.com')&&!identity.hd))return res.status(403).json({error:'Use email verification for this account.'});
      if(email===ADMIN_EMAIL){
        if(req.body.intent==='signup')return existingSignup(res,email);
        return res.status(403).json({error:'Use owner sign-in with your password and verification code.'});
      }
      let user=await mongoFindCustomerByEmail(email);
      let created=false;
      if(!user){
        if(!validSignupEmail(email))return res.status(400).json({error:'Please enter a valid email from an approved provider.'});
        // Older storefront builds retain their email-verification flow.
        if(req.body.oneClick!==true)return res.json({success:true,email,verificationToken:signToken({role:'otp',email,verified:true},900)});
        const signupConsent=recordSignupConsent(req.body.consent);
        if(!signupConsent)return res.status(400).json({error:'Confirm you are 18 or older and accept the terms and privacy policy.'});
        const rawName=typeof identity.name==='string'?identity.name.replace(/[<>\x00-\x1f]/g,'').trim().slice(0,120):'';
        const name=rawName.length>=2?rawName:'Customer';
        try{
          user=await mongoSaveCustomer({name,email,isVerified:true,signupConsent,marketingPreference:recordMarketingPreference(req.body.marketingConsent===true,'signup')||undefined});
          if(!user)return res.status(503).json({error:'Account service temporarily unavailable. Please try again.'});
          created=true;
        }catch(e:any){
          if(e?.code!==11000)throw e;
          user=await mongoFindCustomerByEmail(email);
        }
      }
      if(!user||!user.isVerified||accountBanned(user.bannedUntil))return res.status(403).json({error:'Unable to sign in.'});
      if(req.body.intent==='signup'&&req.body.oneClick!==true&&!created)return existingSignup(res,email);
      const remember=req.body.rememberMe===true||created;
      const ttl=remember?2592000:86400;
      setAuthCookie(res,CUSTOMER_COOKIE,signToken({role:'customer',email,sessionVersion:user.sessionVersion||''},ttl),remember?ttl:undefined);
      if(created&&marketingSubscribed(user.marketingPreference))void getMongoDb().then(db=>db&&syncMarketingIfConfigured(db,user.email)).catch(()=>{});
      return res.json({success:true,user,created});
    } catch {return res.status(401).json({error:'Google sign-in could not be verified.'});}
  });
  app.post('/api/customers/basic-details',requireClientHeader,async(req,res)=>{
    const auth=await getCustomerAuth(req);
    if(auth?.role!=='customer'||!auth.email)return res.sendStatus(401);
    const {name,phone}=req.body||{};
    const consent=recordSignupConsent(req.body?.consent);
    if(!consent||typeof name!=='string'||name.trim().length<2||name.length>120||/[<>\x00-\x1f]/.test(name)||typeof phone!=='string'||!validIndianMobile(phone))return res.status(400).json({error:'Enter your full name, a valid phone number and confirm consent.'});
    try {
      const user=await mongoCompleteBasicDetails(auth.email,name.trim(),phone.trim(),consent,recordMarketingPreference(req.body?.marketingConsent,'signup')||undefined);
      if(!user)return res.status(409).json({error:'Your profile could not be completed. Sign in and try again.'});
      if(marketingSubscribed(user.marketingPreference))void getMongoDb().then(db=>db&&syncMarketingIfConfigured(db,auth.email)).catch(()=>{});
      return res.json({success:true,user});
    }catch{return res.status(503).json({error:'Could not save details. Please retry.'});}
  });
  app.post('/api/customers/register', requireClientHeader, async (req, res) => {
    try {
      const staged=req.body?.staged===true;
      const { email, address, password, verificationToken } = req.body || {};
      const name=staged?'Customer':req.body?.name, phone=staged?'':req.body?.phone;
      const signupConsent=recordSignupConsent(req.body?.consent);
      if(!signupConsent)return res.status(400).json({success:false,error:'Confirm that you are 18 or older and accept the current terms and privacy notice before registering.'});
      if (!name || !email || (!staged && !phone) || !password || typeof verificationToken !== 'string') return res.status(400).json({ success: false, error: 'Name, email, phone, password and email verification are required.' });
      const otpAuth = verifyToken(verificationToken);
      const normalizedEmail = String(email).trim().toLowerCase();
      if(!validSignupEmail(normalizedEmail))return res.status(400).json({success:false,error:'Please enter a valid email from an approved provider.'});
      if (!otpAuth || otpAuth.role !== 'otp' || !otpAuth.verified || otpAuth.email !== normalizedEmail) return res.status(401).json({ success: false, error: 'Email verification is required before creating the account.' });
      if (typeof name !== 'string' || name.trim().length < 2 || name.length > 120 || /[<>\x00-\x1f]/.test(name) || typeof email !== 'string' || email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizedEmail) || typeof phone !== 'string' || (!staged && !validIndianMobile(phone)) || (address != null && (typeof address !== 'string' || address.length > 500 || /[<>\x00-\x1f]/.test(address))) || typeof password !== 'string' || password.length > 128) return res.status(400).json({ success: false, error: 'Invalid registration details.' });
      if (normalizedEmail === ADMIN_EMAIL || await mongoFindCustomerByEmail(normalizedEmail)) return existingSignup(res);
      if (!validSignupPassword(password)) return res.status(400).json({ success: false, error: 'Use 8–128 characters with an uppercase letter, a lowercase letter, a number and a special character.' });
      const saved = await mongoSaveCustomer({ name: String(name).trim(), email: normalizedEmail, phone: String(phone).trim(), address: String(address || '').trim(), password, isVerified: true, signupConsent, needsBasicDetails:staged, marketingPreference:recordMarketingPreference(req.body?.marketingConsent,'signup')||undefined });
      if (!saved) return res.status(503).json({ success: false, connected: false, error: 'Database is unavailable. Please try again.' });
      const token = signToken({ role: 'customer', email: normalizedEmail,sessionVersion:saved.sessionVersion||'' }, 60 * 60 * 24 * 30);
      setAuthCookie(res, CUSTOMER_COOKIE, token, 60 * 60 * 24 * 30);
      if(!staged&&marketingSubscribed(saved.marketingPreference))void getMongoDb().then(db=>db&&syncMarketingIfConfigured(db,normalizedEmail)).catch(()=>{});
      return res.json({ success: true, connected: true, user: saved });
    } catch (err: any) {
      if (err?.code === 11000) return existingSignup(res);
      return res.status(500).json({ success: false, error: 'Request failed. Please try again.' });
    }
  });

  app.post('/api/customers/login', requireClientHeader, async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!allowLoginAttempt(String(req.ip || 'unknown'), 10)) return res.status(429).json({ success: false, error: 'Too many login attempts. Please try again later.' });
      if (!email || !password) return res.status(400).json({ success: false, error: 'Email and password are required.' });
      if (ADMIN_EMAIL && email === ADMIN_EMAIL) {
        if ((!ADMIN_PASSWORD && !ADMIN_PASSWORD_SCRYPT) || !AUTH_SECRET || !safeAdminCredentials(email, password)) return res.status(401).json({ success: false, connected: true, error: 'Invalid email or password.' });
        return await issueOwnerLogin(req,res,email);
      }
      const verification = await mongoVerifyCustomerLogin(email, password);
      if (verification === null) return res.status(503).json({ success: false, connected: false, error: 'Database is unavailable. Please try again.' });
      if (!verification.success) return res.status(401).json({ success: false, connected: true, error: 'Invalid email or password.' });
      const remember=req.body?.rememberMe!==false;
      const ttl=remember?2592000:86400;
      const token=signToken({role:'customer',email,sessionVersion:verification.user?.sessionVersion||''},ttl);
      setAuthCookie(res,CUSTOMER_COOKIE,token,remember?ttl:undefined);
      return res.json({ success: true, connected: true, user: verification.user });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  // Password recovery is deliberately separate from signup OTP.
  const recovery=new Map<string,{digest:string;expires:number;attempts:number;accountId:string;issued:number}>();
  app.post('/api/customers/recovery/request',requireClientHeader,async(req,res)=>{
    const email=String(req.body?.email||'').trim().toLowerCase();
    const generic={success:true,message:'If a verified account exists, a recovery code has been sent.'};
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||email.length>254)return res.status(400).json({success:false,error:'Enter a valid email address.'});
    if(!allowLoginAttempt('recover-ip:'+String(req.ip||'unknown'),8)||!allowLoginAttempt('recover-email:'+email,4))return res.status(429).json({success:false,error:'Too many requests. Try later.'});
    if(!AUTH_SECRET)return res.status(503).json({success:false,error:'Recovery unavailable.'});
    const now=Date.now();for(const [key,value] of recovery)if(value.expires<=now)recovery.delete(key);
    if(recovery.has(email)&&now-recovery.get(email)!.issued<60000)return res.json(generic);
    try{
      const account=await mongoFindCustomerByEmail(email);
      if(account?.isVerified&&email!==ADMIN_EMAIL&&account.id){
        const otp=String(crypto.randomInt(100000,1000000));
        const digest=crypto.createHmac('sha256',AUTH_SECRET).update('recovery:'+email+':'+otp).digest('hex');
        recovery.set(email,{digest,expires:now+300000,attempts:0,accountId:account.id,issued:now});
        try{const branding=await mongoGetSettings();await sendEmailWithAgentMail({to:email,...otpEmail('recovery',otp,branding?.logoUrl)});}catch{recovery.delete(email);}
      }
      return res.json(generic);
    }catch{return res.json(generic);}
  });
  app.post('/api/customers/recovery/reset',requireClientHeader,async(req,res)=>{
    const email=String(req.body?.email||'').trim().toLowerCase(),otp=String(req.body?.otp||''),password=req.body?.password;
    if(!allowLoginAttempt('reset-ip:'+String(req.ip||'unknown'),15))return res.status(429).json({success:false,error:'Too many attempts.'});
    if(typeof password!=='string'||password.length<8||password.length>128||!/^\d{6}$/.test(otp))return res.status(400).json({success:false,error:'Enter the six-digit code and a password of 8–128 characters.'});
    const entry=recovery.get(email);
    if(!entry||entry.expires<=Date.now()||entry.attempts>=5)return res.status(400).json({success:false,error:'Invalid or expired code. Request a new one.'});
    entry.attempts++;
    const digest=crypto.createHmac('sha256',AUTH_SECRET).update('recovery:'+email+':'+otp).digest('hex');
    if(!crypto.timingSafeEqual(Buffer.from(digest),Buffer.from(entry.digest))){if(entry.attempts>=5)recovery.delete(email);return res.status(400).json({success:false,error:'Invalid or expired code.'});}
    recovery.delete(email);
    try{if(!await mongoResetCustomerPassword(email,password,entry.accountId))return res.status(400).json({success:false,error:'Recovery could not be completed. Request a new code.'});clearAuthCookie(res,CUSTOMER_COOKIE);return res.json({success:true});}catch{return res.status(503).json({success:false,error:'Recovery unavailable. Request a new code.'});}
  });

  app.post('/api/customers/logout', requireClientHeader, (req, res) => { clearAuthCookie(res, CUSTOMER_COOKIE); return res.json({ success: true }); });
  app.get('/api/customers/session', async (req, res) => {
    res.set('Cache-Control','private, no-store');
    try {
      if(req.query.storefront==='1' && await getOwnerAuth(req))
        return res.json({owner:true,authenticated:false});
      const session=await verifiedCustomerSession(req);
      const role=req.query.storefront==='1'?{owner:false}:{};
      return res.json(session?{...role,authenticated:true,user:session.account}:{...role,authenticated:false});
    } catch (err: any) {
      return res.status(500).json({ authenticated: false, error: 'Request failed. Please try again.' });
    }
  });

  // Promotional preferences are separate from essential account and order mail.
  app.get('/api/customers/marketing-preference',requireClientHeader,async(req,res)=>{
    try{const auth=await getCustomerAuth(req);if(auth?.role!=='customer'||!auth.email)return res.sendStatus(401);
      const account=await mongoFindCustomerByEmail(auth.email);if(!account)return res.sendStatus(404);
      const pending=Boolean(account.marketingPreference?.resubscribeRequestedAt);
      let subscribed=!account.accountDeletion&&marketingSubscribed(account.marketingPreference);
      if(subscribed&&await marketingContactSuppressed(auth.email)){subscribed=false;}
      return res.json({subscribed,pending,campaignsEnabled:marketingEnabled()});
    }catch{return res.status(503).json({error:'Could not load email preferences.'});}
  });
  app.put('/api/customers/marketing-preference',requireClientHeader,async(req,res)=>{
    try{const auth=await getCustomerAuth(req);if(auth?.role!=='customer'||!auth.email)return res.sendStatus(401);
      if(!allowLoginAttempt('marketing-pref:'+auth.email,15))return res.sendStatus(429);
      const preference=recordMarketingPreference(req.body?.subscribed,'profile');
      if(!preference)return res.status(400).json({error:'Choose whether to receive promotional email.'});
      if(preference.subscribed){
        const account=await mongoFindCustomerByEmail(auth.email);
        if(!account?.isVerified||account.accountDeletion||account.needsBasicDetails)return res.status(409).json({error:'Complete your verified account before subscribing.'});
        if(await marketingContactSuppressed(auth.email)){
          if(!await mongoSetMarketingPreference(auth.email,recordResubscribeRequest()))return res.status(409).json({error:'Could not record renewed consent.'});
          try{await removeMarketingContact(auth.email,true);}catch{/* Provider suppression still applies. */}
          return res.json({subscribed:false,pending:true,campaignsEnabled:marketingEnabled()});
        }
      }
      if(!await mongoSetMarketingPreference(auth.email,preference))return res.status(409).json({error:'Email preference could not be saved for this account.'});
      if(!preference.subscribed){try{await removeMarketingContact(auth.email,true);}catch{/* Pre-dispatch reconciliation retries removal. */}}
      if(preference.subscribed)void getMongoDb().then(db=>db&&syncMarketingIfConfigured(db,auth.email)).catch(()=>{});
      return res.json({subscribed:preference.subscribed,pending:false,campaignsEnabled:marketingEnabled()});
    }catch{return res.status(503).json({error:'Could not save email preferences.'});}
  });
  app.get('/api/admin/marketing/status',requireOwner,requireClientHeader,async(_req,res)=>{
    const status=await brevoMarketingStatus();
    return res.json({...status,campaignsEnabled:marketingEnabled()});
  });
  app.get('/api/admin/marketing/campaigns',requireOwner,requireClientHeader,async(req,res)=>{
    try{res.set('Cache-Control','no-store');return res.json(await brevoCampaignPage(req.query.offset));}catch(e){return res.status(503).json({error:analyticsError(e)});}
  });
  app.post('/api/admin/marketing/sync',requireOwner,requireClientHeader,async(req,res)=>{
    try{if(!allowLoginAttempt('admin-marketing-sync:'+String(req.ip||''),5))return res.sendStatus(429);const db=await getMongoDb();if(!db)return res.sendStatus(503);return res.json(await reconcileMarketing(db));}catch{return res.status(503).json({error:'Subscriber reconciliation failed. Check the Brevo connection.'});}
  });
  app.get('/api/admin/marketing/campaigns/:id/report',requireOwner,requireClientHeader,async(req,res)=>{
    try{res.set('Cache-Control','no-store');return res.json(await brevoCampaignReport(req.params.id));}catch(e){return res.status(503).json({error:analyticsError(e)});}
  });

  async function customerImage(value:unknown,folder:string){
    if(typeof value!=='string'||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)||value.length>2800000)throw Error('Invalid image');
    const result=await cloudinary.uploader.upload(value,{folder,resource_type:'image',transformation:[{width:1000,height:1000,crop:'limit',quality:'auto',fetch_format:'auto'}]});
    return String(result.secure_url);
  }
  app.post('/api/customers/avatar',requireClientHeader,async(req,res)=>{
    try{const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);if(!allowLoginAttempt('avatar:'+auth.email,5))return res.sendStatus(429);const url=req.body?.remove===true?'':await customerImage(req.body?.image,'jame_customer_avatars');const db=await getMongoDb();if(!db)return res.sendStatus(503);for(const name of ['customers','Customerinfo'])await db.collection(name).updateOne({email:auth.email},{$set:{avatarUrl:url}});return res.json({url});}catch{return res.status(400).json({error:'Photo upload failed. Choose a supported image under 2 MB.'});}
  });
  app.get('/api/customers/rewards',requireClientHeader,async(req,res)=>{
    try{const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);const db=await getMongoDb();if(!db)return res.sendStatus(503);const account=await db.collection('customers').findOne({email:auth.email});if(!account)return res.sendStatus(404);res.set('Cache-Control','no-store');return res.json(await customerRewards(db,account));}catch{return res.status(503).json({error:'Rewards unavailable.'});}
  });
  app.get('/api/customers/vip-badge',requireClientHeader,async(req,res)=>{
    try{const auth=await getCustomerAuth(req);if(auth?.role!=='customer'||!auth.email)return res.sendStatus(401);const db=await getMongoDb();if(!db)return res.sendStatus(503);const account=await db.collection('customers').findOne({email:auth.email});if(!account)return res.sendStatus(404);
      const config=await db.collection('vip_badges').findOne({key:'active'});
      const orders=await db.collection('orders').find(account.customerId?{customerId:account.customerId}:{customerEmail:account.email,authenticatedCustomer:true,customerId:{$exists:false}}).toArray();
      res.set('Cache-Control','no-store');return res.json(resolveVipBadge((config?.versions||[]) as VipBadgeVersion[],orders));
    }catch{return res.sendStatus(503);}
  });
  app.get('/api/admin/vip-badges',requireOwner,async(_req,res)=>{
    try{
      const db=await getMongoDb();if(!db)return res.sendStatus(503);
      const config=await db.collection('vip_badges').findOne({key:'active'},{projection:{versions:{$slice:-1}}});
      const latest=config?.versions?.at(-1) as VipBadgeVersion|undefined;
      return res.json({rules:currentBadges(latest),revision:latest?.publishedAt??null});
    }catch{return res.sendStatus(503);}
  });
  app.post('/api/admin/vip-badges',requireOwner,requireClientHeader,async(req,res)=>{
    try{
      const db=await getMongoDb();if(!db)return res.sendStatus(503);
      const badges=db.collection('vip_badges');
      const config=await badges.findOne({key:'active'},{projection:{versions:{$slice:-1}}});
      const latest=config?.versions?.at(-1) as VipBadgeVersion|undefined;
      const conflict=()=>res.status(409).json({error:'Badges changed. Reload before publishing.'});
      if(req.body?.revision!==(latest?.publishedAt??null))return conflict();
      let rules:VipBadgeRule[];
      try{rules=prepareBadges(req.body?.rules,latest,()=>crypto.randomUUID());}
      catch(e){return res.status(400).json({error:e instanceof Error?e.message:'Invalid badges.'});}
      const version={publishedAt:new Date().toISOString(),rules};
      const filter=config?{_id:config._id,$expr:{$eq:[{$arrayElemAt:['$versions.publishedAt',-1]},latest?.publishedAt??null]}}:{_id:'active' as any,versions:{$exists:false}};
      try{
        const result=await badges.updateOne(filter,{$push:{versions:version},$setOnInsert:{key:'active'}} as any,{upsert:!config});
        if(!result.matchedCount&&!result.upsertedCount)return conflict();
      }catch(e){if((e as any)?.code===11000)return conflict();throw e;}
      return res.json({rules,revision:version.publishedAt});
    }catch{return res.status(503).json({error:'Could not save VIP badges.'});}
  });
  app.get('/api/admin/rewards',requireOwner,async(_req,res)=>{
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const doc=await db.collection('reward_program').findOne({key:'active'},{projection:{versions:{$slice:-1}}});return res.json({versions:doc?.versions||[]});}catch{return res.sendStatus(503);}
  });
  app.post('/api/admin/rewards',requireOwner,requireClientHeader,async(req,res)=>{
    try{
      const db=await getMongoDb();if(!db)return res.sendStatus(503);
      const input=req.body?.tiers;if(!Array.isArray(input)||input.length>12)return res.status(400).json({error:'Configure 0–12 milestones.'});
      const doc=await db.collection('reward_program').findOne({key:'active'}),previous=doc?.versions?.at(-1),old=Array.isArray(previous?.tiers)?previous.tiers:[];
      const tiers=[];const targets=new Set<string>();const used=new Set<string>();
      const validImage=(v:unknown)=>typeof v==='string'&&v.length<=1500&&/^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/image\/upload\/[^?#\s]+$/i.test(v);
      for(const row of input){
        const target=row&&milestoneTarget(row),minimum=Number(row?.minimum),worth=Number(row?.worth??0);
        if(!target||!Number.isFinite(minimum)||minimum<0||minimum>1000000||!Number.isFinite(worth)||worth<0||worth>1000000)return res.status(400).json({error:'Use valid milestone targets and prices.'});
        const key=JSON.stringify([target.mode,target.orders,target.amount,minimum]);
        if(targets.has(key))return res.status(400).json({error:'Choose a different target for each milestone.'});
        targets.add(key);
        if(row.title!==undefined&&(typeof row.title!=='string'||row.title.length>120||/[<>\x00-\x1f]/.test(row.title)))return res.status(400).json({error:'Invalid reward name.'});
        if((row.imageUrl&&!validImage(row.imageUrl))||(row.bannerUrl&&!validImage(row.bannerUrl)))return res.status(400).json({error:'Upload reward images to Cloudinary.'});
        const product=await db.collection('products').findOne({id:String(row.productId||'')});
        if(!product||!Number.isSafeInteger(product.stockLeft)||product.stockLeft<0)return res.status(400).json({error:'Configure product stock in Stock Manager before selecting this gift.'});
        const needsSize=rewardHasSizes(product as any);const variant=needsSize?rewardSizeFor(product as any,row.size):null;
        if((needsSize&&!variant)||(!needsSize&&row.size))return res.status(400).json({error:'Choose an available gift size.'});
        const existing=old.find((t:any)=>t.id===row.id);
        const id=existing?.id||crypto.randomUUID();if(used.has(id))return res.status(400).json({error:'Duplicate milestone.'});used.add(id);
        tiers.push({id,...target,minimum,worth,active:row.active!==false,productId:product.id,title:row.title?.trim()||product.title+(variant?' · '+(variant.name||rewardSizeLabels[variant.size]):''),imageUrl:row.imageUrl||variant?.images?.[0]||product.imageUrl||'',bannerUrl:row.bannerUrl||'',...(variant?{size:variant.size}:{})});
      }
      const version={id:crypto.randomUUID(),schema:2,publishedAt:new Date().toISOString(),tiers};
      const filter=doc?{_id:doc._id,'versions.id':previous?.id,versions:doc.versions}:{_id:'active' as any};
      const result=await db.collection('reward_program').updateOne(filter,{$push:{versions:version},$setOnInsert:{key:'active'}} as any,{upsert:!doc});
      if(!result.matchedCount&&!result.upsertedCount)return res.status(409).json({error:'Programme changed. Reload before publishing.'});
      await db.collection('admin_audit').insertOne({action:'reward_program_publish',targetId:version.id,actor:ADMIN_EMAIL,at:version.publishedAt,tiers:tiers.length});
      return res.json({version});
    }catch{return res.status(503).json({error:'Could not publish reward programme.'});}
  });
  app.post('/api/customers/deletion/otp',requireClientHeader,async(req,res)=>{
    try{const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);if(!AUTH_SECRET)return res.sendStatus(503);
      if(!allowLoginAttempt('delete-otp:'+auth.email,4)||!allowLoginAttempt('delete-ip:'+String(req.ip||''),10))return res.sendStatus(429);
      const db=await getMongoDb();if(!db)return res.sendStatus(503);const account=await db.collection('customers').findOne({email:auth.email,isVerified:true});if(!account)return res.sendStatus(403);
      const action=req.body?.action==='withdraw'?'withdraw':'request',otp=String(crypto.randomInt(100000,1000000)),key=account.id+':'+action;
      const digest=crypto.createHmac('sha256',AUTH_SECRET).update('account-deletion:'+key+':'+otp).digest('hex');
      await db.collection('account_deletion_otp').updateOne({_id:key as any},{$set:{digest,attempts:0,expiresAt:new Date(Date.now()+300000),accountId:account.id}},{upsert:true});
      try{await sendEmailWithAgentMail({to:auth.email,subject:'Jame Bouquets account deletion verification',text:'Your code to '+(action==='withdraw'?'withdraw':'request')+' account deletion is '+otp+'. It expires in 5 minutes. Do not share it.',html:'<p>Your account deletion verification code: <strong>'+otp+'</strong></p><p>Expires in 5 minutes. Do not share it.</p>'});}catch{await db.collection('account_deletion_otp').deleteOne({_id:key as any,digest});throw Error('Email unavailable');}
      return res.json({success:true});
    }catch{return res.status(503).json({error:'Could not send verification code.'});}
  });
  app.post('/api/customers/deletion/confirm',requireClientHeader,async(req,res)=>{
    try{const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);if(!AUTH_SECRET)return res.sendStatus(503);if(!allowLoginAttempt('delete-confirm:'+auth.email,12))return res.sendStatus(429);
      const action=req.body?.action==='withdraw'?'withdraw':'request',otp=String(req.body?.otp||'');
      if(!/^\d{6}$/.test(otp)||req.body?.confirmation!== (action==='request'?'DELETE ACCOUNT':'WITHDRAW REQUEST'))return res.status(400).json({error:'Enter the code and confirm your request.'});
      const db=await getMongoDb();if(!db)return res.sendStatus(503);const account=await db.collection('customers').findOne({email:auth.email,isVerified:true});if(!account)return res.sendStatus(403);
      const key=account.id+':'+action,filter={_id:key as any,expiresAt:{$gt:new Date()},attempts:{$lt:5}};
      const entry=await db.collection('account_deletion_otp').findOneAndUpdate(filter,{$inc:{attempts:1}},{returnDocument:'after'});
      if(!entry)return res.status(400).json({error:'Invalid or expired code.'});
      const digest=crypto.createHmac('sha256',AUTH_SECRET).update('account-deletion:'+key+':'+otp).digest('hex');
      if(digest!==entry.digest)return res.status(400).json({error:'Invalid or expired code.'});
      const consumed=await db.collection('account_deletion_otp').deleteOne({_id:key as any,digest,expiresAt:{$gt:new Date()}});if(!consumed.deletedCount)return res.status(409).json({error:'Code already used.'});
      const user=await setAccountDeletion(auth.email,action);if(!user)return res.sendStatus(503);if(action==='request'){try{await removeMarketingContact(auth.email,true);}catch{/* Reconciliation excludes deletion-pending accounts. */}}return res.json({user});
    }catch{return res.status(503).json({error:'Could not update deletion request. Request a new code.'});}
  });
  app.get('/api/admin/reward-restrictions',requireOwner,async(req,res)=>{
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);
      const q=String(req.query.q||'').trim().slice(0,254),view=String(req.query.view||'summary'),settings=await db.collection('reward_restriction_settings').findOne({key:'active'});
      const page=Math.max(1,Math.min(100000,Math.floor(Number(req.query.page)||1))),limit=50;
      if(view==='summary')return res.json({enabled:settings?.enabled!==false,waitingDays:settings?.waitingDays||30,customers:[],registry:[],history:[],total:0});
      const escaped=q.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&');
      const search=q?{$or:[{customerId:{$regex:escaped,$options:'i'}},{name:{$regex:escaped,$options:'i'}},{email:{$regex:escaped,$options:'i'}},{phone:{$regex:escaped}},{id:q}]}:{};
      const state=String(req.query.filter||'all');
      const status=view==='deletion'?{accountDeletion:{$exists:true}}:state==='restricted'?{$or:[{rewardRestriction:{$exists:true}},{accountDeletion:{$exists:true}}]}:state==='eligible'?{rewardRestriction:{$exists:false},accountDeletion:{$exists:false}}:{};
      const filter={$and:[search,status]};
      const total=await db.collection('customers').countDocuments(filter);
      const customers=await db.collection('customers').find(filter,{projection:{_id:0,id:1,customerId:1,name:1,accountDeletion:1,rewardRestriction:1}}).sort({createdAt:-1}).skip((page-1)*limit).limit(limit).toArray();
      const registry=view==='deletion'?await db.collection('deleted_reward_identities').find(q?{previousCustomerId:{$regex:escaped,$options:'i'}}:{},{projection:{_id:0,emailHash:0,phoneHash:0}}).sort({completedAt:-1}).skip((page-1)*limit).limit(limit).toArray():[];
      const history=view==='deletion'?await db.collection('admin_audit').find({action:{$regex:'^(customer_deletion_|reward_restriction_settings|reward_restriction_finalize)'}},{projection:{_id:0,action:1,targetId:1,at:1}}).sort({at:-1}).limit(50).toArray():[];
      res.set('Cache-Control','no-store');return res.json({customers,registry,history,waitingDays:settings?.waitingDays||30,enabled:settings?.enabled!==false,total,page});
    }catch{return res.sendStatus(503);}
  });
  app.post('/api/admin/reward-restrictions',requireOwner,requireClientHeader,async(req,res)=>{
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const {action,id,reason,waitingDays,enabled}=req.body||{};
      if(action==='settings'){if(!Number.isInteger(waitingDays)||waitingDays<7||waitingDays>90)return res.status(400).json({error:'Waiting period must be 7–90 days.'});await db.collection('reward_restriction_settings').updateOne({key:'active'},{$set:{waitingDays}},{upsert:true});}
      else if(action==='global'){if(typeof enabled!=='boolean')return res.sendStatus(400);await db.collection('reward_restriction_settings').updateOne({key:'active'},{$set:{enabled}},{upsert:true});}
      else if(action==='finalize'){if(!await finalizeAccountDeletion(String(id),ADMIN_EMAIL))return res.status(409).json({error:'Waiting period or outstanding orders/refunds prevent deletion.'});}
      else if(action==='restrict'||action==='restore'){const account=await db.collection('customers').findOne({id:String(id)});if(!account)return res.sendStatus(404);if(action==='restrict'&&(typeof reason!=='string'||!reason.trim()||reason.length>200))return res.status(400).json({error:'A reason is required.'});const patch=action==='restrict'?{$set:{rewardRestriction:{reason:reason.trim(),restrictedAt:new Date().toISOString()}}}:{$unset:{rewardRestriction:''}};for(const name of ['customers','Customerinfo'])await db.collection(name).updateOne({id:account.id},patch as any);}
      else return res.sendStatus(400);
      await db.collection('admin_audit').insertOne({action:'reward_restriction_'+action,targetId:String(id||''),actor:ADMIN_EMAIL,at:new Date().toISOString(),...(action==='global'?{enabled}:action==='settings'?{waitingDays}:action==='restrict'?{reason}: {})});return res.json({success:true});
    }catch{return res.status(503).json({error:'Could not update reward restrictions.'});}
  });
  app.patch('/api/customers/personal-details',requireClientHeader,async(req,res)=>{
    try{const auth=await getCustomerAuth(req);if(auth?.role!=='customer'||!auth.email)return res.sendStatus(401);
      const {firstName,lastName,alternativePhone='',birthDate=''}=req.body||{};
      const validName=(v:unknown)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=60&&!/[<>\x00-\x1f]/.test(v);
      const dateValid=typeof birthDate==='string'&&(!birthDate||(/^\d{4}-\d{2}-\d{2}$/.test(birthDate)&&birthDate>='1900-01-01'&&birthDate<=indiaTodayPlusDays(0)&&Number.isFinite(Date.parse(birthDate))&&new Date(birthDate).toISOString().slice(0,10)===birthDate));
      if(!validName(firstName)||!validName(lastName)||typeof alternativePhone!=='string'||(alternativePhone&&!/^\+?[0-9]{10,15}$/.test(alternativePhone.trim()))||!dateValid)return res.status(400).json({error:'Enter valid names, mobile number and birth date.'});
      const user=await mongoUpdateCustomerProfile(auth.email,{name:firstName.trim()+' '+lastName.trim(),firstName:firstName.trim(),lastName:lastName.trim(),alternativePhone:alternativePhone.trim(),birthDate});
      if(!user)return res.sendStatus(404);return res.json({user});
    }catch{return res.status(503).json({error:'Could not save personal details.'});}
  });
  app.put('/api/customers/address-book',requireClientHeader,async(req,res)=>{
    try{const auth=await getCustomerAuth(req);if(auth?.role!=='customer'||!auth.email)return res.sendStatus(401);const book=normalizeDeliveryAddressBook(req.body?.addresses);if(!book)return res.status(400).json({error:'Enter valid delivery details for each saved address.'});const user=await mongoUpdateCustomerProfile(auth.email,{savedDeliveryAddresses:book});if(!user)return res.sendStatus(404);return res.json({user});}catch{return res.status(503).json({error:'Could not save address book.'});}
  });
  app.patch('/api/customers/profile', requireClientHeader, async (req, res) => {
    try {
      const auth = await getCustomerAuth(req);
      if (auth?.role !== 'customer' || !auth.email) return res.status(401).json({ success: false, error: 'Sign in to edit your profile.' });
      const { name, address, addresses, savedDeliveryAddresses } = req.body || {};
      const book = savedDeliveryAddresses === undefined ? undefined : normalizeDeliveryAddressBook(savedDeliveryAddresses);
      if (book === null) return res.status(400).json({ success: false, error: 'Enter complete, valid delivery details for each saved address (maximum 10).' });
      const validText = (v: unknown, max: number) => typeof v === 'string' && v.length <= max && !/[<>\x00-\x1f]/.test(v);
      if (!validText(name, 120) || name.trim().length < 2 || !validText(address, 500) || !Array.isArray(addresses) || addresses.length > 10 || addresses.some(v => !validText(v, 500) || !v.trim())) return res.status(400).json({ success: false, error: 'Invalid profile details.' });
      const user = await mongoUpdateCustomerProfile(auth.email, { name: name.trim(), address: address.trim(), addresses: [...new Set<string>(addresses.map(v => v.trim()))], ...(book === undefined ? {} : { savedDeliveryAddresses: book }) });
      if (!user) return res.status(404).json({ success: false, error: 'Profile unavailable.' });
      return res.json({ success: true, user });
    } catch { return res.status(500).json({ success: false, error: 'Unable to update profile.' }); }
  });

  app.post('/api/customers/addresses', requireClientHeader, async (req, res) => {
    try {
      const auth = await getCustomerAuth(req);
      if (auth?.role !== 'customer' || !auth.email) return res.status(401).json({ success: false, error: 'Sign in to save your delivery address.' });
      const address = normalizeDeliveryAddress(req.body);
      if (!address) return res.status(400).json({ success: false, error: 'Enter complete, valid delivery details.' });
      const user = await mongoUpdateCustomerProfile(auth.email, {}, address);
      if (!user) return res.status(404).json({ success: false, error: 'Profile unavailable.' });
      return res.json({ success: true, user });
    } catch (error) {
      if (error instanceof Error && error.message === 'ADDRESS_BOOK_FULL') return res.status(409).json({ success: false, error: 'Your address book is full. Remove an address in My Profile.' });
      return res.status(500).json({ success: false, error: 'Unable to save delivery address.' });
    }
  });

  app.get('/api/customers/wishlist', requireClientHeader, async(req,res)=>{
    const auth=await getCustomerAuth(req);
    if(auth?.role!=='customer'||!auth.email)return res.status(401).json({success:false,error:'Sign in to view wishlist.'});
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);
    const row=await db.collection('customers').findOne({email:auth.email},{projection:{wishlist:1}});
    if(!row)return res.sendStatus(404);res.set('Cache-Control','no-store');return res.json({ids:normalizeWishlist(row.wishlist)});}catch{return res.sendStatus(500);}
  });
  app.put('/api/customers/wishlist', requireClientHeader, async(req,res)=>{
    const auth=await getCustomerAuth(req);
    if(auth?.role!=='customer'||!auth.email)return res.sendStatus(401);
    const {id,saved}=req.body||{};
    if(!validWishlistId(id)||typeof saved!=='boolean')return res.sendStatus(400);
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);
    const collection=db.collection('customers');
    if(saved){const result=await collection.updateOne({email:auth.email,$or:[{wishlist:id},{['wishlist.'+(WISHLIST_LIMIT-1)]:{$exists:false}}]},{$addToSet:{wishlist:id}} as any);if(!result.matchedCount)return res.sendStatus(409);}
    else await collection.updateOne({email:auth.email},{$pull:{wishlist:id}} as any);
    const row=await collection.findOne({email:auth.email},{projection:{wishlist:1}});
    if(!row)return res.sendStatus(404);return res.json({ids:normalizeWishlist(row.wishlist)});}catch{return res.sendStatus(500);}
  });
  app.get('/api/customers/orders', requireClientHeader, async (req, res) => {
    try {
      const auth = await getCustomerAuth(req);
      if (!auth || auth.role !== 'customer' || !auth.email) return res.status(401).json({ success: false, error: 'Customer authentication required.' });
      const orders = await mongoGetOrdersForCustomer(auth.email);
      if (orders === null) return res.status(503).json({ success: false, connected: false, orders: [] });
      return res.json({ success: true, connected: true, orders });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: 'Request failed. Please try again.' });
    }
  });



  // Customer support cases are independent from order/refund decisions.
  const grievancePublic=(g:any)=>{const {_id,customerId,notification,customerEmail,...rest}=g;return rest;};
  const grievanceEmail=(to:'support',subject:string,text:string)=>({id:crypto.randomUUID(),to,subject,text,state:'pending' as const});
  const supportAddress='mail@jamebouquets.in';
  async function sendGrievanceNotice(db:any,g:any,n:any){
    if(n.to!=='support')return;
    const col=db.collection('grievances');
    const locked=await col.updateOne({id:g.id,notification:{$elemMatch:{id:n.id,state:{$in:['pending','failed']}}}},{$set:{'notification.$.state':'sending','notification.$.attemptedAt':new Date().toISOString()}});
    if(!locked.modifiedCount)return;
    let state='sent';
    try{const escaped=String(n.text).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]||ch));await sendEmailWithAgentMail({to:n.to==='support'?supportAddress:g.customerEmail,subject:n.subject,text:n.text,html:'<p style="white-space:pre-wrap">'+escaped+'</p>',channel:'support',replyTo:g.customerEmail});}
    catch{state='failed';}
    await col.updateOne({id:g.id,notification:{$elemMatch:{id:n.id,state:'sending'}}},{$set:{'notification.$.state':state}});
  }
  async function grievanceIdentity(db:any,email:string){const account=await db.collection('customers').findOne({email});return account?{customerEmail:email,customerId:String(account.id||account._id)}:null;}
  app.get('/api/customers/grievances',requireClientHeader,async(req,res)=>{
    res.set('Cache-Control','no-store');try{const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);const db=await getMongoDb();if(!db)return res.sendStatus(503);const identity=await grievanceIdentity(db,auth.email);if(!identity)return res.sendStatus(401);const rows=await db.collection('grievances').find(identity).sort({createdAt:-1}).limit(100).toArray();return res.json({grievances:rows.map(grievancePublic)});}catch{return res.status(503).json({error:'Could not load complaints.'});}
  });
  app.post('/api/customers/grievances',requireClientHeader,async(req,res)=>{
    const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);if(!allowLoginAttempt('grievance:'+auth.email,5))return res.sendStatus(429);
    const category=req.body?.category,description=grievanceText(req.body?.description),orderId=typeof req.body?.orderId==='string'?req.body.orderId:'';
    if(!(GRIEVANCE_CATEGORIES as readonly string[]).includes(category)||description.length<10)return res.status(400).json({error:'Select a category and describe the complaint in at least 10 characters.'});
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const identity=await grievanceIdentity(db,auth.email);if(!identity)return res.sendStatus(401);
      const order=orderId?await db.collection('orders').findOne({id:orderId,...await accountOrderFilter(db,auth.email)}):null;if(orderId&&!order)return res.status(404).json({error:'Order not found.'});
      const now=new Date().toISOString(),id='GR-'+now.slice(0,10).replaceAll('-','')+'-'+crypto.randomUUID().slice(0,8).toUpperCase();
      const g={...identity,id,category,...(order?{orderNumber:order.orderNumber}:{}),status:'Complaint Received',createdAt:now,updatedAt:now,...grievanceDeadlines(now),messages:[{id:crypto.randomUUID(),by:'customer',text:description,at:now}],notification:[grievanceEmail('support','New complaint '+id,'Complaint: '+id+'\nCustomer: '+auth.email+'\nCategory: '+category+'\nOrder: '+(order?.orderNumber||'Not applicable')+'\n\n'+description+'\n\nReply to this email to contact the customer, or use Admin > Grievances to record a response and update status.') ]};
      await db.collection('grievances').insertOne(g);await Promise.allSettled(g.notification.map(n=>sendGrievanceNotice(db,g,n)));return res.status(201).json({grievance:grievancePublic(g)});
    }catch{return res.status(503).json({error:'Could not save complaint. Check Help & Support before retrying.'});}
  });
  app.post('/api/customers/grievances/:id/reply',requireClientHeader,async(req,res)=>{
    const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);if(!allowLoginAttempt('grievance-reply:'+auth.email,10))return res.sendStatus(429);const message=grievanceText(req.body?.message);if(!message)return res.status(400).json({error:'Enter a message.'});
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const identity=await grievanceIdentity(db,auth.email);if(!identity)return res.sendStatus(401);const col=db.collection<Grievance>('grievances'),g=await col.findOne({id:req.params.id,...identity});if(!g||['Resolved','Closed'].includes(g.status))return res.status(409).json({error:'This complaint is closed or resolved. Email support with your reference to reopen it.'});
      const now=new Date().toISOString(),n=grievanceEmail('support','Customer reply: '+g.id,message+'\n\nComplaint '+g.id+' | '+auth.email),status=g.status==='Awaiting Customer Response'?'Under Investigation':g.status;
      const updated=await col.findOneAndUpdate({_id:g._id,updatedAt:g.updatedAt},{$set:{status,updatedAt:now},$push:{messages:{id:crypto.randomUUID(),by:'customer',text:message,at:now,status},notification:n}},{returnDocument:'after'});if(!updated)return res.status(409).json({error:'Complaint changed. Refresh and retry.'});await sendGrievanceNotice(db,updated,n).catch(()=>{});return res.json({grievance:grievancePublic(updated)});
    }catch{return res.status(503).json({error:'Could not save response.'});}
  });
  app.get('/api/admin/grievances',requireOwner,requireClientHeader,async(req,res)=>{
    res.set('Cache-Control','no-store');try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const filter=req.query.status==='all'?{}:{status:{$nin:['Resolved','Closed']}};const rows=await db.collection('grievances').find(filter,{projection:{'notification.text':0,'notification.subject':0,customerId:0}}).sort({createdAt:-1}).limit(200).toArray();return res.json({grievances:rows});}catch{return res.status(503).json({error:'Could not load grievances.'});}
  });
  app.patch('/api/admin/grievances/:id',requireOwner,requireClientHeader,async(req,res)=>{
    const message=grievanceText(req.body?.message),status=req.body?.status;
    if(!message)return res.status(400).json({error:'Enter a customer-visible response or status explanation.'});
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const col=db.collection<Grievance>('grievances'),g=await col.findOne({id:req.params.id});if(!g)return res.sendStatus(404);
      if(status!==g.status&&!(GRIEVANCE_NEXT[g.status as GrievanceStatus]||[]).includes(status))return res.status(409).json({error:'Invalid status transition.'});const now=new Date().toISOString();
      const fields:any={status,updatedAt:now};if(status==='Acknowledged'&&!g.acknowledgedAt)fields.acknowledgedAt=now;if(status==='Resolved')fields.resolvedAt=now;if(status==='Under Investigation'&&['Resolved','Closed'].includes(g.status))fields.resolvedAt=null;
      const updated=await col.findOneAndUpdate({_id:g._id,updatedAt:g.updatedAt},{$set:fields,$push:{messages:{id:crypto.randomUUID(),by:'support',text:message,at:now,status}}},{returnDocument:'after'});if(!updated)return res.status(409).json({error:'Complaint changed. Refresh and retry.'});return res.json({success:true});
    }catch{return res.status(503).json({error:'Could not save response.'});}
  });
  app.post('/api/admin/grievances/:id/retry-email',requireOwner,requireClientHeader,async(req,res)=>{
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const g=await db.collection('grievances').findOne({id:req.params.id});if(!g)return res.sendStatus(404);const n=g.notification?.find((n:any)=>n.to==='support'&&n.id===req.body?.notificationId&&['pending','failed'].includes(n.state));if(!n)return res.status(409).json({error:'Email is not eligible for retry.'});await sendGrievanceNotice(db,g,n);return res.json({success:true});}catch{return res.status(503).json({error:'Email retry failed.'});}
  });

  // Promote only an explicitly scheduled immutable snapshot. Compare revision to avoid
  // overwriting a concurrent save/publish. Public reads also promote due schedules.
  const promoteScheduledSite = async (db:any) => {
    const collection=db.collection('site_content');
    for(let i=0;i<3;i++){
      const doc=await collection.findOne({key:'homepage'});
      const scheduled=doc?.scheduled;
      if(!scheduled?.at||scheduled.at>new Date().toISOString())return doc;
      const revision=Number(doc.revision||0);
      const content=sanitizeSiteContent(scheduled.content);
      const entry={revision:Number(doc.publishedRevision||0),publishedAt:doc.publishedAt||null,content:sanitizeSiteContent(doc.published||DEFAULT_SITE_CONTENT)};
      const result=await collection.updateOne({key:'homepage',revision,'scheduled.at':scheduled.at},{$set:{published:content,publishedAt:new Date().toISOString(),publishedRevision:revision+1},$unset:{scheduled:''},$inc:{revision:1},$push:{history:{$each:[entry],$slice:-8}}});
      if(result.matchedCount)return collection.findOne({key:'homepage'});
    }
    return collection.findOne({key:'homepage'});
  };
  // Public home content is always the last published version, never an owner's draft.
  app.get('/api/site-content', async (req, res) => {
    try {
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Homepage settings are temporarily unavailable.' });
      res.set('Cache-Control', 'no-store');
      if(typeof req.query.known==='string'){
        const head=await database.collection('site_content').findOne({key:'homepage'},{projection:{publishedRevision:1,'scheduled.at':1}});
        if(String(head?.publishedRevision??0)===req.query.known && (!head?.scheduled?.at||head.scheduled.at>new Date().toISOString()))
          return res.json({success:true,unchanged:true});
      }
      const doc = await promoteScheduledSite(database);
      return res.json({ success: true, revision:String(doc?.publishedRevision??0), content: sanitizeSiteContent(doc?.published || DEFAULT_SITE_CONTENT) });
    } catch (error) {
      console.error('Site content fetch error:', error);
      return res.status(500).json({ success: false, error: 'Unable to load homepage settings.' });
    }
  });

  const ensureHomeContent = async (database: any) => {
    await database.collection('site_content').updateOne(
      { key: 'homepage' },
      { $setOnInsert: {
        key: 'homepage', draft: DEFAULT_SITE_CONTENT, published: DEFAULT_SITE_CONTENT,
        revision: 0, publishedRevision: 0, history: [], publishedAt: null,
      } }, { upsert: true }
    );
    return promoteScheduledSite(database);
  };

  // All authoring endpoints are strictly owner-authenticated and CSRF-header protected.
  app.get('/api/admin/site-content', requireOwner, async (_req, res) => {
    try {
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Database is unavailable.' });
      const doc = await ensureHomeContent(database);
      res.set('Cache-Control', 'no-store');
      return res.json({
        success: true,
        draft: sanitizeSiteContent(doc?.draft || DEFAULT_SITE_CONTENT),
        published: sanitizeSiteContent(doc?.published || DEFAULT_SITE_CONTENT),
        revision: Number(doc?.revision || 0),
        publishedRevision: Number(doc?.publishedRevision || 0),
        publishedAt: doc?.publishedAt || null,
        scheduledPublishAt: doc?.scheduled?.at || null,
        history: Array.isArray(doc?.history) ? doc.history.slice(-8).reverse().map((entry: any) => ({
          revision: entry.revision, publishedAt: entry.publishedAt,
          content: sanitizeSiteContent(entry.content),
        })) : [],
      });
    } catch (error) {
      console.error('Owner site content fetch error:', error);
      return res.status(500).json({ success: false, error: 'Unable to open homepage editor.' });
    }
  });

  app.put('/api/admin/site-content/draft', requireOwner, requireClientHeader, async (req, res) => {
    try {
      const revision = Number(req.body?.revision);
      if (!Number.isInteger(revision) || revision < 0 || !req.body?.content) {
        return res.status(400).json({ success: false, error: 'Invalid editor draft.' });
      }
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Database is unavailable.' });
      await ensureHomeContent(database);
      const content = sanitizeSiteContent(req.body.content);
      const result = await database.collection('site_content').updateOne(
        { key: 'homepage', revision },
        { $set: { draft: content, draftSavedAt: new Date().toISOString() }, $inc: { revision: 1 } }
      );
      if (!result.matchedCount) return res.status(409).json({ success: false, error: 'A newer editor draft exists. Reload before saving to avoid overwriting changes.' });
      return res.json({ success: true, draft: content, revision: revision + 1 });
    } catch (error) {
      console.error('Site draft error:', error);
      return res.status(500).json({ success: false, error: 'Could not save the homepage draft.' });
    }
  });

  app.post(['/api/admin/site-content/publish','/api/admin/site-content/schedule'], requireOwner, requireClientHeader, async (req, res) => {
    try {
      const revision = Number(req.body?.revision);
      if (!Number.isInteger(revision) || revision < 0) return res.status(400).json({ success: false, error: 'Invalid revision.' });
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Database is unavailable.' });
      const doc = await ensureHomeContent(database);
      if (Number(doc?.revision || 0) !== revision) {
        return res.status(409).json({ success: false, error: 'This version is outdated. Reload the latest draft before publishing.' });
      }
      const content = sanitizeSiteContent(doc?.draft || DEFAULT_SITE_CONTENT);
      if(req.path.endsWith('/schedule')){
        const time=Date.parse(String(req.body.publishAt));if(!Number.isFinite(time)||time<=Date.now()+10000||time>Date.now()+366*86400000)return res.status(400).json({success:false,error:'Choose a publish time within the next year, at least 10 seconds from now.'});
        const at=new Date(time).toISOString();
        const result=await database.collection('site_content').updateOne({key:'homepage',revision},{$set:{scheduled:{at,content}},$inc:{revision:1}});
        if(!result.matchedCount)return res.status(409).json({success:false,error:'The draft changed. Reload and retry.'});
        return res.json({success:true,revision:revision+1,scheduledPublishAt:at});
      }
      const publishedAt = new Date().toISOString();
      const entry = { revision: Number(doc?.publishedRevision || 0), publishedAt: doc?.publishedAt || null,
        content: sanitizeSiteContent(doc?.published || DEFAULT_SITE_CONTENT) };
      const result = await database.collection('site_content').updateOne(
        { key: 'homepage', revision },
        {
          $set: { published: content, publishedAt, publishedRevision: revision + 1 },
          $unset: { scheduled: '' },
          $inc: { revision: 1 },
          $push: { history: { $each: [entry], $slice: -8 } },
        } as any
      );
      if (!result.matchedCount) return res.status(409).json({ success: false, error: 'The draft changed before it could be published. Reload and try again.' });
      return res.json({ success: true, published: content, revision: revision + 1, publishedAt });
    } catch (error) {
      console.error('Site publish error:', error);
      return res.status(500).json({ success: false, error: 'Could not publish the homepage.' });
    }
  });

  app.post('/api/admin/site-content/cancel-schedule',requireOwner,requireClientHeader,async(req,res)=>{
    try{const database=await getMongoDb();if(!database)return res.status(503).json({success:false,error:'Database unavailable'});
      const revision=Number(req.body?.revision);if(!Number.isInteger(revision)||revision<0)return res.status(400).json({success:false,error:'Invalid revision'});
      const result=await database.collection('site_content').updateOne({key:'homepage',revision},{$unset:{scheduled:''},$inc:{revision:1}});
      return result.matchedCount?res.json({success:true,revision:revision+1}):res.status(409).json({success:false,error:'Reload the latest draft'});
    }catch{return res.status(500).json({success:false,error:'Unable to cancel schedule'});}
  });
  app.get('/pages-sitemap.xml',async(_req,res)=>{
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const doc=await promoteScheduledSite(db);
      const pages=sanitizeSiteContent(doc?.published||DEFAULT_SITE_CONTENT).studioPro?.pages||[];
      const urls=pages.filter(p=>p.enabled&&p.index).map(p=>'<url><loc>https://jamebouquets.in/pages/'+p.slug+'</loc></url>');
      return res.set('Cache-Control','no-store').type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.join('')+'</urlset>');
    }catch{return res.sendStatus(503);}
  });
  // Public catalogue read; writes require owner auth.
  // Delhivery read-only serviceability. No shipment is created or charged.
  const localShipping = (pin: string) => {
    const nearby = new Set((process.env.LOCAL_DELIVERY_PINCODES || '742407,742102,742103').split(',').map(p => p.trim()).filter(p => /^\d{6}$/.test(p)));
    const free = pin === '742101';
    if (!free && !nearby.has(pin)) return null;
    const minDays = free ? 1 : 2;
    const maxDays = free ? 2 : 3;
    return { shippingCharge: free ? 0 : 10, estimatedDeliveryDate: indiaTodayPlusDays(maxDays), earliestDeliveryDate: indiaTodayPlusDays(minDays), transitDays: maxDays, preparationDays: 0, deliveryMinDays: minDays, deliveryMaxDays: maxDays, estimateStatus: 'estimated', approximate: false, localDelivery: true };
  };
  // PIN lookup is informational only. Never infer serviceability from postal records.
  const pinLocationCache=new Map<string,{expires:number;location:string}>();
  app.get('/api/shipping/location',async(req,res)=>{
    const pin=String(req.query.pincode||'').trim();
    if(!/^[1-9][0-9]{5}$/.test(pin))return res.status(400).json({success:false,error:'Enter a valid Indian PIN code.'});
    if(pin==='742101')return res.json({success:true,pincode:pin,location:'Berhampore, West Bengal'});
    const cached=pinLocationCache.get(pin);
    if(cached&&cached.expires>Date.now())return res.json({success:true,pincode:pin,location:cached.location});
    if(!allowLoginAttempt('pin-location:'+String(req.ip||'unknown'),40))return res.status(429).json({success:false,error:'Too many PIN lookups.'});
    try{
      const response=await fetch('https://api.postalpincode.in/pincode/'+pin,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(4000)});
      if(!response.ok)throw Error('postal lookup unavailable');
      const data=await response.json(),row=Array.isArray(data)?data[0]:data;
      const offices=row?.Status==='Success'&&Array.isArray(row.PostOffice)?row.PostOffice.filter((o:any)=>String(o.Pincode||'')===pin):[];
      const locations=[...new Set<string>(offices.map((o:any)=>[String(o.District||'').trim(),String(o.State||'').trim()].filter(Boolean).join(', ')).filter(Boolean))];
      // A PIN can serve several post offices; show the common district/state, not an arbitrary locality.
      if(locations.length!==1)return res.json({success:true,pincode:pin,location:null});
      const location=locations[0].slice(0,160);
      if(pinLocationCache.size>=1000)pinLocationCache.clear();
      pinLocationCache.set(pin,{expires:Date.now()+86400000,location});
      return res.json({success:true,pincode:pin,location});
    }catch{return res.json({success:true,pincode:pin,location:null});}
  });
  // Opt-in cutover; existing Delhivery configuration remains available.
  const useShadowfax=()=>process.env.SHIPPING_PROVIDER==='shadowfax';
  const activeCourierModes=(settings:any):CourierMode[]=>useShadowfax()?enabledCourierModes(settings).filter(mode=>mode==='standard'):enabledCourierModes(settings);
  const shadowfaxEnv=()=>process.env.SHADOWFAX_ENV==='staging'?'staging':'production';
  const shadowfaxOrigin=()=>{const pin=process.env.SHADOWFAX_PICKUP_PIN?.trim()||process.env.SHADOWFAX_PICKUP_PINCODE?.trim()||'742101';if(!/^[1-9][0-9]{5}$/.test(pin))throw Error('INVALID_PICKUP_PIN');return pin;};
  const shadowfaxRequest=async(path:string,body?:any)=>{
    const token=process.env.SHADOWFAX_API_TOKEN?.trim();if(!token)throw Error('SHADOWFAX_NOT_CONFIGURED');
    const host=shadowfaxEnv()==='staging'?'https://dale.staging.shadowfax.in/api':'https://dale.shadowfax.in/api';
    const response=await fetch(host+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Token '+token,Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('SHADOWFAX_HTTP_'+response.status);return await response.json();
  };
  const {serviceable:shadowfaxServiceable,charge:shadowfaxCharge} = shadowfaxEstimates(shadowfaxRequest,shadowfaxEnv,shadowfaxOrigin);
  app.get('/api/shipping/serviceability', async (req, res) => {
    const pincode = String(req.query.pincode || '').trim();
    if (!/^\d{6}$/.test(pincode)) return res.status(400).json({ success: false, error: 'Enter a valid six-digit Indian PIN code.' });
    const local = localShipping(pincode);
    if (local) return res.json({ success: true, pincode, serviceable: true, prepaid: true, cod: true, ...local });
    if(useShadowfax()){
      if(!allowLoginAttempt('shipping-serviceability:'+String(req.ip||'unknown'),40))return res.status(429).json({success:false,error:'Too many shipping requests.'});
      try{const serviceable=await shadowfaxServiceable(pincode);return res.json({success:true,pincode,serviceable,prepaid:serviceable,cod:serviceable,city:null,state:null,preparationDays:preparationDaysFor(await mongoGetSettings()),estimatedDeliveryDate:null,shippingCharge:null,estimateStatus:'pending_courier_quote'});}
      catch{return res.status(502).json({success:false,error:'Shadowfax availability could not be verified.'});}
    }
    const token = process.env.DELHIVERY_API_TOKEN?.trim();
    if (!token) return res.status(503).json({ success: false, error: 'Courier service is not configured.' });
    const environment = process.env.DELHIVERY_ENV === 'staging' ? 'staging' : 'production';
    const host = environment === 'staging' ? 'https://staging-express.delhivery.com' : 'https://track.delhivery.com';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      let response: Response;
      try {
        response = await fetch(`${host}/c/api/pin-codes/json/?filter_codes=${pincode}`, {
          headers: { Authorization: `Token ${token}`, Accept: 'application/json' },
          signal: controller.signal,
        });
      } finally { clearTimeout(timeout); }
      if (!response.ok) {
        console.warn('Delhivery serviceability HTTP status:', response.status);
        return res.status(502).json({ success: false, error: response.status === 401 || response.status === 403 ? 'Delhivery API authentication failed.' : 'Courier availability could not be verified.' });
      }
      const data: any = await response.json();
      const records = Array.isArray(data?.delivery_codes) ? data.delivery_codes : [];
      const match = records.map((entry: any) => entry?.postal_code).find((entry: any) => String(entry?.pin) === pincode);
      const serviceable = Boolean(match && !String(match.remarks || '').trim() && (match.pre_paid === 'Y' || match.cash === 'Y'));
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.json({ success: true, pincode, serviceable, prepaid: match?.pre_paid === 'Y', cod: match?.cod === 'Y', city: match?.city || null, state: match?.state_code || null, preparationDays: preparationDaysFor(await mongoGetSettings()), estimatedDeliveryDate: null, shippingCharge: null, estimateStatus: 'pending_courier_quote' });
    } catch (error) {
      console.warn('Delhivery serviceability request failed:', error instanceof Error ? error.message : 'unknown');
      return res.status(502).json({ success: false, error: 'Courier availability is temporarily unavailable.' });
    }
  });

  // Read-only freight estimate; prices are approximate until carrier billing.
  const shippingQuoteCache = new Map<string, { expires: number; value: any }>();
  const getShippingQuote = async (pin: string, grams: number, fresh = false, mode: CourierMode = 'standard', prepDays?: number, freeStandard = false) => {
    if (!/^\d{6}$/.test(pin) || !Number.isInteger(grams) || grams < 1 || grams > 100000)
      throw new Error('INVALID_SHIPPING_INPUT');
    const local = localShipping(pin);
    if (local) return { pincode: pin, originPincode: '742101', chargeableWeightGrams: grams, currency: 'INR', ...local, deliveryMode:'local' as DeliveryMode };
    const preparationDays=prepDays??preparationDaysFor(await mongoGetSettings());
    if(useShadowfax()){
      if(mode!=='standard')throw Error('SHADOWFAX_MODE_UNAVAILABLE');
      const shippingCharge = await shadowfaxCharge(pin,grams,fresh,freeStandard);
      // Shadowfax's rate API does not provide transit time. This is a configurable store planning estimate, not a carrier promise.
      const configuredTransit=Number(process.env.SHADOWFAX_ESTIMATED_TRANSIT_DAYS??'7');
      const transitDays=Number.isInteger(configuredTransit)&&configuredTransit>=1&&configuredTransit<=60?configuredTransit:null;
      return {provider:'shadowfax',pincode:pin,originPincode:shadowfaxOrigin(),chargeableWeightGrams:grams,shippingCharge,currency:'INR',estimatedDeliveryDate:transitDays===null?null:indiaTodayPlusDays(preparationDays+transitDays),transitDays,preparationDays,deliveryMode:'standard' as DeliveryMode,estimatedDispatchDate:indiaTodayPlusDays(preparationDays),estimateStatus:transitDays===null?'rate_available_tat_pending':'store_estimate',approximate:true};
    }
    const key = `delhivery:${pin}:${grams}:${mode}:${preparationDays}:${indiaTodayPlusDays(0)}`;
    const cached = shippingQuoteCache.get(key);
    if (!fresh && cached && cached.expires > Date.now()) return cached.value;
    const token = process.env.DELHIVERY_API_TOKEN?.trim();
    if (!token) throw new Error('COURIER_NOT_CONFIGURED');
    const courierHost = process.env.DELHIVERY_ENV === 'staging' ? 'https://staging-express.delhivery.com' : 'https://track.delhivery.com';
    const serviceabilityController = new AbortController();
    const serviceabilityTimer = setTimeout(() => serviceabilityController.abort(), 8000);
    try {
      const availability = await fetch(`${courierHost}/c/api/pin-codes/json/?filter_codes=${pin}`, {
        headers: { Authorization: `Token ${token}`, Accept: 'application/json' }, signal: serviceabilityController.signal,
      });
      if (!availability.ok) throw new Error('COURIER_SERVICEABILITY_UNAVAILABLE');
      const payload: any = await availability.json();
      const entries = Array.isArray(payload?.delivery_codes) ? payload.delivery_codes : [];
      const postal = entries.map((entry: any) => entry?.postal_code).find((entry: any) => String(entry?.pin) === pin);
      if (!postal || postal.pre_paid !== 'Y') throw new Error('COURIER_PIN_UNSERVICEABLE');
    } finally { clearTimeout(serviceabilityTimer); }
    const params = new URLSearchParams({ md: carrierModeCode(mode), ss: 'Delivered', d_pin: pin, o_pin: '742101', cgm: String(grams), pt: 'Pre-paid' });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(`${courierHost}/api/kinko/v1/invoice/charges/.json?${params}`, {
        headers: { Authorization: `Token ${token}`, Accept: 'application/json' }, signal: controller.signal,
      });
      if (!response.ok) throw new Error('COURIER_RATE_UNAVAILABLE');
      const raw: any = await response.json();
      const candidates = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [raw];
      const amount = candidates.map((x: any) => Number(x?.total_amount)).find((x: number) => Number.isFinite(x) && x > 0);
      if (amount === undefined) throw new Error('COURIER_RATE_UNAVAILABLE');
      // TAT is requested for the expected dispatch date, after the configured preparation days.
      // Never manufacture a delivery promise when Delhivery omits or rejects the TAT.
      const dispatchDate = new Date(indiaTodayPlusDays(preparationDays)+'T00:00:00Z');
      const dateISO = (date: Date) => date.toISOString().slice(0, 10);
      let estimatedDeliveryDate: string | null = null;
      let transitDays: number | null = null;
      try {
        const tatParams = new URLSearchParams({
          origin_pin: '742101', destination_pin: pin, mot: carrierModeCode(mode), pdt: 'B2C',
          expected_pickup_date: dateISO(dispatchDate) + ' 10:00',
        });
        const tatController = new AbortController();
        const tatTimeout = setTimeout(() => tatController.abort(), 7000);
        try {
          const tatResponse = await fetch(`${courierHost}/api/dc/expected_tat?${tatParams}`, {
            headers: { Authorization: `Token ${token}`, Accept: 'application/json' },
            signal: tatController.signal,
          });
          if (tatResponse.ok) {
            const tat: any = await tatResponse.json();
            const days = Number(tat?.data?.tat);
            if (tat?.success === true && Number.isInteger(days) && days >= 0 && days <= 30) {
              transitDays = days;
              estimatedDeliveryDate = dateISO(new Date(dispatchDate.getTime() + days * 86400000));
            }
          }
        } finally { clearTimeout(tatTimeout); }
      } catch (error) {
        console.warn('Delhivery TAT unavailable:', error instanceof Error ? error.message : 'unknown');
      }
      const result = { provider:'delhivery', pincode: pin, originPincode: '742101', chargeableWeightGrams: grams, shippingCharge: Math.ceil(amount), currency: 'INR', estimatedDeliveryDate, transitDays, preparationDays, deliveryMode:mode as DeliveryMode, estimatedDispatchDate:dateISO(dispatchDate), estimateStatus: estimatedDeliveryDate ? 'estimated' : 'rate_available_tat_pending', approximate: true };
      if (shippingQuoteCache.size > 500) shippingQuoteCache.clear();
      shippingQuoteCache.set(key, { expires: Date.now() + 300000, value: result });
      return result;
    } finally { clearTimeout(timer); }
  };
  app.get('/api/shipping/quote', async (req, res) => {
    const pin = String(req.query.pincode || '').trim();
    const grams = Number(req.query.weightGrams);
    if (!/^\d{6}$/.test(pin) || !Number.isInteger(grams) || grams < 1 || grams > 100000)
      return res.status(400).json({ success: false, error: 'Provide a six-digit PIN and packed weight in grams (1-100000).' });
    if (!allowLoginAttempt(`shipping:${String(req.ip || 'unknown')}`, 40))
      return res.status(429).json({ success: false, error: 'Too many shipping requests.' });
    try { const settings=await mongoGetSettings(); const mode=activeCourierModes(settings)[0]; if(!mode&&!localShipping(pin))throw Error('No courier service enabled'); return res.json({ success: true, ...(await getShippingQuote(pin, grams,false,mode||'standard',preparationDaysFor(settings))) }); }
    catch { return res.status(502).json({ success: false, error: 'Courier shipping estimate is currently unavailable.' }); }
  });

  // Public catalogue URLs only; stock changes do not remove an otherwise valid product page.
  app.get('/product-sitemap.xml', async (_req, res) => {
    try {
      const database = await getMongoDb();
      if (!database) return res.status(503).send('Catalogue temporarily unavailable.');
      const records = await database.collection('products').find({}, { projection: { _id: 0, id: 1, updatedAt: 1, imageUrl: 1 } }).toArray();
      const urls = [...new Map(records.filter(record=>typeof record.id==='string'&&record.id.length>0).map(record=>[record.id,productSitemapEntry(record)])).values()];
      res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
      return res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + urls.join('\n') + '\n</urlset>');
    } catch {
      return res.status(503).send('Catalogue temporarily unavailable.');
    }
  });

  app.get('/api/bouquets', async (req, res) => {
    try {
      res.set('Cache-Control','private, no-store');
      if(req.query.known){
        const database=await getMongoDb();
        if(database&&await unchanged(database.collection('products'),req.query.known,catalogueFields))
          return res.json({success:true,connected:true,unchanged:true});
      }
      const bouquets = await mongoGetBouquets();
      if (bouquets === null) return res.status(503).json({ success: false, connected: false, bouquets: [] });
      return res.json({ success: true, connected: true, revision:pollRevision(bouquets,catalogueFields), bouquets });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });


  // Use only authoritative product records for checkout quotes; never trust client weights or prices.
  app.post('/api/shipping/cart-quote', requireClientHeader, async (req,res) => {
    const pin=String(req.body?.pincode||'').trim(), raw=req.body?.items;
    if(!/^\d{6}$/.test(pin)||!Array.isArray(raw)||!raw.length||raw.length>50)return res.status(400).json({success:false,error:'Invalid cart or PIN.'});
    if(!allowLoginAttempt('cart-quote:'+String(req.ip||'unknown'),40))return res.status(429).json({success:false,error:'Too many shipping requests.'});
    try{
      const db=await getMongoDb(); if(!db)return res.status(503).json({success:false,error:'Database unavailable.'});
      const items:any[]=[];let subtotal=0;
      for(const item of raw){
        const q=Number(item.quantity);if(!Number.isInteger(q)||q<1||q>20||typeof item.productId!=='string')return res.status(400).json({success:false,error:'Invalid cart item.'});
        const p=await db.collection('products').findOne({id:item.productId});
        if(!p||p.inStock===false)return res.status(409).json({success:false,error:'Product unavailable. Refresh your bag.'});
        const sized=hasProductSizes({category:p.category,sizeOptions:p.sizeOptions}),v=sized?productSizeFor(p as any,item.selectedSize||'M'):null;
        if(sized&&!v)return res.status(409).json({success:false,error:'Selected size unavailable.'});
        subtotal+=Number(v?.price??p.price)*q;items.push({bouquet:v?.parcel ?? p,quantity:q});
      }
      const parcel=estimateParcel(items);
      if(!parcel&&!localShipping(pin))return res.status(409).json({success:false,error:'Packed dimensions are not configured or the combined box is too large. Contact the shop.'});
      const settings=await mongoGetSettings();if(!settings)throw Error('settings');
      const threshold=Number(settings.freeDeliveryThreshold||0),prep=preparationDaysFor(settings);
      const modes:CourierMode[]=localShipping(pin)?['standard']:activeCourierModes(settings);
      const settled=await Promise.allSettled(modes.map(mode=>getShippingQuote(pin,parcel?chargeableGrams(parcel):1,false,mode,prep,qualifiesForFreeDelivery(subtotal,threshold,mode))));
      const options=settled.flatMap(result=>{
        if(result.status!=='fulfilled')return [];
        const quote=result.value,mode=quote.deliveryMode as DeliveryMode;
        return [{...quote,codAvailable:quote.localDelivery===true||useShadowfax(),customerDeliveryFee:customerShippingFee(quote.shippingCharge ?? 0,subtotal,threshold,mode),freeDeliveryEligible:qualifiesForFreeDelivery(subtotal,threshold,mode)}];
      });
      if(!options.length && settled.some(result=>result.status==='rejected' && result.reason?.message==='COURIER_PIN_UNSERVICEABLE'))
        return res.status(422).json({success:false,error:'Delivery is unavailable for this PIN. Try another PIN code.'});
      if(!options.length)return res.status(503).json({success:false,error:'No enabled delivery method returned a courier quote for this address.'});
      return res.json({success:true,...options[0],options,parcel,subtotal});
    }catch{return res.status(503).json({success:false,error:'Courier quote unavailable. Please try again.'});}
  });

  app.post('/api/bouquets', requireOwner, requireClientHeader, async (req, res) => {
    try {
      const bouquet = req.body as Record<string, any>;
      if (!bouquet || !bouquet.id || !bouquet.title || typeof bouquet.price !== 'number' || bouquet.price < 0) return res.status(400).json({ success: false, error: 'Valid bouquet data is required.' });
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, connected: false, error: 'Database is unavailable.' });
      if (!Number.isSafeInteger(bouquet.stockLeft) || bouquet.stockLeft < 0) {
        return res.status(400).json({ success: false, error: 'Enter a valid stock quantity.' });
      }
      // Shipping fees are calculated server-side from the destination and parcel.
      delete bouquet.deliveryCost;
      if (hasProductSizes(bouquet)) {
        if (!Array.isArray(bouquet.sizeOptions) || bouquet.sizeOptions.length < 1
            || bouquet.sizeOptions.length > 4
            || bouquet.sizeOptions.some((option: unknown) => !isValidProductSizeOption(option))
            || new Set(bouquet.sizeOptions.map((option: any) => option.size)).size !== bouquet.sizeOptions.length) {
          return res.status(400).json({ success: false, error: 'Configure one to four valid sizes and their flower counts and prices.' });
        }
        if (!bouquet.sizeOptions.some((option: any) => option.available)) {
          return res.status(400).json({ success: false, error: 'Enable at least one size.' });
        }
        const first = bouquet.sizeOptions.find((option: any) => option.size === 'M' && option.available) || bouquet.sizeOptions.find((option: any) => option.available);
        Object.assign(bouquet, first.parcel);
        bouquet.price = first.price;
        bouquet.flowerCount = first.flowerCount;
        if (first.name) bouquet.originalPrice = first.originalPrice ?? null;
        if (first.images?.length) bouquet.imageUrl = first.images[0];
      } else bouquet.sizeOptions = [];
      if (bouquet.sizeOptions.some((option: any) => option.available && !validParcel(option.parcel ?? bouquet)) || !validParcel({ ...bouquet })) {
        return res.status(400).json({ success: false, error: 'Enter valid packed parcel measurements for each available size.' });
      }
      const previous = await database.collection('products').findOne({ id: bouquet.id });
      Object.assign(bouquet, sanitizeProductSeo({ seoTitle: bouquet.seoTitle ?? previous?.seoTitle, seoDescription: bouquet.seoDescription ?? previous?.seoDescription, imageAlt: bouquet.imageAlt ?? previous?.imageAlt }));
      const saved = await mongoSaveBouquet(bouquet);
      if (!saved) return res.status(503).json({ success: false, connected: false, error: 'Database is unavailable.' });
      const cleanup = previous && previous.imageUrl !== saved.imageUrl
        ? await cleanupUnreferencedCloudinaryImage(previous.imageUrl, 'jerrys_garden_bouquets')
        : { status: 'skipped' as const };
      void notifyIndexNow(['/products/' + encodeURIComponent(String(bouquet.id)), '/all-products']);
      return res.json({ success: true, connected: true, bouquet: saved, cleanupWarning: cleanup.warning });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  // Both manual stock adjustments are owner-only and atomically guarded.
  app.post('/api/admin/stock/:id/:direction', requireOwner, requireClientHeader, async (req, res) => {
    const direction = req.params.direction;
    if (direction !== 'add' && direction !== 'reduce') return res.status(404).json({ success: false, error: 'Unknown stock action.' });
    const amount = req.body?.amount;
    if (!isStockAdjustmentAmount(amount)) return res.status(400).json({ success: false, error: 'Enter a whole-number quantity between 1 and 100000.' });
    try {
      if (!(await getMongoDb())) return res.status(503).json({ success: false, error: 'Database unavailable.' });
      const product = await mongoAdjustProductStock(req.params.id, amount, direction);
      if (!product) return res.status(409).json({ success: false, error: 'Stock cannot be adjusted by that quantity. Refresh the stock list and try again.' });
      return res.json({ success: true, bouquet: product });
    } catch (error) {
      console.error('Stock adjustment failed:', error);
      return res.status(500).json({ success: false, error: 'Could not update inventory.' });
    }
  });

  app.delete('/api/bouquets/:id', requireOwner, requireClientHeader, async (req, res) => {
    try {
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, connected: false, error: 'Database is unavailable.' });
      const previous = await database.collection('products').findOne({ id: req.params.id });
      const deleted = await mongoDeleteBouquet(req.params.id);
      if (deleted === null) return res.status(503).json({ success: false, connected: false, error: 'Database is unavailable.' });
      const cleanup = deleted && previous
        ? await cleanupUnreferencedCloudinaryImage(previous.imageUrl, 'jerrys_garden_bouquets')
        : { status: 'skipped' as const };
      if (deleted) void notifyIndexNow(['/products/' + encodeURIComponent(req.params.id), '/all-products']);
      return res.json({ success: true, connected: true, deleted, cleanupWarning: cleanup.warning });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  // Genuine, product-specific reviews: only verified account holders who have
  // received this exact product (a Delivered order) may post one review.
  // Clients cannot supply the customer identity, verified flag or product details.
  // Previously published reviews without a status remain visible; new ones await review.
  const publicReviewFilter = {
    verifiedPurchase: true,
    $or: [{ status: 'approved' }, { status: { $exists: false } }],
  };

  app.get('/api/reviews/summary', async (_req, res) => {
    try {
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Reviews are temporarily unavailable.' });
      const rows = await database.collection('reviews').aggregate([
        { $match: publicReviewFilter },
        { $group: { _id: '$productId', count: { $sum: 1 }, average: { $avg: '$rating' } } },
      ]).toArray();
      const summary = Object.fromEntries(rows.map(row => [
        String(row._id), { count: Number(row.count), average: Math.round(Number(row.average) * 10) / 10 },
      ]));
      return res.json({ success: true, summary });
    } catch (err) {
      console.error('Review summary error:', err);
      return res.status(500).json({ success: false, error: 'Could not load reviews.' });
    }
  });

  app.get('/api/reviews/highlights', async (_req, res) => {
    try {
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Reviews are temporarily unavailable.' });
      const latest = await database.collection('reviews')
        .find(publicReviewFilter).sort({ createdAt: -1 }).limit(12).toArray();
      const ids = [...new Set(latest.map(review => String(review.productId)))];
      const products = await database.collection('products').find({ id: { $in: ids } }, { projection: { id: 1, title: 1 } }).toArray();
      const titles = new Map(products.map(product => [String(product.id), String(product.title)]));
      const reviews = latest.filter(review => titles.has(String(review.productId))).slice(0, 3)
        .map(review => ({
          productId: review.productId, productTitle: titles.get(String(review.productId)),
          rating: review.rating, comment: review.comment, customerName: review.customerName,
          createdAt: review.createdAt, verifiedPurchase: true,
        }));
      return res.json({ success: true, reviews });
    } catch (error) {
      console.error('Homepage review error:', error);
      return res.status(500).json({ success: false, error: 'Could not load customer reviews.' });
    }
  });

  const deliveredPurchaseFilter = (email: string, productId: string) => ({
    status: 'Delivered',
    'items.bouquet.id': productId,
    $or: [{ customerEmail: email }, { 'customer.email': email }],
  });

  app.get('/api/admin/reviews', requireOwner, async (_req, res) => {
    try {
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Database is unavailable.' });
      const rows = await database.collection('reviews').find({ verifiedPurchase: true })
        .sort({ createdAt: -1 }).limit(200).toArray();
      const ids = [...new Set(rows.map(r => String(r.productId)))];
      const products = await database.collection('products')
        .find({ id: { $in: ids } }, { projection: { id: 1, title: 1 } }).toArray();
      const names = new Map(products.map(p => [String(p.id), String(p.title)]));
      return res.json({ success: true, reviews: rows.map(r => ({
        id: String(r._id), productId: String(r.productId),
        productTitle: names.get(String(r.productId)) || 'Discontinued product',
        rating: r.rating, customerName: r.customerName, comment: r.comment,imageUrl:r.imageUrl||'',
        createdAt: r.createdAt, verifiedPurchase: true, status: r.status || 'approved',
      })) });
    } catch (error) {
      console.error('Owner review list error:', error);
      return res.status(500).json({ success: false, error: 'Unable to load customer reviews.' });
    }
  });

  app.patch('/api/admin/reviews/status', requireOwner, requireClientHeader, async (req, res) => {
    try {
      const id = String(req.body?.id || '');
      const status = String(req.body?.status || '');
      if (!id || id.length > 400 || !['pending', 'approved', 'hidden'].includes(status)) {
        return res.status(400).json({ success: false, error: 'Invalid review or moderation action.' });
      }
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Database is unavailable.' });
      const updated = await database.collection('reviews').updateOne(
        { _id: id, verifiedPurchase: true } as any,
        { $set: { status, moderatedAt: new Date().toISOString() } }
      );
      if (!updated.matchedCount) return res.status(404).json({ success: false, error: 'Review not found.' });
      return res.json({ success: true, status });
    } catch (error) {
      console.error('Review moderation error:', error);
      return res.status(500).json({ success: false, error: 'Could not update review status.' });
    }
  });

  app.get('/api/reviews/:productId', async (req, res) => {
    try {
      const productId = String(req.params.productId || '').trim();
      if (!productId || productId.length > 160) return res.status(400).json({ success: false, error: 'Invalid product.' });
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Reviews are temporarily unavailable.' });
      const rows = await database.collection('reviews')
        .find({ productId, ...publicReviewFilter }).sort({ createdAt: -1 }).limit(60).toArray();
      const stats = await database.collection('reviews').aggregate([
        { $match: { productId, ...publicReviewFilter } },
        { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$rating' } } },
      ]).toArray();
      const auth = await getCustomerAuth(req);
      const email = auth?.role === 'customer' && auth.email ? auth.email.toLowerCase() : null;
      let eligible = false;
      let hasReviewed = false;
      let isSignedIn = false;
      if (email) {
        isSignedIn = Boolean(await mongoFindCustomerByEmail(email));
        if (isSignedIn) {
          const [order, existingReview] = await Promise.all([
            database.collection('orders').findOne({$and:[deliveredPurchaseFilter(email, productId),await accountOrderFilter(database,email)]}, { projection: { _id: 1 } }),
            database.collection('reviews').findOne({ _id: customerReviewId(email, productId) } as any, { projection: { _id: 1 } }),
          ]);
          eligible = Boolean(order);
          hasReviewed = Boolean(existingReview);
        }
      }
      return res.json({
        success: true,
        reviews: rows.map(row => ({
          id: String(row.productId) + ':' + String(row.createdAt),
          productId: row.productId, rating: row.rating, comment: row.comment,imageUrl:row.imageUrl||'',
          customerName: row.customerName, createdAt: row.createdAt, verifiedPurchase: true,
        })),
        summary: stats[0] ? { count: Number(stats[0].count), average: Math.round(Number(stats[0].average) * 10) / 10 } : { count: 0, average: 0 },
        canReview: isSignedIn && eligible && !hasReviewed,
        hasReviewed, hasDeliveredPurchase: eligible, isSignedIn,
      });
    } catch (err) {
      console.error('Review fetch error:', err);
      return res.status(500).json({ success: false, error: 'Could not load this product’s reviews.' });
    }
  });

  app.post('/api/reviews/:productId', requireClientHeader, async (req, res) => {
    try {
      const auth = await getCustomerAuth(req);
      if (!auth || auth.role !== 'customer' || !auth.email) {
        return res.status(401).json({ success: false, error: 'Sign in to review a product you have received.' });
      }
      if (!allowLoginAttempt(`review:${String(req.ip || 'unknown')}`, 15)) {
        return res.status(429).json({ success: false, error: 'Too many review attempts. Please try again later.' });
      }
      const productId = String(req.params.productId || '').trim();
      if (!productId || productId.length > 160) return res.status(400).json({ success: false, error: 'Invalid product.' });
      const rating = req.body?.rating;
      const comment = req.body?.comment;
      const validationError = reviewInputError(rating, comment);
      if (validationError) return res.status(400).json({ success: false, error: validationError });
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Reviews are temporarily unavailable.' });
      const [product, customer, deliveredOrder] = await Promise.all([
        database.collection('products').findOne({ id: productId }, { projection: { id: 1 } }),
        mongoFindCustomerByEmail(auth.email),
        database.collection('orders').findOne({$and:[deliveredPurchaseFilter(auth.email.toLowerCase(), productId),await accountOrderFilter(database,auth.email)]}, { projection: { _id: 1 } }),
      ]);
      if (!product) return res.status(404).json({ success: false, error: 'Product not found.' });
      if (!customer || !deliveredOrder) {
        return res.status(403).json({ success: false, error: 'Only customers with a delivered order for this product can review it.' });
      }
      const review = {
        _id: customerReviewId(auth.email, productId),
        productId, rating: Number(rating), comment: String(comment).trim(),
        customerName: reviewerDisplayName(String(customer.name || 'Verified customer')),
        ...(req.body?.image?{imageUrl:await customerImage(req.body.image,'jame_review_photos')}:{}),
        verifiedPurchase: true,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      try {
        await database.collection('reviews').insertOne(review as any);
      } catch (err: any) {
        if (err?.code === 11000) return res.status(409).json({ success: false, error: 'You have already reviewed this product.' });
        throw err;
      }
      return res.status(201).json({ success: true, message: 'Your verified review was submitted for moderation.' });
    } catch (err) {
      console.error('Review submission error:', err);
      return res.status(500).json({ success: false, error: 'Could not submit your review. Please try again.' });
    }
  });

  // Owner-only full order list.
  app.get('/api/orders', requireOwner, async (req, res) => {
    try {
      res.set('Cache-Control','private, no-store');
      if(req.query.known){
        const database=await getMongoDb();
        if(database&&await unchanged(database.collection('orders'),req.query.known,orderFields))
          return res.json({success:true,connected:true,unchanged:true});
      }
      const orders = await mongoGetOrders();
      if (orders === null) return res.status(503).json({ success: false, connected: false, orders: [] });
      return res.json({ success: true, connected: true, revision:pollRevision(orders,orderFields), orders });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  // Coupons
  app.get('/api/customers/product-offers',requireClientHeader,async(req,res)=>{
    try{const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);const db=await getMongoDb();if(!db)return res.sendStatus(503);const account=await mongoFindCustomerByEmail(auth.email);if(!account?.isVerified)return res.json({offers:[]});
      const rows=await db.collection('coupons').find({publicOffer:true,singleUse:{$ne:true},active:{$ne:false},expiresAt:{$gte:indiaTodayPlusDays(0)},redeemedAt:{$exists:false},rewardCustomerId:{$exists:false},rewardTierId:{$exists:false},vipReward:{$ne:true}}).limit(50).toArray();
      const hasOrders=await mongoHasCustomerOrder(auth.email);const offers=[];
      for(const r of rows){if(r.firstOrderOnly&&hasOrders!==false)continue;if(r.usageLimitPerCustomer){const uses=await mongoCountCustomerCouponUses(r.code,auth.email);if(uses===null||uses>=Number(r.usageLimitPerCustomer))continue;}
        offers.push({code:r.code,discountType:r.discountType,discountValue:r.discountValue,applicableProductIds:r.applicableProductIds||[]});}
      res.set('Cache-Control','no-store');return res.json({offers});
    }catch{return res.sendStatus(503);}
  });
  app.get('/api/coupons', requireOwner, async (req, res) => {
    try { const coupons = await mongoGetCoupons(); if (coupons === null) return res.status(503).json({ success: false, connected: false, coupons: [] }); return res.json({ success: true, connected: true, coupons }); }
    catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  app.post('/api/coupons/generate',requireOwner,requireClientHeader,async(req,res)=>{
    try{
      const c=req.body||{},prefix=normalizeCouponPrefix(c.prefix),count=Number(c.quantity),value=Number(c.discountValue);
      if(!prefix||!Number.isInteger(count)||count<1||count>MAX_COUPON_BATCH)return res.status(400).json({success:false,error:'Use a 2–10 character letter/number prefix and generate 1–100 codes.'});
      if(!['PERCENT','AMOUNT','SELL_AT'].includes(c.discountType)||!Number.isFinite(value)||value<0||(value===0&&(c.freeDelivery!==true||c.discountType==='SELL_AT'))||(c.discountType==='PERCENT'&&value>100))return res.status(400).json({success:false,error:'Invalid discount.'});
      const expiry=String(c.expiresAt||'');
      if(!validCouponExpiry(expiry,indiaTodayPlusDays(0)))return res.status(400).json({success:false,error:'Choose a valid expiry date today or later.'});
      const ids=Array.isArray(c.applicableProductIds)?[...new Set<string>(c.applicableProductIds.filter((x:unknown)=>typeof x==='string'&&x.length>0&&x.length<=160))].slice(0,500):[];
      const delivery=couponDeliverySettings(c);if(!delivery)return res.status(400).json({success:false,error:'Enter valid six-digit PIN codes.'});
      const now=new Date().toISOString(),batchId=crypto.randomUUID();
      for(let attempt=0;attempt<3;attempt++){
        const codes=new Set<string>();
        while(codes.size<count)codes.add(generateCouponCode(prefix));
        const coupons=[...codes].map(code=>({id:'coupon-'+crypto.randomUUID(),code,singleUse:true,batchId,discountType:c.discountType,discountValue:value,expiresAt:expiry,applicableProductIds:ids,...delivery,firstOrderOnly:Boolean(c.firstOrderOnly),active:c.active!==false,createdAt:now,updatedAt:now}));
        try{const saved=await mongoCreateUniqueCoupons(coupons);if(!saved)return res.status(503).json({success:false,error:'Database unavailable.'});return res.status(201).json({success:true,coupons:saved});}
        catch(err:any){if(err?.code!==11000||attempt===2)throw err;}
      }
      return res.status(409).json({success:false,error:'Could not generate unique codes. Try again.'});
    }catch{return res.status(500).json({success:false,error:'Could not generate coupons.'});}
  });

  app.post('/api/coupons', requireOwner, requireClientHeader, async (req, res) => {
    try {
      const c = req.body || {};
      const code = String(c.code || '').trim().toUpperCase();
      const value = Number(c.discountValue);
      if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return res.status(400).json({ success: false, error: 'Coupon code must be 3-30 letters, numbers, hyphens or underscores.' });
      if (!['PERCENT','AMOUNT','SELL_AT'].includes(c.discountType)) return res.status(400).json({ success: false, error: 'Invalid discount type.' });
      if (!Number.isFinite(value) || value < 0 || (value===0&&(c.freeDelivery!==true||c.discountType==='SELL_AT')) || (c.discountType === 'PERCENT' && value > 100)) return res.status(400).json({ success: false, error: 'Invalid discount value.' });
      if (!validCouponExpiry(c.expiresAt,indiaTodayPlusDays(0))) return res.status(400).json({ success: false, error: 'Expiry date must be today or later.' });
      const rawUsageLimit = c.usageLimitPerCustomer;
      const hasUsageLimit = rawUsageLimit !== undefined && rawUsageLimit !== null && String(rawUsageLimit).trim() !== '';
      const usageLimit = hasUsageLimit ? Number(rawUsageLimit) : undefined;
      if (hasUsageLimit && (!Number.isInteger(usageLimit) || usageLimit < 1 || usageLimit > 1000000)) {
        return res.status(400).json({ success: false, error: 'Uses per customer must be a whole number between 1 and 1,000,000.' });
      }
      const applicableProductIds = Array.isArray(c.applicableProductIds)
        ? c.applicableProductIds.map(String).map((id: string) => id.trim()).filter(Boolean)
        : [];
      const delivery=couponDeliverySettings(c);if(!delivery)return res.status(400).json({success:false,error:'Enter valid six-digit PIN codes.'});
      const coupon: any = {
        ...delivery,
        id: String(c.id || `coupon-${crypto.randomUUID()}`),
        code,
        discountType: c.discountType,
        discountValue: value,
        expiresAt: String(c.expiresAt).slice(0,10),
        applicableProductIds,
        firstOrderOnly: Boolean(c.firstOrderOnly),
        active: c.active !== false,
        createdAt: c.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      coupon.singleUse=c.singleUse===true;
      coupon.publicOffer=c.publicOffer===true&&!coupon.singleUse&&coupon.discountType!=='SELL_AT';
      if (usageLimit !== undefined&&!coupon.singleUse) coupon.usageLimitPerCustomer = usageLimit;
      const existing=await mongoFindCoupon(code);
      if(existing&&existing.id!==coupon.id)return res.status(409).json({success:false,error:'This code already exists. Edit or activate its existing card.'});
      const saved = await mongoSaveCoupon(coupon);
      if (!saved) return res.status(503).json({ success: false, error: 'Database is unavailable.' });
      return res.json({ success: true, coupon: saved });
    } catch (err: any) { if(err?.message==='COUPON_REDEEMED')return res.status(409).json({success:false,error:'Redeemed unique coupons cannot be changed.'});if(err?.message==='COUPON_UNIQUE_LOCKED')return res.status(409).json({success:false,error:'An existing unique code cannot be renamed or converted to regular.'});if(err?.message==='COUPON_ALREADY_USED')return res.status(409).json({success:false,error:'A previously used code cannot become a new single-use coupon.'});if (err?.code === 11000) return res.status(409).json({ success: false, error: 'A coupon with this code already exists.' }); return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  app.patch('/api/coupons/:id/active',requireOwner,requireClientHeader,async(req,res)=>{
    if(typeof req.body?.active!=='boolean')return res.status(400).json({success:false,error:'Choose active or inactive.'});
    try{
      const coupon=await mongoSetCouponActive(req.params.id,req.body.active);
      if(coupon===null)return res.status(503).json({success:false,error:'Database unavailable.'});
      if(coupon===false)return res.status(409).json({success:false,error:'Coupon not found or already redeemed.'});
      return res.json({success:true,coupon});
    }catch{return res.status(500).json({success:false,error:'Could not update coupon status.'});}
  });
  app.patch('/api/coupons/expiry',requireOwner,requireClientHeader,async(req,res)=>{
    try{
      const edits=normalizeExpiryEdits(req.body?.edits,indiaTodayPlusDays(0));
      if(!edits)return res.status(400).json({success:false,error:'Choose 1–100 different codes with valid expiry dates today or later.'});
      const updated=await mongoUpdateUniqueCouponExpiries(edits);
      if(updated===null)return res.status(503).json({success:false,error:'Database unavailable.'});
      if(updated===false)return res.status(409).json({success:false,error:'A selected coupon was redeemed, deactivated or not found. No expiry dates were changed. Refresh the coupon list.'});
      return res.json({success:true,coupons:updated});
    }catch{return res.status(500).json({success:false,error:'Could not update expiry dates.'});}
  });
  app.delete('/api/coupons/:id', requireOwner, requireClientHeader, async (req, res) => {
    try { const ok = await mongoDeleteCoupon(req.params.id); return ok ? res.json({ success: true }) : res.status(409).json({ success: false, error: 'Coupon not found or already redeemed.' }); }
    catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  app.post('/api/coupons/validate', requireClientHeader, async (req, res) => {
    try {
      const code = String(req.body?.code || '').trim().toUpperCase();
      const auth = await getCustomerAuth(req);
      if (auth?.role !== 'customer' || !auth.email || !(await mongoFindCustomerByEmail(auth.email))?.isVerified) return res.status(401).json({ success: false, error: 'Sign in with a verified account to use coupons.' });
      const email = auth.email;
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      if (!code || !email) return res.status(400).json({ success: false, error: 'Coupon code and email are required.' });
      const coupon = await mongoFindCoupon(code);
      if(coupon&&(coupon.rewardTierId||coupon.rewardCustomerId||coupon.vipReward===true)){const account=await mongoFindCustomerByEmail(email);if(!account||account.accountDeletion||account.rewardRestriction||coupon.rewardCustomerId!==account.customerId||(await (await getMongoDb())?.collection('reward_restriction_settings').findOne({key:'active'}))?.enabled===false)return res.status(403).json({error:'Reward voucher unavailable.'});}
      if (!coupon || coupon.active === false) return res.status(404).json({ success: false, error: 'Invalid or inactive coupon.' });
      if(uniqueCouponUnavailable({singleUse:coupon.singleUse===true,redeemedAt:typeof coupon.redeemedAt==='string'?coupon.redeemedAt:undefined}))return res.status(409).json({success:false,error:'This single-use coupon has already been redeemed.'});
      if (String(coupon.expiresAt) < indiaTodayPlusDays(0)) return res.status(400).json({ success: false, error: 'This coupon has expired.' });
      if (coupon.firstOrderOnly && await mongoHasCustomerOrder(email)) return res.status(400).json({ success: false, error: 'This coupon is only valid on your first order.' });
      if (coupon.usageLimitPerCustomer) { const uses = await mongoCountCustomerCouponUses(code, email); if (uses === null) return res.status(503).json({ success: false, error: 'Database is unavailable.' }); if (uses >= Number(coupon.usageLimitPerCustomer)) return res.status(400).json({ success: false, error: 'You have reached the usage limit for this coupon.' }); }

      // Resolve product IDs against MongoDB so coupon validation has trusted prices.
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Database is unavailable.' });
      const pricedItems = await resolveCouponItems(items, database);
      const discountAmount = calculateCouponDiscount(coupon, pricedItems);
      const sellingAt=fixedSellingPrice(coupon,pricedItems);
      if(coupon.discountType==='SELL_AT'&&(sellingAt===null||items.length!==1||Number(items[0].quantity)!==1||req.body?.deliveryMode==='express'))return res.status(400).json({success:false,error:'Selling-at coupons require one eligible item, quantity one, and standard or local delivery.'});
      const freeDelivery=sellingAt!==null||(couponFreeDelivery(coupon,req.body?.pincode,req.body?.deliveryMode)&&couponApplicableBase(coupon,pricedItems)>0);
      if (discountAmount <= 0&&!freeDelivery) return res.status(400).json({ success: false, error: 'This coupon does not apply to the selected products or delivery PIN code.' });
      const {redeemedCustomerEmail,redeemedCustomerId,redeemedOrderId,redeemedOrderNumber,...publicCoupon}=coupon;
      return res.json({ success: true, coupon:publicCoupon, discountAmount, freeDelivery, sellingAt });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  // Customers can track orders associated with their verified account email.
  app.post('/api/orders/lookup', requireClientHeader, async (req, res) => {
    try {
      if (!allowLoginAttempt(`lookup:${String(req.ip || 'unknown')}`, 30)) return res.status(429).json({ success: false, error: 'Too many tracking requests. Please try again later.' });
      const query = String(req.body?.orderNumber || '').trim();
      if (!query) return res.status(400).json({ success: false, error: 'Order number is required.' });
      const auth = await getCustomerAuth(req);
      if (auth?.role !== 'customer' || !auth.email) return res.status(401).json({ success: false, error: 'Sign in to track your order.' });
      const order = await mongoFindOrderForCustomer(query, auth.email);
      if (!order) return res.status(404).json({ success: false, error: 'Order not found or access denied.' });
      return res.json({ success: true, order });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });

  // Event bouquet enquiries are separate from the product catalogue but share
  // the regular orders collection and admin workflow.
  const purgeExpiredCustomReferences=async()=>{
    const database=await getMongoDb();if(!database)return;
    const expired=await database.collection('orders').find({'orderType':'Custom','customDetails.referenceImageExpiresAt':{$lte:new Date().toISOString()},'customDetails.referenceImagePublicId':{$exists:true}}).limit(100).toArray();
    for(const order of expired){
      const publicId=String(order.customDetails?.referenceImagePublicId||'');
      if(publicId.startsWith('jame_bouquets_custom_references/'))try{await cloudinary.uploader.destroy(publicId,{resource_type:'image'});}catch{}
      await database.collection('orders').updateOne({id:order.id,'customDetails.referenceImagePublicId':publicId},{$unset:{'customDetails.referenceImageUrl':'','customDetails.referenceImagePublicId':'','customDetails.referenceImageExpiresAt':''},$set:{updatedAt:new Date().toISOString()}});
    }
  };
  void purgeExpiredCustomReferences().catch(()=>{});
  setInterval(()=>void purgeExpiredCustomReferences().catch(()=>{}),6*60*60*1000).unref();

  app.post('/api/orders/custom', requireClientHeader, async (req, res) => {
    try {
      if (!allowLoginAttempt(`custom:${String(req.ip || 'unknown')}`, 8)) return res.status(429).json({success:false,error:'Too many enquiries. Please try again later.'});
      const input=req.body||{},orderConsent=recordOrderConsent(input.orderConsent);if(!orderConsent)return res.status(400).json({success:false,error:'Accept the current order policies and confirm your age.'});
      const flowers=Number(input.flowers),wrapperType=String(input.wrapperType||'') as any;
      const allowedWrappers=['paper','net','waterproof','mixed','other'];
      const flowerColors=String(input.flowerColors||'').trim(),wrapperColor=String(input.wrapperColor||'').trim();
      const name=String(input.name||'').trim(),phone=String(input.phone||'').trim(),email=String(input.email||'').trim().toLowerCase();
      const address=String(input.address||'').trim(),city=String(input.city||'').trim(),pincode=String(input.pincode||'').trim();
      const deliveryDate=String(input.deliveryDate||'').trim(),callTimeSlot=String(input.callTimeSlot||'').trim();
      const extraNotes=String(input.extraNotes||'').trim(),customDecoration=String(input.customDecoration||'').trim(),customMessage=String(input.customMessage||'').trim();
      const rawDecorations=input.decorations||{},decorations={gypsy:rawDecorations.gypsy===true,glitter:rawDecorations.glitter===true,customMessage:rawDecorations.customMessage===true,customDecoration:rawDecorations.customDecoration===true};
      const referenceImageData=typeof input.referenceImageData==='string'?input.referenceImageData:'';
      const slots=['9am–10am','10am–11am','1pm–2pm','2pm–3pm','5pm–7pm'];
      if(!Number.isInteger(flowers)||flowers<1||flowers>100)return res.status(400).json({success:false,error:'Choose between 1 and 100 flowers.'});
      if(!allowedWrappers.includes(wrapperType))return res.status(400).json({success:false,error:'Choose a wrapper option.'});
      if(!flowerColors||flowerColors.length>200||!wrapperColor||wrapperColor.length>120)return res.status(400).json({success:false,error:'Enter the flower and wrapper colours.'});
      if(decorations.customDecoration&&!customDecoration)return res.status(400).json({success:false,error:'Describe your custom decoration.'});
      if(decorations.customMessage&&!customMessage)return res.status(400).json({success:false,error:'Enter the custom message for the bouquet.'});
      if(!isValidCustomDeliveryDate(deliveryDate))return res.status(400).json({success:false,error:'Choose a delivery date at least 10 days ahead.'});
      if(!name||name.length>120||!validIndianMobile(phone)||!address||address.length>500||!city||city.length>100||!/^\d{6}$/.test(pincode)||extraNotes.length>1200||!slots.includes(callTimeSlot)||(email&&!isValidCustomEmail(email)))return res.status(400).json({success:false,error:'Review your contact details, delivery address, PIN code and call time.'});
      if(referenceImageData&&(referenceImageData.length>7*1024*1024||!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(referenceImageData)))return res.status(413).json({success:false,error:'Use one JPG, PNG or WebP image up to 5 MB.'});
      const auth=await getCustomerAuth(req);if(!auth?.email)return res.status(401).json({success:false,error:'Sign in to submit a custom enquiry.'});
      const registered=await mongoFindCustomerByEmail(auth.email);
      if(accountBanned(registered?.bannedUntil))return res.status(403).json({success:false,error:'Account ordering is suspended.'});
      const settings=await mongoGetSettings();
      const customPricing=sanitizeCustomPricing(settings?.customPricing||DEFAULT_CUSTOM_PRICING);
      const deliveryFee=customPricing.deliveryFee;
      const estimate=estimateCustomOrder({flowers,wrapperType,decorations},customPricing,deliveryFee);
      let referenceImageUrl='',referenceImagePublicId='',referenceImageExpiresAt='';
      if(referenceImageData){
        if(!CLOUDINARY_CLOUD_NAME||!CLOUDINARY_API_KEY||!CLOUDINARY_API_SECRET)return res.status(503).json({success:false,error:'Reference image upload is temporarily unavailable.'});
        const bytes=Buffer.from(referenceImageData.split(',')[1]||'','base64');
        if(!bytes.length||bytes.length>5*1024*1024)return res.status(413).json({success:false,error:'Image must be 5 MB or smaller.'});
        const uploaded=await cloudinary.uploader.upload(referenceImageData,{folder:'jame_bouquets_custom_references',resource_type:'image',unique_filename:true});
        referenceImageUrl=uploaded.secure_url;referenceImagePublicId=uploaded.public_id;referenceImageExpiresAt=new Date(Date.now()+25*86400000).toISOString();
      }
      const database=await getMongoDb();if(!database){if(referenceImagePublicId)try{await cloudinary.uploader.destroy(referenceImagePublicId,{resource_type:'image'});}catch{}return res.status(503).json({success:false,error:'Enquiries are temporarily unavailable.'});}
      const now=new Date().toISOString(),customerEmail=auth?.email||email;
      const customDetails:any={occasion:'Custom Bouquet',flowerCount:flowers,flowerColors,wrapperColor,wrapperType,wrapperCount:0,gypsy:decorations.gypsy,glitter:decorations.glitter,decorations,customDecoration,extraNotes,customMessage,callTimeSlot,estimatedMin:estimate.ready?estimate.minimum:0,estimatedMax:estimate.ready?estimate.maximum:0,pricingEstimateComplete:estimate.ready,deliveryCharge:estimate.delivery,...(referenceImageUrl?{referenceImageUrl,referenceImagePublicId,referenceImageExpiresAt}:{})};
      const order={
        id:`ord-${crypto.randomUUID()}`,orderNumber:'',orderType:'Custom',customDetails,orderConsent,authenticatedCustomer:true,status:'Pending',createdAt:now,updatedAt:now,
        items:[{bouquet:{id:'custom-enquiry',title:'Custom Bouquet Enquiry',price:0,imageUrl:referenceImageUrl,description:extraNotes,flowerCount:flowers,category:'Custom',ribbonColors:[flowerColors],ribbonMaterial:wrapperType,inStock:true,createdAt:now},quantity:1}],
        subtotal:0,deliveryFee:estimate.delivery,codHandlingCharge:0,totalAmount:0,
        customer:{fullName:name,email:email||customerEmail,phone,deliveryAddress:address,city,pincode,deliveryDate,deliveryTimeSlot:callTimeSlot,specialInstructions:extraNotes,giftNote:''},
        customerEmail,payment:{method:'PREPAID',paymentStatus:'Awaiting Quote',paidAt:''},
      };
      const saved=await mongoCreateOrder(order);
      if(!saved){if(referenceImagePublicId)try{await cloudinary.uploader.destroy(referenceImagePublicId,{resource_type:'image'});}catch{}return res.status(503).json({success:false,error:'Unable to save your enquiry.'});}
      return res.status(201).json({success:true,orderNumber:saved.orderNumber,estimatedMin:estimate.ready?estimate.minimum:0,estimatedMax:estimate.ready?estimate.maximum:0});
    }catch(err:any){console.error('Custom enquiry error:',err);return res.status(500).json({success:false,error:'Unable to submit your enquiry.'});}
  });

  app.patch('/api/admin/orders/:id/custom-price',requireOwner,requireClientHeader,async(req,res)=>{
    try{
      const price=Number(req.body?.price);if(!Number.isFinite(price)||price<1||price>1000000)return res.status(400).json({success:false,error:'Enter a final price from ₹1 to ₹10,00,000.'});
      const db=await getMongoDb();if(!db)return res.status(503).json({success:false,error:'Database unavailable.'});
      const orders=db.collection('orders'),order=await orders.findOne({id:req.params.id,orderType:'Custom'});
      if(!order)return res.status(404).json({success:false,error:'Custom enquiry not found.'});
      if(order.status==='Cancelled'||order.status==='Delivered')return res.status(409).json({success:false,error:'This enquiry cannot be quoted in its current status.'});
      if(order.payment?.paymentStatus==='Verified')return res.status(409).json({success:false,error:'A paid custom order cannot be repriced.'});
      const deliveryFee=Math.max(0,Number(order.customDetails?.deliveryCharge||order.deliveryFee||0));
      const subtotal=Math.max(0,price-deliveryFee),now=new Date().toISOString();
      const customDetails={...order.customDetails,finalPrice:price,finalPriceSetAt:now};delete customDetails.quoteConsent;
      const items=(order.items||[]).map((item:any)=>({...item,bouquet:{...item.bouquet,price:subtotal}}));
      const updated=await orders.findOneAndUpdate({id:order.id,status:order.status,updatedAt:order.updatedAt,'payment.paymentStatus':order.payment?.paymentStatus},{$set:{customDetails,items,subtotal,deliveryFee,totalAmount:price,status:'Confirmed','payment.method':'PREPAID','payment.paymentStatus':'Awaiting Payment',updatedAt:now}},{returnDocument:'after'});
      if(!updated)return res.status(409).json({success:false,error:'Order changed. Refresh before retrying.'});
      return res.json({success:true,order:updated});
    }catch{return res.status(500).json({success:false,error:'Unable to save the custom-order quote.'});}
  });

  app.post('/api/customers/orders/:id/custom-consent',requireClientHeader,async(req,res)=>{
    const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),order=await orders.findOne({id:req.params.id,...await accountOrderFilter(db,auth.email),orderType:'Custom'});const consent=recordCustomQuoteConsent(order,req.body);if(!order||!consent)return res.status(409).json({success:false,error:'Review the current quotation and terms before accepting.'});
      const updated=await orders.findOneAndUpdate({_id:order._id,status:order.status,updatedAt:order.updatedAt,'customDetails.finalPriceSetAt':consent.quoteRevision},{$set:{'customDetails.quoteConsent':consent,updatedAt:new Date().toISOString()}},{returnDocument:'after'});if(!updated)return res.status(409).json({success:false,error:'Quote changed. Refresh and review again.'});return res.json({success:true,order:updated});
    }catch{return res.status(503).json({success:false,error:'Unable to save quote acceptance.'});}
  });

  // Authoritative order creation: server calculates product prices, fees and IDs.
  app.post('/api/orders', requireClientHeader, async (req, res) => {
    try {
      if (!allowLoginAttempt(`order:${String(req.ip || 'unknown')}`, 20)) return res.status(429).json({ success: false, error: 'Too many order attempts. Please try again later.' });
      const body = req.body || {},orderConsent=recordOrderConsent(body.orderConsent);
      if(!orderConsent)return res.status(400).json({success:false,error:'Confirm your age and accept the current order policies. Refresh checkout if the policies changed.'});
      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (!rawItems.length) return res.status(400).json({ success: false, error: 'Your cart is empty.' });
      const c = body.customer || {};
      const customerAuth = await getCustomerAuth(req);
      const customerEmail = String(c.email || (customerAuth?.role === 'customer' ? customerAuth.email : '')).trim().toLowerCase();
      const required = ['fullName', 'phone', 'deliveryAddress', 'city', 'pincode'];
      for (const key of required) if (!String(c[key] || '').trim()) return res.status(400).json({ success: false, error: 'Customer ' + key + ' is required.' });
      if (customerEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customerEmail)) return res.status(400).json({ success: false, error: 'A valid customer email is required.' });
      if(!validIndianMobile(c.phone))return res.status(400).json({success:false,error:'Please enter a valid number.'});
      if(c.alternativePhone && !validIndianMobile(c.alternativePhone)) return res.status(400).json({success:false,error:'Enter a valid alternative phone number.'});
      if (!/^\d{6}$/.test(String(c.pincode).replace(/\s/g, ''))) return res.status(400).json({ success: false, error: 'A valid 6-digit pincode is required.' });
      if (!/^[0-9]{6}$/.test(String(c.pincode || ''))) return res.status(400).json({ success: false, error: 'Enter a valid 6-digit delivery PIN code.' });

      const registered=customerEmail?await mongoFindCustomerByEmail(customerEmail):null;
      if(accountBanned(registered?.bannedUntil))return res.status(403).json({success:false,error:'Account ordering is suspended.'});
      // Requested date is optional.
      const database = await getMongoDb();
      if (!database) return res.status(503).json({ success: false, error: 'Orders are temporarily unavailable. Please try again in a moment.' });
      const retry = body.checkoutKey===undefined ? null : retryIdentity(body.checkoutKey,body,customerAuth?.email||'');
      const previous = await recoverCheckout(database,retry);
      if(previous) return res.json(previous);
      const normalizedItems: any[] = [];
      const quantityByVariant = new Map<string, number>();
      const stockReservations = new Map<string, { quantity: number; updatedAt: string | undefined }>();
      for (const raw of rawItems) {
        const id = String(raw?.bouquet?.id || raw?.productId || '').trim();
        const quantity = Number(raw?.quantity);
        if (!id || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return res.status(400).json({ success: false, error: 'Invalid cart item or quantity.' });
        const product = await database.collection('products').findOne({ id });
        if (!product) return res.status(400).json({ success: false, error: 'A selected product is no longer available.' });
        if (product.inStock === false) return res.status(409).json({ success: false, error: `${product.title || 'A selected product'} is currently out of stock.` });
        const bouquetProduct = hasProductSizes({ category: product.category, sizeOptions: product.sizeOptions });
        const selectedSize = raw.selectedSize || 'M';
        const variant = bouquetProduct ? productSizeFor(product as any, selectedSize) : null;
        if (bouquetProduct && !variant) {
          return res.status(409).json({ success: false, error: `${product.title} is not available in the selected size. Please update your bag.` });
        }
        const cartKey = id + ':' + (variant?.size || 'ONE');
        const totalForVariant = (quantityByVariant.get(cartKey) || 0) + quantity;
        if (totalForVariant > 20) {
          return res.status(400).json({ success: false, error: 'Maximum 20 pieces per product size per order.' });
        }
        quantityByVariant.set(cartKey, totalForVariant);
        if (!Number.isSafeInteger(product.stockLeft)) return res.status(409).json({ success: false, error: `${product.title} has no configured stock. Please contact the shop.` });
        {
          const requested = (stockReservations.get(id)?.quantity ?? 0) + quantity;
          if (requested > product.stockLeft) {
            return res.status(409).json({ success: false, error: `Only ${product.stockLeft} left in stock for ${product.title}.` });
          }
          stockReservations.set(id, { quantity: requested, updatedAt: product.updatedAt });
        }
        const itemSnapshot = variant ? {
          ...product, ...variant.parcel, flowerCount: variant.flowerCount, price: variant.price, imageUrl: variant.images?.[0] || product.imageUrl,
        } : product;
        normalizedItems.push({ bouquet: itemSnapshot, quantity, selectedSize: variant?.size });
      }
      const subtotal = normalizedItems.reduce((sum, item) => sum + Number(item.bouquet.price || 0) * item.quantity, 0);
      const parcel=estimateParcel(normalizedItems);
      if (!parcel && !localShipping(String(c.pincode))) return res.status(409).json({success:false,error:'Packed dimensions are missing or combined package is too large. Please contact the shop.'});
      let deliveryFee: number;
      let shippingEstimate: any;
      const shippingSettings = await mongoGetSettings();
      if (!shippingSettings) return res.status(503).json({ success:false,error:'Store delivery settings are unavailable.' });
      const isLocal=Boolean(localShipping(String(c.pincode)));
      const requestedMode=body.deliveryMode??(isLocal?'local':'standard');
      if(isLocal?requestedMode!=='local':!activeCourierModes(shippingSettings).includes(requestedMode))return res.status(409).json({success:false,error:'Selected delivery method is unavailable. Refresh checkout.'});
      const deliveryMode:DeliveryMode=requestedMode;
      try {
        const threshold = Number(shippingSettings.freeDeliveryThreshold || 0);
        const freeStandard = qualifiesForFreeDelivery(subtotal,threshold,deliveryMode);
        const quote = await getShippingQuote(String(c.pincode), parcel?chargeableGrams(parcel):1,
          !useShadowfax(), deliveryMode==='express'?'express':'standard', preparationDaysFor(shippingSettings), freeStandard);
        shippingEstimate={...quote,parcel,quotedAt:new Date().toISOString()};
        if (c.deliveryDate && (!quote.estimatedDeliveryDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(c.deliveryDate)) || String(c.deliveryDate) < (quote.earliestDeliveryDate || quote.estimatedDeliveryDate)))
          return res.status(400).json({ success: false, error: 'Preferred delivery date must be on or after the earliest available delivery date. Leave blank when an estimate is unavailable.' });
        deliveryFee = quote.shippingCharge ?? 0;
      } catch {
        return res.status(503).json({ success: false, error: 'Courier rate is unavailable. Your order has not been placed. Please try later.' });
      }
      const paymentMethod=body.payment?.method??'PREPAID';
      if(!['PREPAID','COD','CONTACT_LATER'].includes(paymentMethod))return res.status(400).json({success:false,error:'Select prepaid or cash on delivery.'});
      let codHandlingCharge=0;
      let fixedPriceCoupon=false;
      let discountAmount = 0;
      const couponCode = String(body.couponCode || '').trim().toUpperCase();
      let couponDoc: any = null;
      let freeCouponDelivery=false;
      if (couponCode) {
        const auth = await getCustomerAuth(req);
        if (auth?.role !== 'customer' || !auth.email || !(await mongoFindCustomerByEmail(auth.email))?.isVerified || auth.email !== customerEmail) return res.status(401).json({ success: false, error: 'Sign in with a verified account and use its email to apply coupons.' });
        couponDoc = await mongoFindCoupon(couponCode);
        if(couponDoc&&(couponDoc.rewardTierId||couponDoc.rewardCustomerId||couponDoc.vipReward===true)){const account=await mongoFindCustomerByEmail(auth.email);if(!account||account.accountDeletion||account.rewardRestriction||couponDoc.rewardCustomerId!==account.customerId||(await (await getMongoDb())?.collection('reward_restriction_settings').findOne({key:'active'}))?.enabled===false)return res.status(403).json({error:'Reward voucher unavailable.'});}
        if (!couponDoc || couponDoc.active === false || String(couponDoc.expiresAt) < indiaTodayPlusDays(0)) return res.status(400).json({ success: false, error: 'Coupon is invalid or expired.' });
        if(uniqueCouponUnavailable(couponDoc))return res.status(409).json({success:false,error:'This single-use coupon has already been redeemed.'});
        if (couponDoc.firstOrderOnly && await mongoHasCustomerOrder(customerEmail)) return res.status(400).json({ success: false, error: 'This coupon is only valid on your first order.' });
        if (couponDoc.usageLimitPerCustomer) { const uses = await mongoCountCustomerCouponUses(couponCode, customerEmail); if (uses === null || uses >= Number(couponDoc.usageLimitPerCustomer)) return res.status(400).json({ success: false, error: 'Coupon usage limit reached for this customer.' }); }
        const couponItems = normalizedItems.map(item => ({ productId: item.bouquet.id, quantity: item.quantity, price: item.bouquet.price, selectedSize: item.selectedSize }));
        discountAmount = calculateCouponDiscount(couponDoc, couponItems);
        const sellingAt=fixedSellingPrice(couponDoc,couponItems);
        if(couponDoc.discountType==='SELL_AT'&&(sellingAt===null||deliveryMode==='express'))return res.status(400).json({success:false,error:'Selling-at coupons require one eligible item, quantity one, and standard or local delivery.'});
        if(sellingAt!==null)fixedPriceCoupon=true;
        freeCouponDelivery=sellingAt!==null||(couponFreeDelivery(couponDoc,String(c.pincode),deliveryMode)&&couponApplicableBase(couponDoc,couponItems)>0);
        if (discountAmount <= 0&&!freeCouponDelivery) return res.status(400).json({ success: false, error: 'This coupon does not apply to the selected products or delivery PIN code.' });
      }
      const freeDeliveryThreshold = Number(shippingSettings.freeDeliveryThreshold || 0);
      deliveryFee=freeCouponDelivery?0:customerShippingFee(deliveryFee,subtotal,freeDeliveryThreshold,deliveryMode);
      codHandlingCharge=paymentMethod==='COD'&&!fixedPriceCoupon?calculateCodCharge(Math.max(0,subtotal-discountAmount)+deliveryFee):0;
      const totalAmount = Math.round((Math.max(0, subtotal - discountAmount) + deliveryFee + codHandlingCharge) * 100) / 100;
      if(Math.abs(Number(body.totalAmount)-totalAmount)>0.009 || Math.abs(Number(body.deliveryFee)-deliveryFee)>0.009 || !Number.isFinite(Number(body.totalAmount)) || !Number.isFinite(Number(body.deliveryFee))) return res.status(409).json({success:false,error:'Order price or shipping changed. Refresh checkout to review the updated amount.'});
      const now = new Date().toISOString();
      const id = retry?.id ?? `ord-${crypto.randomUUID()}`;
      const orderNumber = '';
      const safeCustomer = {
        fullName: String(c.fullName).trim().slice(0, 120), email: customerEmail.slice(0, 254), phone: String(c.phone).trim().slice(0, 30), alternativePhone: String(c.alternativePhone||'').trim().slice(0, 30),
        deliveryAddress: String(c.deliveryAddress).trim().slice(0, 500), city: String(c.city).trim().slice(0, 120), pincode: String(c.pincode).replace(/\s/g, ''),
        deliveryDate: String(c.deliveryDate).trim(), deliveryTimeSlot: String(c.deliveryTimeSlot || '').slice(0, 100), specialInstructions: String(c.specialInstructions || '').slice(0, 500), giftNote: String(c.giftNote || '').slice(0, 500),
      };
      if(paymentMethod==='COD'&&(!isLocal&&!useShadowfax()||totalAmount<=0))return res.status(409).json({success:false,error:'Cash on delivery is unavailable for this order. Select prepaid.'});
      const timedPrepaid=paymentMethod==='PREPAID'&&totalAmount>0;
      if(timedPrepaid&&!shippingSettings.upiId&&!shippingSettings.prepaidQrUrl)return res.status(409).json({success:false,error:'Prepaid payment is not configured. Please select COD or contact support.'});
      const paymentHours=paymentHoursFor(shippingSettings.prepaidPaymentHours);
      const paymentToken=timedPrepaid?(retry?.token ?? crypto.randomBytes(32).toString('hex')):undefined;
      // Never trust client-supplied payment status or timestamps.
      const order = {
        id, orderNumber, createdAt: now, updatedAt: now, status: 'Order Placed', items: normalizedItems, subtotal, deliveryFee, codHandlingCharge, totalAmount, shippingEstimate, deliveryMode,
        couponCode: couponCode || undefined, discountAmount,
        customer: safeCustomer,orderConsent,
        ...(retry?{checkoutFingerprint:retry.fingerprint}:{}),
        ...(paymentToken?{paymentAccessHash:crypto.createHash('sha256').update(paymentToken).digest('hex')}:{}),
        authenticatedCustomer: customerAuth?.role === 'customer',
        customerEmail: customerAuth?.role === 'customer' ? customerAuth.email : safeCustomer.email,
        payment: {
          method: paymentMethod,
          paymentStatus: paymentMethod==='COD'?'Pending on Delivery':timedPrepaid?'Awaiting Payment':'Awaiting Confirmation',
          ...(timedPrepaid?{expiresAt:new Date(Date.parse(now)+paymentHours*3600000).toISOString()}:{}),
          paidAt: '',
        },
      };
      let saved;
      try {
        saved = await mongoCreateOrder(order, stockReservations,couponDoc||undefined);
      } catch (err) {
        const existing = await recoverCheckout(database,retry);
        if(existing) return res.json(existing);
        throw err;
      }
      if(!saved && retry){
        const existing = await recoverCheckout(database,retry);
        if(existing) return res.json(existing);
      }
      if (saved === false) return res.status(409).json({ success: false, error: 'Product stock or pricing changed. Refresh your bag and try again.' });
      if (!saved) return res.status(503).json({ success: false, error: 'Order could not be saved. Please try again.' });
      order.orderNumber = saved.orderNumber;
      delete saved.checkoutFingerprint;
      delete saved.paymentAccessHash;
      return res.status(201).json({ success: true, connected: true, order: saved, ...(paymentToken?{paymentToken}:{}) });
    } catch (err: any) {
      if(err?.message==='INVALID_CHECKOUT_KEY')return res.status(400).json({success:false,error:'Invalid checkout reference.'});
      if(err?.message==='CHECKOUT_CONFLICT')return res.status(409).json({success:false,error:'This checkout was already submitted. Check your orders before trying again.'});
      if(err?.message==='ACCOUNT_DELETION_PENDING')return res.status(409).json({success:false,error:'Withdraw your pending account deletion request before placing an order.'});if(err?.message==='UNIQUE_COUPON_UNAVAILABLE')return res.status(409).json({success:false,error:'This coupon was redeemed, deactivated or changed. Remove it and try again.'}); console.error('Order creation error:', err); return res.status(500).json({ success: false, error: 'Could not place your order. Please try again.' }); }
  });


  const expirePrepaid=async()=>{
    const db=await getMongoDb();if(!db)return;
    const rows=await db.collection('orders').find({orderType:{$ne:'Custom'},status:{$in:PREPARATION_STATUSES},'payment.method':'PREPAID','payment.paymentStatus':'Awaiting Payment','payment.submittedAt':{$exists:false},'payment.expiresAt':{$lte:new Date().toISOString()}}).project({id:1}).limit(100).toArray();
    for(const row of rows)await mongoCancelOrder(row.id,null,'Payment deadline expired','payment-expiry',undefined,true).catch(()=>{});
  };
  const paymentAccess=async(req:express.Request,db:any)=>{
    const id=String(req.params.id||'');if(!/^ord-[a-f0-9-]{36}$/i.test(id))return null;
    const auth=await getCustomerAuth(req),token=req.body?.token;
    if(auth?.role==='customer'&&auth.email){const order=await db.collection('orders').findOne({id,...await accountOrderFilter(db,auth.email)});if(order)return order;}
    if(typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token))return null;
    return db.collection('orders').findOne({id,paymentAccessHash:crypto.createHash('sha256').update(token).digest('hex')});
  };
  app.post('/api/customers/orders/:id/payment-view',requireClientHeader,async(req,res)=>{
    res.set('Cache-Control','no-store');
    try{
      if(!allowLoginAttempt('payment-view:'+String(req.ip||'unknown'),120))return res.sendStatus(429);
      const db=await getMongoDb();if(!db)return res.sendStatus(503);
      let order=await paymentAccess(req,db);
      if(!order||order.orderType==='Custom'||order.payment?.method!=='PREPAID'||!order.payment?.expiresAt)return res.status(404).json({error:'Payment page not found. Sign in or open the original checkout on this device.'});
      if(order.status!=='Cancelled'&&order.payment.paymentStatus==='Awaiting Payment'&&!order.payment.submittedAt&&Date.parse(order.payment.expiresAt)<=Date.now()){
        await mongoCancelOrder(order.id,null,'Payment deadline expired','payment-expiry',undefined,true);
        order=await paymentAccess(req,db);if(!order)return res.sendStatus(404);
      }
      const now=Date.now(),canPay=order.status!=='Cancelled'&&order.payment.paymentStatus==='Awaiting Payment'&&!order.payment.submittedAt&&Date.parse(order.payment.expiresAt)>now;
      const settings=canPay?await mongoGetSettings():null;
      return res.json({serverNow:now,order:{id:order.id,orderNumber:order.orderNumber,status:order.status,totalAmount:order.totalAmount,subtotal:order.subtotal,deliveryFee:order.deliveryFee,discountAmount:order.discountAmount,items:(order.items||[]).map((i:any)=>({title:i.bouquet?.title,quantity:i.quantity,price:i.bouquet?.price})),payment:{paymentStatus:order.payment.paymentStatus,expiresAt:order.payment.expiresAt,submittedAt:order.payment.submittedAt,transactionRef:order.payment.transactionRef},cancellationReason:order.cancellationReason},canPay,upiId:settings?.upiId||'',upiName:settings?.upiName||'',qrUrl:settings?.prepaidQrUrl||''});
    }catch{return res.status(503).json({error:'Payment details are temporarily unavailable. Try again.'});}
  });
  app.post('/api/customers/orders/:id/payment-submission',requireClientHeader,async(req,res)=>{
    res.set('Cache-Control','no-store');
    try{
      if(!allowLoginAttempt('payment-submit:'+String(req.ip||'unknown'),15))return res.sendStatus(429);
      const db=await getMongoDb();if(!db)return res.sendStatus(503);const order=await paymentAccess(req,db);
      if(!order||order.orderType==='Custom'||order.payment?.method!=='PREPAID'||!order.payment?.expiresAt)return res.sendStatus(404);
      const ref=typeof req.body?.transactionRef==='string'?req.body.transactionRef.trim():'';
      if(ref.length>100||/[<>\x00-\x1f]/.test(ref))return res.status(400).json({error:'Enter a valid transaction reference.'});
      const now=new Date().toISOString();
      const update=await db.collection('orders').updateOne({_id:order._id,status:{$in:PREPARATION_STATUSES},'payment.paymentStatus':'Awaiting Payment','payment.expiresAt':{$gt:now},'payment.submittedAt':{$exists:false}},{$set:{'payment.submittedAt':now,'payment.transactionRef':ref,updatedAt:now}});
      if(!update.matchedCount)return res.status(409).json({error:'Payment window closed or payment already submitted. Refresh this page.'});
      return res.json({success:true});
    }catch{return res.status(503).json({error:'Could not submit payment. Please retry.'});}
  });
  app.patch('/api/admin/orders/:id/payment-window',requireOwner,requireClientHeader,async(req,res)=>{
    try{
      const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),order=await orders.findOne({id:req.params.id,orderType:{$ne:'Custom'},'payment.method':'PREPAID','payment.paymentStatus':'Awaiting Payment',status:{$in:PREPARATION_STATUSES}});
      if(!order||!order.payment?.expiresAt)return res.status(409).json({error:'No active prepaid payment window.'});
      const action=req.body?.action,hours=Number(req.body?.hours),now=new Date().toISOString();
      if(action!=='reject'&&action!=='extend')return res.sendStatus(400);
      if(action==='extend'&&(!Number.isInteger(hours)||hours<1||hours>extensionHoursLeft(order.createdAt,order.payment.expiresAt,Date.parse(now))))return res.status(400).json({error:'Only active payment windows can be extended, up to 72 hours from order placement.'});
      if(action==='reject'&&req.body?.receiptChecked!==true)return res.status(400).json({error:'Check the payment account before rejecting a submission.'});
      if(action==='reject'&&(!order.payment.submittedAt||order.payment.submittedAt!==req.body?.reviewedSubmission))return res.status(409).json({error:'The submission changed. Refresh and review it again.'});
      const update=await orders.updateOne({_id:order._id,status:order.status,updatedAt:order.updatedAt,'payment.paymentStatus':'Awaiting Payment'},action==='extend'?{$set:{'payment.expiresAt':new Date(Date.parse(order.payment.expiresAt)+hours*3600000).toISOString(),updatedAt:now}}:{$unset:{'payment.submittedAt':'','payment.transactionRef':''},$set:{updatedAt:now,'payment.lastRejectedAt':now,'payment.lastRejectedSubmission':order.payment.submittedAt}});
      if(!update.matchedCount)return res.status(409).json({error:'Order changed. Refresh and retry.'});
      if(action==='reject')await mongoCancelOrder(order.id,null,'Payment deadline expired','payment-expiry',undefined,true);
      return res.json({success:true,order:await orders.findOne({_id:order._id})});
    }catch{return res.status(503).json({error:'Payment window update failed.'});}
  });
  void expirePrepaid().catch(()=>{});setInterval(()=>void expirePrepaid().catch(()=>{}),30000).unref();

  // Owner-only dispatch. No carrier mutation until the owner explicitly confirms a packed, paid order.
  app.post('/api/admin/orders/:id/parcel-quote',requireOwner,requireClientHeader,async(req,res)=>{
    try{
      const db=await getMongoDb();const order=await db?.collection('orders').findOne({id:req.params.id});
      if(!order)return res.status(404).json({success:false,error:'Order not found.'});
      if(localShipping(order.customer.pincode))return res.status(400).json({success:false,error:'Local delivery: courier pickup is not needed.'});
      if(!validParcel(req.body?.parcel))return res.status(400).json({success:false,error:'Enter valid actual packed measurements.'});
      const quote=await getShippingQuote(order.customer.pincode,chargeableGrams(req.body.parcel),true,order.deliveryMode==='express'?'express':'standard');
      return res.json({success:true,...quote});
    }catch{return res.status(503).json({success:false,error:'Courier quote unavailable.'});}
  });
  app.post('/api/admin/orders/:id/ready-for-pickup',requireOwner,requireClientHeader,async(req,res)=>{
    const isShadowfax=useShadowfax(),provider=isShadowfax?'shadowfax':'delhivery';
    const token=process.env.DELHIVERY_API_TOKEN?.trim(),warehouse=process.env.DELHIVERY_PICKUP_LOCATION?.trim();
    const sfPickup={name:process.env.SHADOWFAX_PICKUP_NAME?.trim()||'Jame Bouquets',contact:process.env.SHADOWFAX_PICKUP_PHONE?.trim()||'',address_line_1:process.env.SHADOWFAX_PICKUP_ADDRESS?.trim()||'',city:process.env.SHADOWFAX_PICKUP_CITY?.trim()||'Berhampore'};
    const sfSlot=process.env.SHADOWFAX_PICKUP_SLOT?.trim();
    if(isShadowfax&&(process.env.SHADOWFAX_DISPATCH_ENABLED!=='true'||!process.env.SHADOWFAX_API_TOKEN?.trim()||!sfPickup.address_line_1||!/^\+?[0-9]{10,13}$/.test(sfPickup.contact)))return res.status(503).json({success:false,error:'Shadowfax pickup is disabled until the token, pickup contact/address and dispatch enable flag are configured.'});
    const environment=isShadowfax?shadowfaxEnv():process.env.DELHIVERY_ENV==='staging'?'staging':'production';
    const host=environment==='staging'?'https://staging-express.delhivery.com':'https://track.delhivery.com';
    if(!isShadowfax&&(process.env.DELHIVERY_DISPATCH_ENABLED!=='true'||!token||!warehouse))return res.status(503).json({success:false,error:'Pickup is disabled until Delhivery token, registered warehouse and dispatch enable flag are configured.'});
    const parcel=req.body?.parcel, date=String(req.body?.pickupDate||''),time=String(req.body?.pickupTime||'');
    if(!validParcel(parcel)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<indiaTodayPlusDays(0)||date>indiaTodayPlusDays(7)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||req.body?.confirmSingleBox!==true)
      return res.status(400).json({success:false,error:'Confirm one packed box, valid measurements, and pickup date/time within 7 days.'});
    const db=await getMongoDb();if(!db)return res.status(503).json({success:false,error:'Database unavailable.'});
    const collection=db.collection('orders');
    const order=await collection.findOne({id:req.params.id});
    if(!canSetManualStatus(order,'Ready for Ship'))return res.status(409).json({success:false,error:'Complete preparation and verify payment before dispatch.'});
    if(localShipping(order.customer.pincode))return res.status(409).json({success:false,error:'This is a local delivery order.'});
    const isCod=order.payment?.method==='COD';
    if(isCod){
      if(!isShadowfax||order.payment?.paymentStatus!=='Pending on Delivery'||!Number.isFinite(order.totalAmount)||order.totalAmount<=0)return res.status(409).json({success:false,error:'This COD order is not eligible for Shadowfax collection.'});
    }else if(order.payment?.paymentStatus!=='Verified'||req.body?.paymentConfirmed!==true)return res.status(409).json({success:false,error:'Mark prepaid payment as Paid before requesting pickup.'});
    const codAmount=isCod?Math.round(order.totalAmount*100)/100:0;
    if(order.courierShipment)return res.status(409).json({success:false,error:'Shipment already started. Check the original courier portal before any further action; do not create a duplicate.'});
    // A manual custom quote already includes delivery. Reprice the packed box below for the owner only.
    const customQuote=order.orderType==='Custom' && !order.shippingEstimate?.provider &&
      order.payment?.method==='PREPAID' && order.payment.paymentStatus==='Verified' && hasCustomQuoteConsent(order);
    if(isShadowfax&&(order.deliveryMode==='express'||(!customQuote && order.shippingEstimate?.provider!=='shadowfax')))return res.status(409).json({success:false,error:'Existing order was not quoted for Shadowfax. Reconcile it manually before changing couriers.'});
    if(!isShadowfax&&order.shippingEstimate?.provider==='shadowfax')return res.status(409).json({success:false,error:'This order was quoted for Shadowfax. Reconcile it manually before changing couriers.'});
    if(isShadowfax&&order.items.reduce((sum:number,i:any)=>sum+Number(i.bouquet.price)*i.quantity,0)>=50000)return res.status(400).json({success:false,error:'High-value shipments require e-way bill/GST details; create this shipment in Shadowfax360 manually.'});
    let quote:any;
    try{quote=await getShippingQuote(order.customer.pincode,chargeableGrams(parcel),true,order.deliveryMode==='express'?'express':'standard');}catch{return res.status(503).json({success:false,error:'Unable to verify current courier cost.'});}
    if(Number(req.body?.acceptedCourierFee)!==quote.shippingCharge)return res.status(409).json({success:false,error:'Courier cost changed. Recalculate and confirm the new amount.'});
    const at=new Date().toISOString();
    const initial={state:'manifesting',provider,...(isShadowfax?{clientOrderId:String(order.orderNumber)}:{}),paymentMode:isCod?'cod':'prepaid',codAmount,environment,warehouse:isShadowfax?sfPickup.name:warehouse,parcel,deliveryMode:order.deliveryMode==='express'?'express':'standard',estimatedCourierFee:quote.shippingCharge,customerDeliveryFee:order.deliveryFee,startedAt:at,pickupDate:date,pickupTime:time};
    // Atomic durable lock. Timeouts/uncertain provider outcomes require manual reconciliation, not automatic retries.
    const lock=await collection.updateOne({id:order.id,status:order.status,updatedAt:order.updatedAt,courierShipment:{$exists:false},'payment.method':order.payment.method,'payment.paymentStatus':order.payment.paymentStatus},{$set:{courierShipment:initial,updatedAt:at}});
    if(lock.modifiedCount!==1)return res.status(409).json({success:false,error:'Dispatch already started; refresh the order.'});
    let waybill='',stage='manifesting';
    const persist=async(state:string,extra:any={},ready=false)=>{await collection.updateOne({id:order.id},{$set:{courierShipment:{...initial,state,...(waybill?{waybill}:{}),...extra},...(ready?{status:'Ready for Ship'}:{}),updatedAt:new Date().toISOString()}});};
    const post=async(path:string,body:string,contentType:string)=>{
      const response=await fetch(host+path,{method:'POST',headers:{Authorization:'Token '+token,Accept:'application/json','Content-Type':contentType},body,signal:AbortSignal.timeout(15000)});
      const data:any=await response.json().catch(()=>null);return {ok:response.ok,data};
    };
    try{
      const cust=order.customer;
      if(isShadowfax){
        const pickup={...sfPickup,pincode:Number(shadowfaxOrigin())};
        const productValue=order.items.reduce((sum:number,i:any)=>sum+Number(i.bouquet.price)*i.quantity,0);
        const productDetails=order.items.map((i:any)=>({sku_name:String(i.bouquet.title),sku_id:(String(i.bouquet.id)+(i.selectedSize?'-'+i.selectedSize:'')).slice(0,100),price:Number(i.bouquet.price),category:String(i.bouquet.category||'Gifts'),invoice_no:String(order.orderNumber),brand:'Jame Bouquets',additional_details:{quantity:i.quantity}}));
        const result=await shadowfaxRequest('/v3/clients/orders/',{customer_details:{name:cust.fullName,contact:cust.phone,address_line_1:cust.deliveryAddress,city:cust.city,pincode:Number(cust.pincode)},order_details:{client_order_id:order.orderNumber,product_value:productValue,payment_mode:isCod?'cod':'prepaid',cod_amount:codAmount,total_amount:order.totalAmount,order_service:'Regular',actual_weight:parcel.parcelWeightGrams/1000,volumetric_weight:parcel.parcelLengthCm*parcel.parcelWidthCm*parcel.parcelHeightCm/5000},pickup_details:{...pickup,pickup_type:'seller',pickup_date:date,...(sfSlot?{pickup_slot:sfSlot}:{})},return_details:{...pickup,return_type:'seller'},product_details:productDetails});
        const record=result?.message==='Success'?result.data:result;
        if(!record?.awb_number||String(record.client_order_id)!==String(order.orderNumber)||(record.payment_mode!=null&&record.payment_mode!==(isCod?'cod':'prepaid'))||(record.cod_amount!=null&&Number(record.cod_amount)!==codAmount))throw Error('Shadowfax shipment not confirmed');
        waybill=String(record.awb_number);stage='pickup';
        await persist('pickup_requested',{...(sfSlot?{pickupSlot:sfSlot}:{}),promisedDeliveryDate:record.promised_delivery_date||null},true);
        return res.json({success:true,order:await collection.findOne({id:order.id})});
      }
      const shipment={order:order.orderNumber,invoice_reference:order.orderNumber,name:cust.fullName,add:cust.deliveryAddress,pin:String(cust.pincode),city:cust.city,phone:cust.phone,country:'India',payment_mode:'Pre-paid',cod_amount:0,total_amount:order.totalAmount,products_desc:order.items.map((i:any)=>i.bouquet.title+' x'+i.quantity).join(', ').slice(0,250),quantity:order.items.reduce((n:number,i:any)=>n+i.quantity,0),weight:Math.ceil(parcel.parcelWeightGrams),shipment_length:parcel.parcelLengthCm,shipment_width:parcel.parcelWidthCm,shipment_height:parcel.parcelHeightCm,shipping_mode:carrierShippingName(order.deliveryMode==='express'?'express':'standard'),seller_name:'Jame Bouquets'};
      const manifest=await post('/api/cmu/create.json',new URLSearchParams({format:'json',data:JSON.stringify({pickup_location:{name:warehouse},shipments:[shipment]})}).toString(),'application/x-www-form-urlencoded');
      const pack=manifest.data?.packages?.[0];
      if(!manifest.ok||manifest.data?.success!==true||!pack?.waybill||/fail|error/i.test(String(pack.status||'')))throw Error('Shipment not confirmed');
      waybill=String(pack.waybill);stage='pickup';
      await persist('manifested');
      const pickup=await post('/fm/request/new/',JSON.stringify({pickup_location:warehouse,pickup_date:date,pickup_time:time+':00',expected_package_count:1}),'application/json');
      const pickupId=pickup.data?.pickup_id??pickup.data?.data?.pickup_id;
      if(!pickup.ok||!pickupId)throw Error('Pickup not confirmed');
      await persist('pickup_requested',{pickupId:String(pickupId)},true);
      return res.json({success:true,order:await collection.findOne({id:order.id})});
    }catch{
      await persist(stage==='manifesting'?'manifest_review_required':'pickup_review_required').catch(()=>{});
      if(isShadowfax)return res.status(502).json({success:false,error:'Shadowfax shipment outcome requires verification in Shadowfax360. Do not retry blindly.'});
      return res.status(502).json({success:false,error:stage==='manifesting'?'Shipment outcome needs verification in Delhivery One. Do not retry blindly.':'Shipment created; pickup was not confirmed. Check Delhivery One for an existing warehouse pickup or arrange it manually.'});
    }
  });

  // Owner manually verifies external prepaid receipts (or COD collection after delivery).
  app.patch('/api/admin/orders/:id/payment',requireOwner,requireClientHeader,async(req,res)=>{
    try{
      if(req.body?.confirmReceived!==true&&req.body?.correctUnpaid!==true)return res.status(400).json({success:false,error:'Confirm the payment or correction.'});
      const database=await getMongoDb();if(!database)return res.status(503).json({success:false,error:'Database unavailable.'});
      const orders=database.collection('orders'),order=await orders.findOne({id:req.params.id});
      if(!order)return res.status(404).json({success:false,error:'Order not found.'});
      if(req.body?.correctUnpaid===true){
        if(order.payment?.paymentStatus!=='Verified'||order.orderType==='Custom'||order.courierShipment||order.shippedAt||order.deliveredAt||order.refundPending||order.refundRequest||order.delayedCancellation||!PREPARATION_STATUSES.includes(order.status))return res.status(409).json({error:'Only an incorrect payment record on an unshipped order without an open claim can be corrected. This does not issue a refund.'});
        const now=new Date().toISOString(),cod=order.payment.method==='COD';
        const fields:any={'payment.paymentStatus':cod?'Pending on Delivery':order.payment.expiresAt?'Awaiting Payment':'Awaiting Confirmation','payment.paidAt':'',paymentProgress:null,status:'Order Placed',updatedAt:now};
        if(order.payment.expiresAt&&Date.parse(order.payment.expiresAt)<=Date.now())fields['payment.expiresAt']=new Date(Date.now()+24*3600000).toISOString();
        const updated=await orders.findOneAndUpdate({_id:order._id,updatedAt:order.updatedAt,'payment.paymentStatus':'Verified',courierShipment:{$exists:false}},{$set:fields,$unset:{'payment.submittedAt':'','payment.transactionRef':''}},{returnDocument:'after'});
        if(!updated)return res.status(409).json({error:'Order changed. Refresh and retry.'});
        await database.collection('admin_audit').insertOne({action:'payment_correct_unpaid',targetId:order.id,actor:ADMIN_EMAIL,at:now});
        return res.json({success:true,order:updated});
      }
      if(order.status==='Cancelled'||order.payment?.paymentStatus==='Refunded')return res.status(409).json({success:false,error:'Cancelled or refunded orders cannot be marked paid. For a test order, use Delete test order.'});
      if(order.payment?.paymentStatus==='Verified')return res.json({success:true,order});
      if(order.orderType==='Custom'&&(!order.customDetails?.finalPrice||order.status!=='Confirmed'))return res.status(409).json({success:false,error:'Set the final quote and confirm the custom order before verifying prepayment.'});
      if(order.orderType==='Custom'&&!hasCustomQuoteConsent(order))return res.status(409).json({success:false,error:'Customer must accept the current quotation and conditions before payment can be verified.'});
      const cod=order.payment?.method==='COD';
      if(cod&&order.status!=='Delivered')return res.status(409).json({success:false,error:'Verify COD payment only after delivery and collection confirmation.'});
      if(!cod&&order.courierShipment)return res.status(409).json({success:false,error:'Reconcile the existing shipment before editing payment.'});
      const now=new Date().toISOString();
      const filter={id:order.id,status:order.status,updatedAt:order.updatedAt,'payment.method':order.payment?.method,'payment.paymentStatus':order.payment?.paymentStatus,...(cod?{}:{courierShipment:{$exists:false}})};
      const result=await orders.updateOne(filter,{$set:{'payment.paymentStatus':'Verified','payment.paidAt':now,paymentProgress:null,...(order.orderType==='Custom'?{status:'Order Placed'}:PREPARATION_STATUSES.includes(order.status)&&order.status==='Order Placed'&&!cod?{status:'Confirmed'}:{}),updatedAt:now},...orderMailAdd(order.orderType==='Custom'||(!cod&&order.status==='Order Placed')?'confirmed':undefined)});
      if(!result.matchedCount)return res.status(409).json({success:false,error:'Order changed. Refresh and try again.'});
      const updated=await orders.findOne({id:order.id});
      return res.json({success:true,order:updated});
    }catch{return res.status(500).json({success:false,error:'Unable to update payment status.'});}
  });
  app.post('/api/customers/orders/:id/cancel',requireClientHeader,async(req,res)=>{
    const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);
    try{const payout=req.body?.payout?normalizeRefundPayout(req.body.payout):undefined;if(req.body?.payout&&!payout)return res.status(400).json({success:false,error:'Enter valid refund payout details.'});const order=await mongoCancelOrder(req.params.id,auth.email,String(req.body?.reason||'').trim().slice(0,500),auth.email,payout||undefined);if(!order)return res.status(409).json({success:false,error:'Order can be cancelled before Ready to Ship, provided courier booking has not started. Contact support if you need assistance.'});return res.json({success:true,order});}catch{return res.status(503).json({success:false,error:'Cancellation unavailable.'});}
  });
  // New claims are refunds; historical exchange records remain readable.
  app.post('/api/customers/orders/:id/exchange',requireClientHeader,async(req,res)=>res.status(410).json({success:false,error:'New exchanges are unavailable. Please request a refund or contact mail@jamebouquets.in.'}));
  // Recover legacy confirmed loss events recorded before loss management was deployed.
  app.post('/api/admin/orders/:id/parcel-loss',requireOwner,requireClientHeader,async(req,res)=>{
    if(req.body?.confirm!==true)return res.status(400).json({success:false,error:'Explicit confirmation required.'});
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),order=await orders.findOne({id:req.params.id});if(!order)return res.sendStatus(404);
      const shipment=order.courierShipment,now=new Date().toISOString();
      if(shipment?.provider!=='shadowfax'||shipment.trackingCode!=='lost'||!shipment.trackingEventAt)return res.status(409).json({success:false,error:'A confirmed Shadowfax lost event is required. A delay or failed delivery does not establish loss.'});
      const fields=lossResolutionPatch(order,shipment.trackingEventAt,now);if(!fields)return res.status(409).json({success:false,error:'Loss already handled, conflicting claim or ineligible order. Review existing records.'});
      const updated=await orders.findOneAndUpdate({_id:order._id,status:order.status,updatedAt:order.updatedAt,'courierShipment.trackingCode':'lost','courierShipment.trackingEventAt':shipment.trackingEventAt},{$set:{...fields,updatedAt:now},...orderMailAdd('delivery_failed',fields.status==='Cancelled'?'cancelled':undefined)},{returnDocument:'after'});
      if(!updated)return res.status(409).json({success:false,error:'Order changed. Refresh.'});return res.json({success:true,order:updated});
    }catch{return res.status(503).json({success:false,error:'Loss reconciliation unavailable.'});}
  });
  app.post('/api/admin/orders/:id/failed-delivery',requireOwner,requireClientHeader,async(req,res)=>{
    if(req.body?.confirm!==true)return res.status(400).json({success:false,error:'Explicit confirmation required.'});
    const action=String(req.body?.action||''),note=String(req.body?.note||'').trim().slice(0,500);
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),order=await orders.findOne({id:req.params.id});if(!order)return res.sendStatus(404);
      const f=order.deliveryFailure,s=order.courierShipment,now=new Date().toISOString();
      if(action==='confirm-customer-failure'){
        if(!note||!canResolveFailedDelivery(order))return res.status(409).json({success:false,error:'A separate customer-side failure after the reattempt and a verification note are required. Carrier failures do not qualify.'});
        const second=secondDeliveryFailure(order)!,at=dispatchTime(order);if(at===null)return res.status(409).json({success:false,error:'Verify actual dispatch history before cancellation.'});
        const updated=await orders.findOneAndUpdate({_id:order._id,status:order.status,updatedAt:order.updatedAt,'deliveryFailure.state':'reattempt_requested',delayedCancellation:{$exists:false},refundRequest:{$exists:false}},{$set:{'deliveryFailure.state':'customer_rejection_verified','deliveryFailure.secondEventAt':second.at,'deliveryFailure.verificationNote':note,'deliveryFailure.updatedAt':now,delayedCancellation:{kind:'failed_delivery',status:'Cancellation Approved',requestedAt:now,reviewDueAt:refundDeadline(now),shippedAt:new Date(at).toISOString(),reason:'Verified customer-side second delivery failure',decisionReason:note,rtoReference:s?.waybill},refundPending:order.payment?.paymentStatus==='Verified',updatedAt:now}},{returnDocument:'after'});
        if(!updated)return res.status(409).json({success:false,error:'Order changed; refresh.'});return res.json({success:true,order:updated});
      }
      if(action!=='reattempt'&&action!=='record-reattempt')return res.status(400).json({success:false,error:'Unknown action.'});
      const uncertain=action==='record-reattempt'&&['requesting_reattempt','needs_reconciliation'].includes(f?.state)&&!order.delayedCancellation&&!order.refundRequest&&!['Delivered','Cancelled','Undeliverable','Returning to Origin (RTO)'].includes(order.status);
      if(!canReattemptDelivery(order)&&!uncertain)return res.status(409).json({success:false,error:'A verified active delivery failure with no existing reattempt is required.'});
      const first=ndrFailureEvents(order).at(-1);if(!first&&!f)return res.status(409).json({success:false,error:'No verified failure event.'});
      if(action==='record-reattempt'){
        if(!note)return res.status(400).json({success:false,error:'Record evidence of the actual reattempt in Shadowfax360.'});
        const updated=await orders.findOneAndUpdate({_id:order._id,status:order.status,updatedAt:order.updatedAt},{$set:{deliveryFailure:{state:'reattempt_requested',firstEventAt:f?.firstEventAt||first!.at,firstCode:f?.firstCode||first!.code,reattemptAt:now,updatedAt:now,verificationNote:note},updatedAt:now}},{returnDocument:'after'});
        if(!updated)return res.status(409).json({success:false,error:'Order changed; refresh.'});return res.json({success:true,order:updated});
      }
      if(process.env.SHADOWFAX_NDR_ENABLED!=='true'||!useShadowfax()||s?.environment!==shadowfaxEnv()||!process.env.SHADOWFAX_API_TOKEN?.trim())return res.status(503).json({success:false,error:'NDR API disabled or environment mismatch. Use Shadowfax360 and record the verified reattempt manually.'});
      const lock=await orders.updateOne({_id:order._id,status:order.status,updatedAt:order.updatedAt,deliveryFailure:{$exists:false},delayedCancellation:{$exists:false}},{$set:{deliveryFailure:{state:'requesting_reattempt',firstEventAt:first!.at,firstCode:first!.code,updatedAt:now},updatedAt:now}});
      if(!lock.matchedCount)return res.status(409).json({success:false,error:'Reattempt already requested or order changed.'});
      try{
        const response=await shadowfaxRequest('/v3/clients/order_update/',{awb_number:s.waybill,status_update:{status:'reopen_ndr'}});
        if(response?.message!=='Request accepted.')throw Error('Unconfirmed reattempt');
        const updated=await orders.findOneAndUpdate({_id:order._id,'deliveryFailure.state':'requesting_reattempt'},{$set:{'deliveryFailure.state':'reattempt_requested','deliveryFailure.reattemptAt':now,'deliveryFailure.updatedAt':new Date().toISOString(),updatedAt:new Date().toISOString()}},{returnDocument:'after'});
        if(!updated)throw Error('Reconcile reattempt');return res.json({success:true,order:updated});
      }catch{await orders.updateOne({_id:order._id,'deliveryFailure.state':'requesting_reattempt'},{$set:{'deliveryFailure.state':'needs_reconciliation','deliveryFailure.updatedAt':new Date().toISOString(),updatedAt:new Date().toISOString()}});return res.status(502).json({success:false,error:'Reattempt outcome uncertain. Verify the original AWB in Shadowfax360 before any retry.'});}
    }catch{return res.status(503).json({success:false,error:'Failed delivery action unavailable.'});}
  });
  app.post('/api/customers/orders/:id/delayed-cancellation',requireClientHeader,async(req,res)=>{
    const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);
    if(!allowLoginAttempt('delay-cancel:'+auth.email,10))return res.sendStatus(429);
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),filter={id:req.params.id,...await accountOrderFilter(db,auth.email)},order=await orders.findOne(filter);
      if(!order||!canRequestDelayedCancellation(order))return res.status(409).json({success:false,error:'Not eligible for the standard delayed cancellation window. Contact mail@jamebouquets.in for assistance, including earlier statutory claims.'});
      if(req.body?.payout){const payout=normalizeRefundPayout(req.body.payout);if(!payout)return res.status(400).json({success:false,error:'Enter valid payout details.'});const updated=await mongoRefundWithPayout(auth.email,req.params.id,payout,'delay',String(req.body?.reason||'Delayed delivery').trim().slice(0,500));if(!updated)return res.status(409).json({success:false,error:'Order changed. Refresh and retry.'});return res.json({success:true,order:updated});}
      const now=new Date().toISOString();const updated=await orders.findOneAndUpdate({_id:order._id,status:order.status,updatedAt:order.updatedAt,delayedCancellation:{$exists:false},refundRequest:{$exists:false}},{$set:{delayedCancellation:{status:'Cancellation Requested',requestedAt:now,reviewDueAt:refundDeadline(now),shippedAt:new Date(dispatchTime(order)!).toISOString(),reason:String(req.body?.reason||'Delayed delivery').trim().slice(0,500)},updatedAt:now}},{returnDocument:'after'});
      if(!updated)return res.status(409).json({success:false,error:'Order changed. Refresh and retry.'});return res.json({success:true,order:updated});
    }catch{return res.status(503).json({success:false,error:'Delayed cancellation unavailable.'});}
  });
  app.patch('/api/admin/orders/:id/delayed-cancellation',requireOwner,requireClientHeader,async(req,res)=>{
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),order=await orders.findOne({id:req.params.id}),claim=order?.delayedCancellation;if(!order||!claim)return res.sendStatus(404);
      const status=String(req.body?.status||''),now=new Date().toISOString(),note=String(req.body?.decisionReason||'').trim().slice(0,500),rto=String(req.body?.rtoReference||'').trim().slice(0,100),ref=String(req.body?.transactionRef||'').trim().slice(0,100),method=req.body?.method;
      if(!(DELAYED_CANCEL_NEXT[claim.status as keyof typeof DELAYED_CANCEL_NEXT] as readonly string[]|undefined)?.includes(status))return res.status(409).json({success:false,error:'Invalid delayed cancellation transition.'});
      if(order.status==='Delivered'&&status!=='Cancellation Rejected')return res.status(409).json({success:false,error:'Order has been delivered. Review the request and direct the customer to the appropriate refund procedure.'});
      const fields:any={'delayedCancellation.status':status,'delayedCancellation.updatedAt':now,updatedAt:now};
      if(['Cancellation Rejected','Return to Origin Requested','Return in Transit','Return Received','Parcel Lost','Refund Failed'].includes(status)&&!note)return res.status(400).json({success:false,error:'Record the verified courier event or decision reason.'});
      if(note)fields['delayedCancellation.decisionReason']=note;
      if(status==='Cancellation Approved'){fields.refundPending=order.payment?.paymentStatus==='Verified';}
      if(status==='Cancellation Rejected'){fields.refundPending=false;}
      if(['Return to Origin Requested','Return in Transit'].includes(status)){const reference=rto||claim.rtoReference||order.courierShipment?.waybill;if(!reference)return res.status(400).json({success:false,error:'Enter verified return or original AWB reference.'});fields['delayedCancellation.rtoReference']=reference;}
      if(['Return Received','Parcel Lost'].includes(status)){fields[status==='Return Received'?'delayedCancellation.returnReceivedAt':'delayedCancellation.lostAt']=now;fields['delayedCancellation.refundDueAt']=refundDeadline(now);if(order.payment?.paymentStatus==='Verified'){const amount=refundTotal(order);if(!Number.isFinite(amount)||amount<=0)return res.status(409).json({success:false,error:'Check verified payment amount.'});fields['delayedCancellation.amount']=amount;fields.refundPending=true;}else if(order.payment?.method==='COD'&&order.payment?.paymentStatus==='Pending on Delivery'){fields['delayedCancellation.amount']=0;}else return res.status(409).json({success:false,error:'Reconcile payment before resolving this order.'});}
      if(status==='Refund Initiated'||status==='Refund Completed'){if(claim.paymentReviewRequired||!matchesApprovedRefund(order,claim.amount))return res.status(409).json({success:false,error:'Verify payment and approved refund amount.'});fields.paymentProgress=status==='Refund Completed'?'Refunded':'Refund Initiated';}
      if(status==='Refund Initiated'||status==='Refund Completed'){const payout=await readPrivatePayout(db,order);if(!payout||payout.method!==method||req.body?.recipientVerified!==true||req.body?.payoutVersion!==order.refundPayout?.version)return res.status(409).json({success:false,error:'Review and confirm the customer’s current payout details first.'});if(status==='Refund Completed'){const transferredAt=validateRefundCompletion(req.body,claim.amount,payout.method);if(!transferredAt)return res.status(400).json({success:false,error:'Enter the actual transfer amount, reference, date and matching method.'});fields['delayedCancellation.transactionRef']=ref;fields['delayedCancellation.method']=method;fields['delayedCancellation.transferredAt']=transferredAt;fields['payment.paymentStatus']='Refunded';}}
      if(status==='Cancelled - No Payment'&&(order.payment?.method!=='COD'||order.payment?.paymentStatus!=='Pending on Delivery'))return res.status(409).json({success:false,error:'Only unpaid COD orders may be closed without refund.'});
      if(['Refund Completed','Cancelled - No Payment'].includes(status)){fields.status='Cancelled';fields.cancelledAt=now;fields.cancelledBy='admin';fields.cancellationReason=claim.lostAt?'Carrier confirmed parcel loss':claim.kind==='failed_delivery'?'Verified customer-side delivery failure':'Delayed delivery';fields.refundPending=false;}
      const updated=await orders.findOneAndUpdate({_id:order._id,status:order.status,'delayedCancellation.status':claim.status,updatedAt:order.updatedAt},{$set:fields,...orderMailAdd(status==='Refund Completed'?'refund_completed':undefined,fields.status==='Cancelled'?'cancelled':undefined)},{returnDocument:'after'});if(!updated)return res.status(409).json({success:false,error:'Order changed. Refresh and retry.'});if(status==='Refund Completed'||status==='Cancelled - No Payment')await erasePrivatePayout(db,order).catch(()=>console.warn('Refund payout cleanup requires retry'));return res.json({success:true,order:updated});
    }catch{return res.status(503).json({success:false,error:'Could not update delayed cancellation.'});}
  });
  app.post('/api/customers/orders/:id/refund',requireClientHeader,async(req,res)=>{
    const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);
    if(!allowLoginAttempt('refund:'+auth.email,10))return res.sendStatus(429);
    const reason=String(req.body?.reason||''),details=String(req.body?.details||'').trim().slice(0,1000);
    if(!['Damaged or defective','Wrong item','Missing item','Not as described','Other concern'].includes(reason)||!details)return res.status(400).json({success:false,error:'Choose a reason and describe the issue.'});
    const payout=normalizeRefundPayout(req.body?.payout);if(!payout)return res.status(400).json({success:false,error:'Choose UPI or bank transfer and enter confirmed payout details.'});
    try{const order=await mongoRefundWithPayout(auth.email,req.params.id,payout,'claim',reason,details);
      if(!order)return res.status(409).json({success:false,error:'Claim already exists or order is not eligible. Contact mail@jamebouquets.in for assistance.'});return res.json({success:true,order});
    }catch{return res.status(503).json({success:false,error:'Could not submit refund request.'});}
  });
  app.post('/api/customers/orders/:id/refund/payout',requireClientHeader,async(req,res)=>{
    const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);if(!allowLoginAttempt('refund-payout:'+auth.email,10))return res.sendStatus(429);
    const payout=normalizeRefundPayout(req.body?.payout);if(!payout)return res.status(400).json({success:false,error:'Enter valid confirmed payout details.'});
    try{const order=await mongoRefundWithPayout(auth.email,req.params.id,payout,'update');if(!order)return res.status(409).json({success:false,error:'Payout details cannot be changed at this stage. Contact support.'});res.set('Cache-Control','no-store');return res.json({success:true,order});}catch{return res.status(503).json({success:false,error:'Could not save payout details securely. Contact support.'});}
  });
  app.get('/api/admin/orders/:id/refund/payout',requireOwner,requireClientHeader,async(req,res)=>{
    res.set('Cache-Control','no-store');try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const order=await db.collection('orders').findOne({id:req.params.id}),claim=order?.refundRequest||order?.delayedCancellation;
      if(!order||!claim||['Refund Completed','Cancelled - No Payment','Claim Rejected','Cancellation Rejected'].includes(claim.status)||!order.refundPayout)return res.sendStatus(404);
      const payout=await readPrivatePayout(db,order);if(!payout)return res.sendStatus(404);await db.collection('admin_audit').insertOne({action:'refund_payout_view',targetId:order.id,actor:ADMIN_EMAIL,at:new Date().toISOString()});return res.json({success:true,payout});
    }catch{return res.status(503).json({success:false,error:'Payout details unavailable.'});}
  });
  app.post('/api/customers/orders/:id/refund/evidence',requireClientHeader,async(req,res)=>{
    const auth=await getCustomerAuth(req);if(!auth?.email)return res.sendStatus(401);
    if(!allowLoginAttempt('refund-evidence:'+auth.email,8))return res.sendStatus(429);
    const value=typeof req.body?.evidence==='string'?req.body.evidence:'';
    const match=/^data:(image\/(?:jpeg|png|webp)|video\/(?:mp4|webm));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if(!match||match[2].length>Math.ceil(5*1024*1024/3)*4)return res.status(400).json({success:false,error:'Upload a supported image or video up to 5 MB.'});
    const bytes=Buffer.from(match[2],'base64'),mime=match[1];
    const signature=mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216:mime==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mime==='image/webp'?bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP':mime==='video/mp4'?bytes.toString('ascii',4,8)==='ftyp':bytes.subarray(0,4).equals(Buffer.from([26,69,223,163]));
    if(!signature||bytes.length>5*1024*1024)return res.status(400).json({success:false,error:'Invalid or oversized evidence file.'});
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders');const filter={id:req.params.id,...await accountOrderFilter(db,auth.email),'refundRequest.status':{$in:['Refund Requested','Under Verification']}};
      const order=await orders.findOne(filter);if(!order)return res.sendStatus(404);
      await db.collection('refund_evidence').updateOne({orderId:order.id,claimAt:order.refundRequest.requestedAt},{$set:{mime,base64:match[2],uploadedAt:new Date().toISOString()}},{upsert:true});
      const updated=await orders.findOneAndUpdate(filter,{$set:{'refundRequest.evidenceReceived':true,updatedAt:new Date().toISOString()}},{returnDocument:'after'});if(!updated)return res.status(409).json({success:false,error:'Claim changed; contact support.'});return res.json({success:true,order:updated});
    }catch{return res.status(503).json({success:false,error:'Evidence upload failed.'});}
  });
  app.get('/api/admin/orders/:id/refund/evidence',requireOwner,requireClientHeader,async(req,res)=>{
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const order=await db.collection('orders').findOne({id:req.params.id});if(!order?.refundRequest)return res.sendStatus(404);const row=await db.collection('refund_evidence').findOne({orderId:order.id,claimAt:order.refundRequest.requestedAt});if(!row)return res.sendStatus(404);res.set({'Content-Type':row.mime,'Content-Disposition':'attachment; filename="refund-evidence"','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});return res.send(Buffer.from(row.base64,'base64'));}catch{return res.sendStatus(503);}
  });
  // Reverse shipments are independent of the original forward AWB.
  app.post('/api/admin/orders/:id/refund/reverse-pickup',requireOwner,requireClientHeader,async(req,res)=>{
    if(req.body?.confirmBooking!==true)return res.status(400).json({success:false,error:'Confirm the chargeable booking.'});
    if(process.env.SHADOWFAX_REVERSE_ENABLED!=='true'||!useShadowfax())return res.status(503).json({success:false,error:'Reverse booking is disabled. Configure SHADOWFAX_REVERSE_ENABLED after staging testing.'});
    try{
      const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),order=await orders.findOne({id:req.params.id});const claim=order?.refundRequest;
      if(!order||!claim||claim.kind==='pre_dispatch'||claim.status!=='Refund Approved'||claim.returnWaybill||claim.reverseBookingState)return res.status(409).json({success:false,error:'Claim is not eligible or a booking already exists. Reconcile in Shadowfax360 before retrying.'});
      if(order.courierShipment?.provider!=='shadowfax'||order.courierShipment.environment!==shadowfaxEnv())return res.status(409).json({success:false,error:'Original shipment provider or environment does not match. Book manually after verification.'});
      const customer=order.customer, seller={return_type:'seller',name:process.env.SHADOWFAX_PICKUP_NAME?.trim()||'Jame Bouquets',contact:process.env.SHADOWFAX_PICKUP_PHONE?.trim()||'',address:process.env.SHADOWFAX_PICKUP_ADDRESS?.trim()||'',city:process.env.SHADOWFAX_PICKUP_CITY?.trim()||'Berhampore',pincode:Number(shadowfaxOrigin())};
      const phone=(s:unknown)=>/^\+?[0-9]{10,13}$/.test(String(s||''));
      if(!customer?.fullName||!customer.deliveryAddress||!customer.city||!phone(customer.phone)||!/^[1-9][0-9]{5}$/.test(String(customer.pincode))||!seller.address||!phone(seller.contact))return res.status(400).json({success:false,error:'Verify pickup and seller address/contact details first.'});
      const items=Array.isArray(order.items)?order.items:[],parcel=order.courierShipment.parcel;
      if(!items.length||items.some((i:any)=>!i.bouquet?.title||!Number.isFinite(i.bouquet.price)||i.bouquet.price<0||!Number.isSafeInteger(i.quantity)||i.quantity<1)||!validParcel(parcel))return res.status(400).json({success:false,error:'Item details or original parcel measurements unavailable. Book manually.'});
      const price=items.reduce((n:number,i:any)=>n+i.bouquet.price*i.quantity,0);if(price>=50000||!Number.isFinite(order.totalAmount)||order.totalAmount<=0)return res.status(400).json({success:false,error:'High-value or invalid order: manual booking required.'});
      const clientId='JB-RET-'+String(order.id).slice(0,100);
      const now=new Date().toISOString();
      const lock=await orders.updateOne({_id:order._id,'refundRequest.status':'Refund Approved','refundRequest.returnWaybill':{$exists:false},'refundRequest.reverseBookingState':{$exists:false},updatedAt:order.updatedAt},{$set:{'refundRequest.reverseBookingState':'booking','refundRequest.reverseClientId':clientId,'refundRequest.reverseEnvironment':shadowfaxEnv(),updatedAt:now}});
      if(!lock.matchedCount)return res.status(409).json({success:false,error:'Claim changed or booking already attempted.'});
      try{
        const raw=await shadowfaxRequest('/v1/clients/pickup/orders/',{customer_details:{name:customer.fullName,contact:customer.phone,address:customer.deliveryAddress,city:customer.city,pincode:Number(customer.pincode)},return_details:seller,order_details:{client_order_id:clientId,price,total_amount:order.totalAmount,actual_weight:parcel.parcelWeightGrams/1000,volumetric_weight:parcel.parcelLengthCm*parcel.parcelWidthCm*parcel.parcelHeightCm/5000},sku_details:items.map((i:any)=>({sku_name:String(i.bouquet.title).slice(0,200),price:i.bouquet.price,return_reason:String(claim.reason).slice(0,200),qc_required:false,additional_details:{quantity_value:i.quantity,quantity_unit:'pcs'}}))});
        const record=raw?.message==='Success'?raw.data:raw;const awb=String(record?.awb_number||record?.client_request_id||'');
        if(!/^[A-Za-z0-9_-]{1,100}$/.test(awb)||String(record?.client_order_id||record?.client_order_number||'')!==clientId)throw Error('Unconfirmed reverse booking');
        const updated=await orders.findOneAndUpdate({_id:order._id,'refundRequest.reverseBookingState':'booking','refundRequest.status':'Refund Approved'},{$set:{'refundRequest.reverseBookingState':'booked','refundRequest.returnWaybill':awb,'refundRequest.status':'Reverse Pickup Requested','refundRequest.updatedAt':new Date().toISOString(),updatedAt:new Date().toISOString()}},{returnDocument:'after'});
        if(!updated)throw Error('Booking reconciliation required');return res.json({success:true,order:updated});
      }catch{await orders.updateOne({_id:order._id,'refundRequest.reverseBookingState':'booking'},{$set:{'refundRequest.reverseBookingState':'needs_reconciliation',updatedAt:new Date().toISOString()}});return res.status(502).json({success:false,error:'Booking outcome uncertain. Check Shadowfax360 using return reference '+clientId+'. Do not create another booking blindly.'});}
    }catch{return res.status(503).json({success:false,error:'Reverse booking unavailable.'});}
  });
  app.post('/api/admin/orders/:id/refund/reverse-track',requireOwner,requireClientHeader,async(req,res)=>{
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),order=await orders.findOne({id:req.params.id}),claim=order?.refundRequest;
      if(!order||!claim?.returnWaybill||claim.reverseEnvironment!==shadowfaxEnv()||!claim.reverseClientId)return res.status(409).json({success:false,error:'No verified API reverse booking in this environment.'});
      const raw=await shadowfaxRequest('/v4/clients/requests/'+encodeURIComponent(claim.returnWaybill));
      if(raw?.request_type!=='pickup'||String(raw.client_request_id)!==claim.returnWaybill||String(raw.client_order_number)!==claim.reverseClientId)return res.status(502).json({success:false,error:'Reverse tracking identity mismatch.'});
      const event=Date.parse(raw.status_last_updated_at||''),now=new Date().toISOString();if(!Number.isFinite(event)||event>Date.now()+300000||event<Date.parse(claim.reverseTrackingAt||claim.approvedAt||claim.requestedAt))return res.status(409).json({success:false,error:'Missing or stale carrier event.'});
      const status=String(raw.status||'').slice(0,100),fields:any={'refundRequest.reverseTrackingStatus':status,'refundRequest.reverseTrackingAt':new Date(event).toISOString(),updatedAt:now};
      const collected=['Picked','Received','Bag In Transit','Returned To Client','In Transit for RTS','In Transit for RTO'].includes(status);
      if(collected&&['Reverse Pickup Requested','Pickup Failed','Return Picked Up','Return in Transit','Return Received'].includes(claim.status)){
        const history=Array.isArray(raw.pickup_request_state_histories)?raw.pickup_request_state_histories:[];const times=history.filter((h:any)=>h.state==='Picked').map((h:any)=>Date.parse(h.created_at)).filter((t:number)=>Number.isFinite(t)&&t<=event&&t>=Date.parse(claim.approvedAt||claim.requestedAt));
        if(!claim.pickedUpAt&&(status==='Picked'||times.length)){const at=new Date(times.length?Math.min(...times):event).toISOString();fields['refundRequest.pickedUpAt']=at;fields['refundRequest.refundDueAt']=refundDeadline(at);}
        if(status==='Returned To Client'){fields['refundRequest.status']='Return Received';fields['refundRequest.returnReceivedAt']=new Date(event).toISOString();if(!claim.refundDueAt&&!fields['refundRequest.refundDueAt'])fields['refundRequest.refundDueAt']=refundDeadline(new Date(event).toISOString());}
        else if(claim.status!=='Return Received'&&(claim.pickedUpAt||fields['refundRequest.pickedUpAt']))fields['refundRequest.status']=status==='Picked'&&claim.status!=='Return in Transit'?'Return Picked Up':'Return in Transit';
      }
      const updated=await orders.findOneAndUpdate({_id:order._id,updatedAt:order.updatedAt},{$set:fields},{returnDocument:'after'});if(!updated)return res.status(409).json({success:false,error:'Claim changed. Refresh again.'});return res.json({success:true,order:updated});
    }catch{return res.status(502).json({success:false,error:'Reverse tracking unavailable. Check Shadowfax360.'});}
  });
  app.patch('/api/admin/orders/:id/refund',requireOwner,requireClientHeader,async(req,res)=>{
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),order=await orders.findOne({id:req.params.id});if(!order?.refundRequest)return res.sendStatus(404);
      const claim=order.refundRequest,status=String(req.body?.status||''),now=new Date().toISOString();
      if(!(refundNext(claim) as readonly string[]).includes(status))return res.status(409).json({success:false,error:'Invalid refund status transition.'});
      const note=String(req.body?.decisionReason||'').trim().slice(0,500),waybill=String(req.body?.returnWaybill||'').trim().slice(0,100),ref=String(req.body?.transactionRef||'').trim().slice(0,100),method=req.body?.method;
      const fields:any={'refundRequest.status':status,'refundRequest.updatedAt':now,updatedAt:now,refundPending:status!=='Claim Rejected'&&status!=='Refund Completed'};
      if(['Claim Rejected','Pickup Failed','Refund Failed'].includes(status)&&!note)return res.status(400).json({success:false,error:'Record the reason before rejecting or marking a failure.'});
      if(note)fields['refundRequest.decisionReason']=note;
      if(status==='Under Verification'&&claim.status==='Claim Rejected')fields['refundRequest.reviewDueAt']=refundDeadline(now);
      if(status==='Refund Approved'){const amount=refundTotal(order);if(!matchesApprovedRefund(order,amount))return res.status(409).json({success:false,error:'Invalid paid amount; contact support.'});fields['refundRequest.amount']=amount;fields['refundRequest.approvedAt']=now;fields['refundRequest.pickupDueAt']=refundDeadline(now);}
      if(status==='Reverse Pickup Requested'){if(claim.reverseBookingState==='booking')return res.status(409).json({success:false,error:'Booking in progress; verify with Shadowfax before recording a reference.'});if(!waybill&&!claim.returnWaybill)return res.status(400).json({success:false,error:'Book reverse pickup and enter its reference first.'});fields['refundRequest.returnWaybill']=waybill||claim.returnWaybill;}
      if(status==='Return Picked Up'){fields['refundRequest.pickedUpAt']=now;fields['refundRequest.refundDueAt']=refundDeadline(now);}
      if(status==='Return Received'){fields['refundRequest.returnReceivedAt']=now;}
      if(status==='Refund Initiated'||status==='Refund Completed'){if(claim.kind==='pre_dispatch'&&(order.status!=='Cancelled'||order.courierShipment||!Number.isFinite(claim.amount)||claim.amount<=0))return res.status(409).json({success:false,error:'Reconcile cancelled order before refund.'});if(!matchesApprovedRefund(order,claim.amount))return res.status(409).json({success:false,error:'Reconcile the approved refund with the verified payment before recording a transfer.'});fields.paymentProgress=status==='Refund Completed'?'Refunded':'Refund Initiated';}
      if(status==='Refund Initiated'||status==='Refund Completed'){const payout=await readPrivatePayout(db,order);if(!payout||payout.method!==method||req.body?.recipientVerified!==true||req.body?.payoutVersion!==order.refundPayout?.version)return res.status(409).json({success:false,error:'Review and confirm the customer’s current payout details first.'});if(status==='Refund Completed'){const transferredAt=validateRefundCompletion(req.body,claim.amount,payout.method);if(!transferredAt)return res.status(400).json({success:false,error:'Enter the actual transfer amount, reference, date and matching method.'});fields['refundRequest.transactionRef']=ref;fields['refundRequest.method']=method;fields['refundRequest.transferredAt']=transferredAt;fields['payment.paymentStatus']='Refunded';}}
      const updated=await orders.findOneAndUpdate({_id:order._id,'refundRequest.status':claim.status,updatedAt:order.updatedAt},{$set:fields,...orderMailAdd(status==='Refund Completed'?'refund_completed':undefined)},{returnDocument:'after'});if(!updated)return res.status(409).json({success:false,error:'Order changed. Refresh and retry.'});if(status==='Refund Completed'||status==='Cancelled - No Payment')await erasePrivatePayout(db,order).catch(()=>console.warn('Refund payout cleanup requires retry'));return res.json({success:true,order:updated});
    }catch{return res.status(503).json({success:false,error:'Could not update refund progress.'});}
  });
  app.patch('/api/admin/orders/:id/progress',requireOwner,requireClientHeader,async(req,res)=>{
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),order=await orders.findOne({id:req.params.id});if(!order)return res.sendStatus(404);
      const kind=req.body?.kind,status=String(req.body?.status||''),now=new Date().toISOString();let fields:any={updatedAt:now};
      if(kind==='exchange'&&EXCHANGE_STATUSES.some(s=>s===status)&&order.status==='Delivered'&&order.exchangeRequest){fields['exchangeRequest.status']=status;fields['exchangeRequest.updatedAt']=now;}
      else if(kind==='payment'&&PAYMENT_PROGRESS.some(s=>s===status)){
        if(status==='Refund Initiated'||status==='Refunded'){if(order.courierShipment?.trackingCode==='lost'||order.refundRequest||delayedCancellationOpen(order))return res.status(409).json({success:false,error:'Use refund management to record this claim.'});if(order.payment?.paymentStatus!=='Verified'&&order.payment?.paymentStatus!=='Refunded'&&!order.refundPending)return res.status(409).json({success:false,error:'No verified payment to refund.'});fields.refundPending=status!=='Refunded';if(status==='Refunded')fields['payment.paymentStatus']='Refunded';}
        else if(order.payment?.paymentStatus==='Verified'||order.payment?.paymentStatus==='Refunded')return res.status(409).json({success:false,error:'Payment already verified or refunded.'});
        fields.paymentProgress=status;
      }else return res.status(400).json({success:false,error:'Invalid progress update.'});
      const updated=await orders.findOneAndUpdate({_id:order._id,status:order.status,updatedAt:order.updatedAt},{$set:fields},{returnDocument:'after'});if(!updated)return res.status(409).json({success:false,error:'Order changed. Refresh and retry.'});return res.json({success:true,order:updated});
    }catch{return res.status(503).json({success:false,error:'Could not update progress.'});}
  });
  app.delete('/api/admin/orders/:id',requireOwner,requireClientHeader,async(req,res)=>{
    if(req.body?.confirmation!=='DELETE ORDER')return res.status(400).json({success:false,error:'Type DELETE ORDER exactly.'});
    try{
      const ok=await mongoDeleteSafeOrder(req.params.id,ADMIN_EMAIL,req.body?.testOnly===true);
      if(!ok)return res.status(409).json({success:false,error:'For a simulated order with no real payment or shipment, select Delete test order. Otherwise settle any real payment, refund and courier obligations before deletion.'});
      const warnings:string[]=[];
      if(process.env.GOOGLE_ORDERS_SHEET_ID||process.env.GOOGLE_USERS_SHEET_ID){
        try{const orders=await mongoGetOrders();if(!orders)throw Error('Orders unavailable');if(process.env.GOOGLE_ORDERS_SHEET_ID)await syncGoogleSheets('orders',[],orders);if(process.env.GOOGLE_USERS_SHEET_ID){const customers=await mongoGetCustomers();if(!customers)throw Error('Customers unavailable');await syncGoogleSheets('users',customers,orders);}}catch{warnings.push('Order deleted. Google Sheets sync failed; resync in Admin.');}
      }
      return res.json({success:true,warning:warnings.join(' ')||undefined});
    }catch{return res.status(503).json({success:false,error:'Deletion unavailable.'});}
  });
  app.patch('/api/orders/:id/status', requireOwner, requireClientHeader, async (req, res) => {
    try {
      const allowed = new Set<string>(FULFILMENT_STATUSES);
      const status = String(req.body?.status || '');
      if (!allowed.has(status)) return res.status(400).json({ success: false, error: 'Invalid order status.' });
      const database=await getMongoDb();if(!database)return res.status(503).json({success:false,error:'Database unavailable.'});
      const orders=database.collection('orders'),order=await orders.findOne({id:req.params.id});
      if(!order)return res.status(404).json({success:false,error:'Order not found.'});
      if(status===order.status)return res.json({success:true,connected:true,order});
      if(!canSetManualStatus(order,status))return res.status(409).json({success:false,error:'Invalid order step. Review the current status and payment first.'});
      if(order.courierShipment?.trackingCode==='lost'&&status!==order.status)return res.status(409).json({success:false,error:'Use confirmed parcel-loss management instead of changing shipment status.'});
      if(order.status==='Cancelled'&&status!=='Cancelled')return res.status(409).json({success:false,error:'Cancelled orders cannot be reopened. Create a new order.'});
      if(status==='Cancelled'&&order.status!=='Cancelled'){const cancelled=await mongoCancelOrder(order.id,null,'Cancelled by administrator',ADMIN_EMAIL);if(!cancelled)return res.status(409).json({success:false,error:'Reconcile shipment before cancelling.'});return res.json({success:true,connected:true,order:cancelled});}
      if(status==='Order Placed'&&order.orderType==='Custom'&&order.payment?.paymentStatus!=='Verified')return res.status(409).json({success:false,error:'Custom orders must be prepaid and marked Paid before they are placed.'});

      if(order.orderType!=='Custom'&&order.payment?.expiresAt&&order.payment.paymentStatus!=='Verified'&&['Confirmed','Pending','In Preparation','Ready for Ship','Shipped','In Transit','Out for Delivery','Delivered'].includes(status))return res.status(409).json({error:'Verify prepaid payment first.'});
      if(status==='Confirmed'&&order.orderType==='Custom'&&!order.customDetails?.finalPrice)return res.status(409).json({success:false,error:'Set the final custom price before confirming the order.'});
      if(status==='Ready for Ship'){
        if(order.status==='Ready for Ship')return res.json({success:true,connected:true,order});
        if(!PREPARATION_STATUSES.includes(order.status))return res.status(409).json({success:false,error:'Only active orders can be prepared for shipping.'});
        if(order.payment?.method!=='COD'&&order.payment?.paymentStatus!=='Verified')return res.status(409).json({success:false,error:'Mark prepaid payment as Paid first.'});
        if(!order.shippingEstimate?.localDelivery&&!localShipping(String(order.customer?.pincode||'')))return res.status(409).json({success:false,error:'Use the Ready for Ship shipment confirmation to request courier pickup.'});
        const result=await orders.updateOne({id:order.id,status:order.status,updatedAt:order.updatedAt,courierShipment:{$exists:false},'payment.method':order.payment.method,'payment.paymentStatus':order.payment.paymentStatus},{$set:{status,updatedAt:new Date().toISOString()}});
        if(!result.matchedCount)return res.status(409).json({success:false,error:'Order changed. Refresh before retrying.'});
        return res.json({success:true,connected:true,order:await orders.findOne({id:order.id})});
      }
      if(order.status==='Delivered'&&status!=='Delivered')return res.status(409).json({success:false,error:'Delivered orders cannot be reopened; use exchange management.'});
      // Do not mark an order cancelled/reopened while a courier shipment is active or uncertain.
      if(order.courierShipment&&status!==order.status&&(!SHIPPING_STATUSES.includes(status)||!order.courierShipment.waybill||order.courierShipment.state!=='pickup_requested'))return res.status(409).json({success:false,error:'Reconcile the courier shipment in its portal before changing this order status.'});
      const updatedResult=await orders.updateOne({id:order.id,status:order.status,updatedAt:order.updatedAt,...(order.courierShipment?{'courierShipment.state':order.courierShipment.state}:{courierShipment:{$exists:false}})},{$set:{status,updatedAt:new Date().toISOString(),...(status==='Shipped'&&!order.shippedAt?{shippedAt:new Date().toISOString()}:{}),...(status==='Delivered'&&order.status!=='Delivered'?{deliveredAt:new Date().toISOString()}:{})},...orderMailAdd(statusMailEvent(order,status))});
      if(!updatedResult.matchedCount)return res.status(409).json({success:false,error:'Order changed. Refresh before retrying.'});
      const updated=await orders.findOne({id:order.id});
      if (!updated) return res.status(404).json({ success: false, error: 'Order not found.' });
      return res.json({ success: true, connected: true, order: updated });
    } catch (err: any) { return res.status(500).json({ success: false, error: 'Request failed. Please try again.' }); }
  });


  // Durable order outbox: the event is recorded atomically with the order transition.
  // A timeout may mean the provider accepted the message, so never blindly retry it.
  let orderMailBusy=false;
  async function drainOrderMail(){
    if(orderMailBusy||!AGENTMAIL_API_KEY||!AGENTMAIL_ORDERS_INBOX_ID)return;
    orderMailBusy=true;
    try{const db=await getMongoDb();if(!db)return;const orders=db.collection('orders');
      const pending=ORDER_MAIL_EVENTS.map(event=>({orderMailEvents:event,['orderMailState.'+event]:{$exists:false}}));
      const batch=await orders.find({$or:pending}).sort({updatedAt:1}).limit(10).toArray();
      if(!batch.length)return;
      const branding=await mongoGetSettings();
      for(const order of batch){
        for(const event of ORDER_MAIL_EVENTS){
          if(!order.orderMailEvents?.includes(event)||order.orderMailState?.[event])continue;
          const key='orderMailState.'+event;
          const at=new Date().toISOString();
          const lock=await orders.updateOne({_id:order._id,orderMailEvents:event,[key]:{$exists:false}},{$set:{[key]:{state:'sending',attemptedAt:at}}});if(!lock.modifiedCount)continue;
          const recipient=String(order.authenticatedCustomer?order.customerEmail:order.customer?.email||order.customerEmail||'').trim();
          let state='sent';
          try{if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))state='skipped';else await sendEmailWithAgentMail({to:recipient,channel:'orders',replyTo:'mail@jamebouquets.in',...orderStatusEmail(order,event,branding?.logoUrl)});}
          catch(e:any){state=e?.httpStatus>=400&&e.httpStatus<500?'failed':'uncertain';}
          await orders.updateOne({_id:order._id,[key+'.state']:'sending'},{$set:{[key]:{state,attemptedAt:at,...(state==='sent'?{sentAt:new Date().toISOString()}:{})}}});
        }
      }
    }catch{console.warn('Order email outbox processing failed');}finally{orderMailBusy=false;}
  }
  app.post('/api/admin/orders/:id/retry-email',requireOwner,requireClientHeader,async(req,res)=>{
    const event=req.body?.event as OrderMailEvent;if(!ORDER_MAIL_EVENTS.includes(event))return res.status(400).json({success:false,error:'Unknown email event.'});
    try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const orders=db.collection('orders'),key='orderMailState.'+event;
      const updated=await orders.findOneAndUpdate({id:req.params.id,orderMailEvents:event,[key+'.state']:'failed'},{$unset:{[key]:''}},{returnDocument:'after'});if(!updated)return res.status(409).json({success:false,error:'Only definitively failed emails can be retried. Check the provider inbox for uncertain deliveries.'});return res.json({success:true,order:updated});
    }catch{return res.status(503).json({success:false,error:'Unable to retry email.'});}
  });

  // 6. Settings Endpoints
  app.get('/api/settings', async (req, res) => {
    try {
      const settings = await mongoGetSettings();
      // Translate old business-name defaults without overwriting intentional custom names.
      const legacyName = /^(jerry(?:'s|s)? garden|jericasgarden)$/i;
      const displaySettings = settings
        ? { ...settings, ownerEmail:'mail@jamebouquets.in',address:'Berhampore, Murshidabad, West Bengal', codHandlingCharge:Number.isInteger(Number(settings.codHandlingCharge))&&Number(settings.codHandlingCharge)>=0?Number(settings.codHandlingCharge):0, preparationDays:preparationDaysFor(settings),standardDeliveryEnabled:settings.standardDeliveryEnabled!==false,expressDeliveryEnabled:settings.expressDeliveryEnabled!==false,customPricing:sanitizeCustomPricing(settings.customPricing||DEFAULT_CUSTOM_PRICING),customSizeFlowers: customSizeMap(settings.customSizeFlowers), storeName: legacyName.test(String(settings.storeName || '').trim())
            ? 'Jame Bouquets' : (settings.storeName || 'Jame Bouquets') }
        : null;
      if(displaySettings&&!await getOwnerAuth(req)){delete displaySettings.prepaidQrUrl;}
      res.set('Cache-Control','no-store');return res.json({ success: true, connected: settings !== null, settings: displaySettings });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: 'Request failed. Please try again.' });
    }
  });

  app.post('/api/settings', requireOwner, requireClientHeader, async (req, res) => {
    try {
      const settings = req.body || {};
      const storeName = String(settings.storeName || '').trim();
      const logoUrl = String(settings.logoUrl || '').trim();
      if (storeName.length < 2 || storeName.length > 60) {
        return res.status(400).json({ success: false, error: 'Business name must contain 2 to 60 characters.' });
      }
      if (logoUrl && (logoUrl.length > 1000 || !/^https:\/\/res\.cloudinary\.com\//i.test(logoUrl))) {
        return res.status(400).json({ success: false, error: 'The logo must be a secure Cloudinary image.' });
      }
      if (!validateCustomSizeFlowers(settings.customSizeFlowers)) {
        return res.status(400).json({ success: false, error: 'Set four increasing custom bouquet flower counts (25–100, multiples of five).' });
      }
      const threshold = Number(settings.freeDeliveryThreshold ?? 0);
      if (!Number.isInteger(threshold) || threshold < 0 || threshold > 1000000)
        return res.status(400).json({ success: false, error: 'Free delivery threshold must be a whole number from 0 to 1000000.' });
      const existing = await mongoGetSettings();
      const codHandlingCharge=Number(settings.codHandlingCharge??existing?.codHandlingCharge??0);
      if(!Number.isInteger(codHandlingCharge)||codHandlingCharge<0||codHandlingCharge>10000)return res.status(400).json({success:false,error:'COD handling charge must be a whole number from 0 to 10000.'});
      const preparationDays=settings.preparationDays??preparationDaysFor(existing);
      const standardDeliveryEnabled=settings.standardDeliveryEnabled??(existing?.standardDeliveryEnabled!==false);
      const expressDeliveryEnabled=settings.expressDeliveryEnabled??(existing?.expressDeliveryEnabled!==false);
      if(!Number.isInteger(preparationDays)||preparationDays<0||preparationDays>30||typeof standardDeliveryEnabled!=='boolean'||typeof expressDeliveryEnabled!=='boolean'||(!standardDeliveryEnabled&&!expressDeliveryEnabled))return res.status(400).json({success:false,error:'Set preparation time to 0–30 whole days and enable at least one courier mode.'});
      const prepaidPaymentHours=Number(settings.prepaidPaymentHours??paymentHoursFor(existing?.prepaidPaymentHours)),prepaidQrUrl=String(settings.prepaidQrUrl??existing?.prepaidQrUrl??'').trim(),upiId=String(settings.upiId??existing?.upiId??'').trim(),upiName=String(settings.upiName??existing?.upiName??'').trim().slice(0,100);
      if(!validPaymentHours(prepaidPaymentHours)||prepaidQrUrl.length>1000||(prepaidQrUrl&&!/^https:\/\/res\.cloudinary\.com\//i.test(prepaidQrUrl))||(upiId&&!/^[A-Za-z0-9._-]{2,100}@[A-Za-z0-9.-]{2,64}$/.test(upiId)))return res.status(400).json({error:'Set a valid UPI ID, QR image and payment window (48–72 hours).'});
      const saved = await mongoUpdateSettings({
        ...(existing || {
          tagline: 'Everlasting, by hand.', ownerEmail: 'mail@jamebouquets.in', upiId: '', upiName: '',
          city: 'Berhampore', deliveryFee: 0, freeDeliveryThreshold: 0,
        }), storeName, logoUrl, prepaidPaymentHours,prepaidQrUrl,upiId,upiName, freeDeliveryThreshold: threshold,codHandlingCharge,preparationDays,standardDeliveryEnabled,expressDeliveryEnabled,
        customPricing: sanitizeCustomPricing(settings.customPricing||existing?.customPricing||DEFAULT_CUSTOM_PRICING),
        customSizeFlowers: customSizeMap(settings.customSizeFlowers),
        productCategories: (() => {
          const raw = settings.productCategories;
          if (!Array.isArray(raw)) return existing?.productCategories || ['Ribbon Bouquets', 'Pipecleaner Bouquets', 'Bouquet Keychains', 'Pipecleaner Keychains', 'Gift Combos', 'Decor Items'];
          return Array.from(new Set(raw.map((item: unknown) => typeof item === 'string' ? item.trim() : '').filter((item: string) => item.length >= 2 && item.length <= 50))).slice(0, 40);
        })(),
        phone: String(settings.phone || '').slice(0, 100),
        whatsapp: String(settings.whatsapp || '').slice(0, 100),
        address: 'Berhampore, Murshidabad, West Bengal',ownerEmail:'mail@jamebouquets.in',
      });
      if (!saved) return res.status(503).json({ success: false, error: 'Unable to save settings.' });
      const cleanup = existing?.logoUrl && existing.logoUrl !== saved.logoUrl
        ? await cleanupUnreferencedCloudinaryImage(existing.logoUrl, 'jame_bouquets_branding')
        : { status: 'skipped' as const };
      return res.json({ success: true, connected: true, settings: saved, cleanupWarning: cleanup.warning });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: 'Request failed. Please try again.' });
    }
  });

  // Vite middleware for development vs static in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/all-products', (_req, res) => res.sendFile(path.join(distPath, 'catalogue.html')));
    app.get('/returnpolicy', (_req, res) => res.sendFile(path.join(distPath, 'return-policy.html')));
    app.get(['/admin/editor', '/owner-login', '/vipmembersfaq', '/custom-orders', '/track-order', '/payment'], (_req, res) => res.sendFile(path.join(distPath, 'app-shell.html')));
    app.get('/pages/:slug',async(req,res)=>{
      try{const db=await getMongoDb();if(!db)return res.sendStatus(503);const doc=await promoteScheduledSite(db);const p=sanitizeSiteContent(doc?.published||DEFAULT_SITE_CONTENT).studioPro?.pages.find(p=>p.enabled&&p.slug===req.params.slug);
        if(!p)return res.status(404).sendFile(path.join(distPath,'404.html'));
        if(!p.index)res.set('X-Robots-Tag','noindex');
        return res.set('Cache-Control','no-store').sendFile(path.join(distPath,'app-shell.html'));
      }catch{return res.sendStatus(503);}
    });
    app.get('/products/:productId', async (req, res) => {
      try {
        const db = await getMongoDb();
        if (!db) return res.status(503).set('Cache-Control', 'no-store').send('Catalogue temporarily unavailable.');
        const item = await db.collection('products').findOne({ id: req.params.productId });
        if (!item) return res.status(404).sendFile(path.join(distPath, '404.html'));
        const shell=await readSeoFile(path.join(distPath,'app-shell.html'),'utf8');
        return res.set('Cache-Control','public, max-age=0, must-revalidate').type('html').send(renderProductSeoPage(shell,item));
      } catch { return res.status(503).set('Cache-Control', 'no-store').send('Catalogue temporarily unavailable.'); }
    });
    app.get('*', (_req, res) => res.status(404).sendFile(path.join(distPath, '404.html')));
  }

  setInterval(()=>void getMongoDb().then(async db=>{
    if(db && await db.collection('site_content').findOne({key:'homepage','scheduled.at':{$lte:new Date().toISOString()}},{projection:{_id:1}}))
      await promoteScheduledSite(db);
  }).catch(()=>{}),30000).unref();
  startShadowfaxReconciliation(trackingOrders);

  void getMongoDb().then(db=>db&&syncMarketingIfConfigured(db)).catch(()=>{});
  setInterval(()=>{void getMongoDb().then(db=>db&&syncMarketingIfConfigured(db)).catch(()=>{});},3600000).unref();
  void drainOrderMail();setInterval(()=>void drainOrderMail(),30000).unref();
  void processDueAccountDeletions().catch(()=>{});
  setInterval(()=>void processDueAccountDeletions().catch(()=>{}),15*60*1000).unref();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
