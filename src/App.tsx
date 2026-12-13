import {categoryLabel, populatedCategories} from '../shared/storefrontCategories';
import {visiblePoll} from './services/visiblePoll';
import JameChatbot from './components/JameChatbot';
import LegacyAppUpdate from './components/LegacyAppUpdate';
import {useAppAppearance} from './services/appAppearance';
import { isProductAvailable } from '../shared/stockRules';
import StudioLanding from './components/StudioLanding';
import {sanitizeStudioPro} from '../shared/studioPro';
import {flowStyles} from '../shared/flowLayout';
import {getProfileDesign} from '../shared/profileDesign';
import ProfilePage from './components/ProfilePage';
import {useWishlist} from './services/wishlist';
import {flyBouquet, storefrontTransition} from './services/storefrontMotion';
import OptimizedProductImage from './components/OptimizedProductImage';
import giftGuides from '../shared/giftGuides.json';
import { updateStorefrontSeo } from './services/storefrontSeo';
import { DELIVERY_ADDRESS_FIELDS, DELIVERY_ADDRESS_LIMIT, normalizeDeliveryAddressBook, type SavedDeliveryAddress } from '../shared/deliveryAddress';
import type { DeliveryMode } from '../shared/deliveryModes';
import { CustomerTextContext } from './services/customerText';
import { useState, useEffect, useLayoutEffect, useRef, lazy, Suspense, type CSSProperties } from 'react';
import { Filter, Check, ShoppingBag, ArrowRight, Flower2, KeyRound, Gift, Sprout, LayoutGrid } from 'lucide-react';
import {
  RibbonBouquet,
  Order,
  OrderStatus,
  CartItem,
  UserAccount,
  StoreSettings,
} from './types';
import {
  getBouquets,
  saveBouquet,
  deleteBouquet,
  setActiveUser,
  registerUser,
  loginUser,
  getCart,
  setCart,
  getStoreSettings,
  updateStoreSettings,
} from './services/storage';
import { API_URL } from './services/apiBase';
import {
  apiGetBouquets,
  apiGetOrders,
  apiGetMyOrders,
  storefrontSession,
  apiLogoutCustomer,
  apiCreateOrder,
  apiUpdateOrderStatus,
  apiSaveBouquet,
  apiDeleteBouquet,
  ownerSession,
  ownerLogout,
  apiUpdateSettings,
  apiGetSettings,
  apiSendCustomEnquiry,
  apiGetReviewSummaries,
  apiGetReviewHighlights,
  type ProductReview,
  type ReviewSummary,
  publishedSnapshot,
} from './services/api';

// Components
import BouquetPoster from './components/BouquetPoster';
import CinematicHero from './components/CinematicHero';
import './components/CinematicPalette.css';
import Navbar from './components/Navbar';
import CustomerCopy from './components/CustomerCopy';
import Hero from './components/Hero';
import ThemeBanner from './components/ThemeBanner';
import RichText,{CanvasOffsetContext} from './components/RichText';
import {createCanvasSelectionBridge} from './studio/canvasPreviewBridge';
import {historyShortcut} from './studio/historyShortcuts';
import BouquetCard from './components/BouquetCard';
import ProductPage from './components/ProductPage';
import { PRODUCT_SIZE_LABELS, normalizeProductSizes, productSizeFor, hasProductSizes, isProductSize, productPhotosFor } from '../shared/productSizes';
import type { ProductSizeKey } from '../shared/productSizes';
import RibbonStory from './components/RibbonStory';
import CustomOrdersPage from './components/CustomOrdersPage';
import SectionErrorBoundary from './components/SectionErrorBoundary';
import Footer from './components/Footer';
import CustomerReviewsSection from './components/CustomerReviewsSection';
import StorePolicies, { type PolicyType } from './components/StorePolicies';
import CollectionShowcase from './components/CollectionShowcase';
import StudioErrorBoundary from './components/StudioErrorBoundary';
import CustomPageBlock from './components/CustomPageBlock';
import { DEFAULT_SITE_CONTENT, FONT_STACKS, safeEditorLink, sanitizeSiteContent, promotionActive } from '../shared/siteEditor';
import type { SiteContent } from '../shared/siteEditor';
import { storeDesignStyle, PromotionPopup } from './components/StoreDesignControls';

const OwnerDashboard = lazy(() => import('./components/OwnerDashboard'));
const WebsiteStudio = lazy(() => import('./studio/WebsiteStudio'));
const BouquetEditorModal = lazy(() => import('./components/BouquetEditorModal'));
const OrderDetailsModal = lazy(() => import('./components/OrderDetailsModal'));
const CheckoutModal = lazy(() => import('./components/CheckoutModal'));
const WishlistDrawer = lazy(() => import('./components/WishlistDrawer'));
const CartDrawer = lazy(() => import('./components/CartDrawer'));
const AuthModal = lazy(() => import('./components/AuthModal'));
const OwnerLoginModal = lazy(() => import('./components/OwnerLoginModal'));
const OrderTrackingModal = lazy(() => import('./components/OrderTrackingModal'));
const SITE_CACHE_KEY = 'jb-published-site-v2';
function readPublishedCache(): SiteContent | null {
  try {
    const raw = localStorage.getItem(SITE_CACHE_KEY);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry.content || typeof entry.savedAt !== 'number' || Date.now() - entry.savedAt > 120000) return null;
    return sanitizeSiteContent(entry.content);
  } catch { return null; }
}
function readEmbeddedPublished():SiteContent|null{
 try{const raw=document.getElementById('jb-published-home')?.textContent;return raw?sanitizeSiteContent(JSON.parse(raw)):null;}catch{return null;}
}
const embeddedPublished=readEmbeddedPublished();
const initialPublished=embeddedPublished??readPublishedCache();
function cachePublished(content: SiteContent) {
  try { localStorage.setItem(SITE_CACHE_KEY, JSON.stringify({ content, savedAt: Date.now() })); } catch {}
}
function AccountLoading({modal=false}:{modal?:boolean}) {
  return <div className={modal?'fixed inset-0 z-50 grid place-items-center bg-black/30':'mx-auto flex min-h-[40vh] w-full items-center justify-center px-6'} role="status" aria-label="Checking your account">
    <div className={modal?'jb-customer-panel rounded-xl bg-white px-8 py-6 text-center':'text-center'}>
      <style>{'@keyframes jb-account-progress{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}'}</style>
      <div className="mx-auto h-[3px] w-24 overflow-hidden rounded-full bg-[#400719]/15 dark:bg-white/20" aria-hidden="true"><div className="h-full w-10 rounded-full bg-[#7D1837] motion-safe:animate-[jb-account-progress_1.15s_ease-in-out_infinite] motion-reduce:mx-auto"/></div>
      <p className="mt-3 text-xs opacity-70">Checking your account…</p>
    </div>
  </div>;
}
function ModalLoading() {
  return <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/30"><p className="rounded bg-white px-5 py-3 text-sm text-stone-800">Loading…</p></div>;
}
export default function App() {
  // Core App State
  const [cinematicState,setCinematicState]=useState({index:0,previous:0,revision:0});
  const cinematicIndex=cinematicState.index;
  const setCinematicIndex=(index:number)=>setCinematicState(s=>s.index===index?s:{index,previous:s.index,revision:s.revision+1});
  const [bouquets, setBouquets] = useState<RibbonBouquet[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'offline'>('loading');
  const [siteContent, setSiteContent] = useState<SiteContent>(() => initialPublished ?? DEFAULT_SITE_CONTENT);
  const publishedVersion=useRef<string|undefined>(undefined);
  const catalogVersion=useRef<string|undefined>(undefined);
  const [publishedReady, setPublishedReady] = useState(Boolean(initialPublished));
  // The catalogue can continue loading below the hero. Do not hide the published page.
  useEffect(()=>{if(!publishedReady)return;let second=0;const first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>{const splash=document.getElementById('jb-boot-splash');if(splash){splash.classList.add('jb-boot-leaving');window.setTimeout(()=>splash.remove(),250);}});});return()=>{cancelAnimationFrame(first);cancelAnimationFrame(second);};},[publishedReady]);
  const [ownerChecked, setOwnerChecked] = useState(false);
  const editorRoute = window.location.pathname.startsWith('/admin/editor');
  const androidApp = !editorRoute && /\bJameBouquetsAndroid\/\d{1,6}\.\d{1,6}(?:\.\d{1,6})?\b/.test(navigator.userAgent);
  const appAppearance=useAppAppearance(androidApp);
  const studioPreview = window.parent !== window && new URLSearchParams(window.location.search).get('studio-preview') === '1';
  const [previewReady,setPreviewReady] = useState(false);
  // Give the published layout a brief opportunity to arrive before painting the defaults.
  useEffect(() => {
    if (studioPreview || editorRoute) { setPublishedReady(true); return; }
    if (embeddedPublished) { cachePublished(embeddedPublished); return; }
    let active = true;
    const timeout = window.setTimeout(() => { if (active) setPublishedReady(true); }, 1800);
    publishedSnapshot().then(({content,revision}) => {
      if (!active||!content) return;
      publishedVersion.current=revision;
      cachePublished(content);
      setSiteContent(content);
    }).catch(() => {}).finally(() => {
      if (active) { window.clearTimeout(timeout); setPublishedReady(true); }
    });
    return () => { active = false; window.clearTimeout(timeout); };
  }, [studioPreview, editorRoute]);
  // The Studio is a viewport-sized workspace. A crop dialog is portalled to
  // document.body; without locking document scrolling, closing the dialog can
  // leave the browser scrolled below the fixed editor (a completely blank view).
  useEffect(() => {
    if (!editorRoute) return;
    const html = document.documentElement;
    const body = document.body;
    const oldHtmlOverflow = html.style.overflow;
    const oldBodyOverflow = body.style.overflow;
    html.classList.add('jb-studio-document');
    // Clip rather than hide: hidden overflow still permits focus-driven document scrolling.
    html.style.overflow = 'clip';
    body.style.overflow = 'clip';
    const restore=()=>{if(window.scrollX||window.scrollY)window.scrollTo({left:0,top:0,behavior:'instant'});};
    restore();
    window.addEventListener('scroll',restore,{passive:true});
    window.addEventListener('resize',restore,{passive:true});
    return () => {
      window.removeEventListener('scroll',restore);
      window.removeEventListener('resize',restore);
      html.classList.remove('jb-studio-document');
      html.style.overflow = oldHtmlOverflow;
      body.style.overflow = oldBodyOverflow;
    };
  }, [editorRoute]);
  const [reviewSummaries, setReviewSummaries] = useState<Record<string, ReviewSummary>>({});
  const [reviewHighlights, setReviewHighlights] = useState<ProductReview[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFeed,setOrderFeed]=useState<'loading'|'ready'|'offline'>('loading');
  const [cart, setCartItems] = useState<CartItem[]>(() => studioPreview ? [] : getCart());
  const [activeUser, setUser] = useState<UserAccount | null>(null);
  const wishlist=useWishlist(activeUser?.email,studioPreview||editorRoute);
  const [wishlistOpen,setWishlistOpen]=useState(false);
  const [previewLanding,setPreviewLanding]=useState('');
  const [profileOpen, setProfileOpen] = useState(()=>window.location.pathname.replace(/\/$/,'')==='/profile');
  const [profileName, setProfileName] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileAddresses, setProfileAddresses] = useState<string[]>([]);
  const [deliveryAddresses, setDeliveryAddresses] = useState<SavedDeliveryAddress[]>([]);
  const [profileError, setProfileError] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const openProfile = () => {
    if (!activeUser) return;
    setProfileName(activeUser.name);
    setProfileAddress(activeUser.address || '');
    setProfileAddresses(activeUser.addresses || []);
    setDeliveryAddresses(normalizeDeliveryAddressBook(activeUser.savedDeliveryAddresses || []) || []);
    setProfileError('');
    if(!studioPreview)window.location.assign('/profile');else setProfileOpen(true);
  };
  useEffect(()=>{if(!profileOpen||!activeUser)return;setProfileName(activeUser.name);setProfileAddress(activeUser.address||'');setProfileAddresses(activeUser.addresses||[]);setDeliveryAddresses(normalizeDeliveryAddressBook(activeUser.savedDeliveryAddresses||[])||[]);},[profileOpen,activeUser?.id]);
  const saveProfile = async () => {
    const book = normalizeDeliveryAddressBook(deliveryAddresses);
    if (!book) { setProfileError('Complete all delivery fields with a valid email and 6-digit PIN code.'); return; }
    setProfileBusy(true); setProfileError('');
    try {
      const base = API_URL;
      const res = await fetch(base + '/api/customers/profile', { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json', 'X-JG-Client': '1' }, body: JSON.stringify({ name: profileName, address: profileAddress, addresses: profileAddresses.filter(a => a.trim()), savedDeliveryAddresses: book }) });
      const data = await res.json();
      if (!res.ok || !data.user) throw new Error(data.error || 'Unable to save profile.');
      setUser(data.user); showToast('Profile saved.');
    } catch (e) { setProfileError(e instanceof Error ? e.message : 'Unable to save profile.'); }
    finally { setProfileBusy(false); }
  };
  const [isOwner, setIsOwner] = useState<boolean>(false);
  const [isOwnerView, setIsOwnerView] = useState<boolean>(false);
  const adminWorkspace = editorRoute || (isOwner && isOwnerView);
  // Exclude the entire admin document, including portalled dialogs, from the
  // storefront appearance stylesheet. Do not change the saved customer mode.
  useLayoutEffect(() => {
    if (adminWorkspace) document.documentElement.setAttribute('data-jb-admin-view','true');
    else document.documentElement.removeAttribute('data-jb-admin-view');
    return () => document.documentElement.removeAttribute('data-jb-admin-view');
  }, [adminWorkspace]);
  const [storeSettings, setSettings] = useState<StoreSettings>(getStoreSettings);

  // Filter & Search
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [allProducts,setAllProducts]=useState(()=>window.location.pathname.replace(/\/$/,'')==='/all-products');
  const [customOrdersOpen,setCustomOrdersOpen]=useState(()=>window.location.pathname.replace(/\/$/,'')==='/custom-orders');
  const [sortBy,setSortBy]=useState('default');
  const [catalogueSeed,setCatalogueSeed]=useState(()=>Math.floor(Math.random()*2147483647));
  const [availability,setAvailability]=useState('all');

  // Modals & Drawers
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [directBuyItems, setDirectBuyItems] = useState<CartItem[] | null>(null);
  const [preferredDeliveryMode,setPreferredDeliveryMode]=useState<DeliveryMode>('standard');
  const [preselectedTrackingId, setPreselectedTrackingId] = useState<string | undefined>(()=>{const value=new URLSearchParams(window.location.search).get('track');return value&&/^[A-Za-z0-9#_-]{1,120}$/.test(value)?value:undefined;});
  const trackingPage=!studioPreview&&!editorRoute&&window.location.pathname.replace(/\/$/,'')==='/track-order';
  const [trackingModalOpen, setTrackingModalOpen] = useState(Boolean(preselectedTrackingId)&&!trackingPage&&!studioPreview&&!editorRoute);
  const [authModalOpen, setAuthModalOpen] = useState(() => ["/login","/signup"].includes(location.pathname));
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>(location.pathname==='/signup'?'register':'login');
  const [ownerLoginModalOpen, setOwnerLoginModalOpen] = useState(false);
  const signupPromptStartedAt = useRef(Date.now());
  const signupPromptDisplayed = useRef(false);
  const openAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  };
  useEffect(() => {
    if (studioPreview || editorRoute || !ownerChecked || isOwner || activeUser || signupPromptDisplayed.current) return;
    try { if (localStorage.getItem('jb-signup-prompt-shown-v1')) return; } catch {}
    if (authModalOpen || cartDrawerOpen || checkoutModalOpen || trackingModalOpen || trackingPage) return;
    const remaining = Math.max(0, 50000 - (Date.now() - signupPromptStartedAt.current));
    const timer = window.setTimeout(() => {
      if (studioPreview || editorRoute || isOwner || activeUser) return;
      try {
        if (localStorage.getItem('jb-signup-prompt-shown-v1')) return;
        localStorage.setItem('jb-signup-prompt-shown-v1', '1');
      } catch {}
      signupPromptDisplayed.current = true;
      openAuth('register');
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [studioPreview, editorRoute, ownerChecked, isOwner, activeUser?.id, authModalOpen, cartDrawerOpen, checkoutModalOpen, trackingModalOpen]);
  const [productId, setProductId] = useState<string | null>(() => {
    if (!window.location.pathname.startsWith('/products/')) return null;
    try { return decodeURIComponent(window.location.pathname.slice('/products/'.length)) || null; }
    catch { return null; }
  });
  const [productSize, setProductSize] = useState(() => new URLSearchParams(window.location.search).get('size'));
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem('jb_recent_products_v1') || '[]');
      return Array.isArray(ids) ? ids.filter(id => typeof id === 'string').slice(0, 20) : [];
    } catch { return []; }
  });
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<Order | null>(null);
  const [readyShipIntent,setReadyShipIntent]=useState(false);
  const [bouquetEditorOpen, setBouquetEditorOpen] = useState(false);
  const [bouquetToEdit, setBouquetToEdit] = useState<RibbonBouquet | null>(null);
  const [policyOpen, setPolicyOpen] = useState<PolicyType | null>(()=>{const p=new URLSearchParams(location.search).get("policy");return p==="terms"||p==="privacy"||p==="delivery"||p==="returns"?p:null;});

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const refreshReviewDisplays = () => {
    void apiGetReviewSummaries().then(setReviewSummaries).catch(() => {});
    void apiGetReviewHighlights().then(setReviewHighlights).catch(() => {});
  };

  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname;
      setProductSize(new URLSearchParams(window.location.search).get('size'));
      setAllProducts(path.replace(/\/$/,'')==='/all-products');
      setCustomOrdersOpen(path.replace(/\/$/,'')==='/custom-orders');
      setProfileOpen(path.replace(/\/$/,'')==='/profile');
      if (path.startsWith('/products/')) {
        try { setProductId(decodeURIComponent(path.slice('/products/'.length))); }
        catch { setProductId(null); }
      } else setProductId(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (studioPreview || !productId || !bouquets.some(p => p.id === productId)) return;
    setRecentlyViewed(previous => {
      const next = [productId, ...previous.filter(id => id !== productId)].slice(0, 20);
      try { localStorage.setItem('jb_recent_products_v1', JSON.stringify(next)); } catch {}
      return next;
    });
  }, [productId, bouquets.length]);

  const navigateToProduct = (product: RibbonBouquet | string, size?: ProductSizeKey) => {
    if(studioPreview){window.parent.postMessage({type:'jb-studio-navigate',area:'product',productId:typeof product==='string'?product:product.id},location.origin);return;}
    const id = typeof product === 'string' ? product : product.id;
    if (!id) return;
    const path = '/products/' + encodeURIComponent(id) + (size ? '?size=' + size : '');
    if (window.location.pathname + window.location.search !== path) window.history.pushState({}, '', path);
    setIsOwnerView(false);
    setProfileOpen(false);setProductId(id);setProductSize(size ?? null);setAllProducts(false);
    window.scrollTo(0, 0);
  };
  const navigateCatalogue=(category='ALL',preserveSearch=false)=>{
    if(studioPreview){window.parent.postMessage({type:'jb-studio-navigate',area:'catalog'},location.origin);return;}
    const move=()=>{
    if(window.location.pathname!=='/all-products')window.history.pushState({},'','/all-products');
    setProfileOpen(false);setCustomOrdersOpen(false);setProductId(null);setAllProducts(true);setIsOwnerView(false);setSelectedCategory(category);
    if(!preserveSearch)setSearchQuery('');
    setAvailability('all');setSortBy('default');setCatalogueSeed(Math.floor(Math.random()*2147483647));window.scrollTo({top:0,behavior:'smooth'});
    };
    if(window.location.pathname!=='/all-products') storefrontTransition('Opening products…',move); else move();
  };
  const navigateHome = (category?: string) => {navigateCatalogue(category||'ALL');};
  const navigateCustomOrders=()=>{
    if(studioPreview){window.parent.postMessage({type:'jb-studio-navigate',area:'custom-orders'},location.origin);return;}
    const move=()=>{
    if(window.location.pathname!=='/custom-orders')window.history.pushState({},'','/custom-orders');
    setCustomOrdersOpen(true);setProfileOpen(false);setProductId(null);setAllProducts(false);setIsOwnerView(false);window.scrollTo({top:0,behavior:'smooth'});
    };
    if(window.location.pathname!=='/custom-orders') storefrontTransition('Opening custom orders…',move); else move();
  };
  const goHome=()=>{
    if(studioPreview){window.parent.postMessage({type:'jb-studio-navigate',area:'home'},location.origin);return;}
    const move=()=>{
    if(window.location.pathname!=='/')window.history.pushState({},'','/');
    setProfileOpen(false);setCustomOrdersOpen(false);setProductId(null);setAllProducts(false);setIsOwnerView(false);setSearchQuery('');
    window.scrollTo({top:0,behavior:'smooth'});
    };
    if(window.location.pathname!=='/') storefrontTransition('Opening home…',move); else move();
  };

  // Sync state with storage updates & remote MongoDB
  useEffect(() => {
    const handleStorageChange = () => {
      if (studioPreview) return;
      setCartItems(getCart());
      setSettings(getStoreSettings());
    };

    window.addEventListener('jg_storage_update', handleStorageChange);

    const loadCatalogue = async () => {
      try {
        await Promise.all([
          apiGetBouquets().then(bRes => {
            if (bRes.connected) { catalogVersion.current=bRes.revision; setBouquets(bRes.bouquets); setCatalogStatus('ready'); }
            else setCatalogStatus('offline');
          }),
          apiGetSettings().then(sRes => {
            if (sRes.connected && sRes.settings) { setSettings(sRes.settings); if(!studioPreview) updateStoreSettings(sRes.settings); }
          }),
        ]);
      } catch { setCatalogStatus('offline'); }
    };
    const initRemoteData = async () => {
      try {
        const session = studioPreview
          ? {owner:(await ownerSession()).authenticated,user:undefined}
          : await storefrontSession();
        if (session.owner) {
          setIsOwner(true);
          if (window.location.search.includes('owner=dashboard')) setIsOwnerView(true);
        } else if (session.user) setUser(session.user);
      } catch (e) {
        setIsOwner(false);
      } finally {
        setOwnerChecked(true);
      }
    };
    void loadCatalogue();
    void initRemoteData();
    const stop=visiblePoll(async()=>{
      const response=await apiGetBouquets(catalogVersion.current);
      if(!response.connected)return;
      if(!response.unchanged){
        catalogVersion.current=response.revision;
        setBouquets(response.bouquets);
      }
      setCatalogStatus('ready');
    },90000,false);
    return () => {
      window.removeEventListener('jg_storage_update', handleStorageChange);
      stop();
    };
  }, []);

  const summaryLoaded=useRef(false),highlightsLoaded=useRef(false);
  useEffect(()=>{
    if(adminWorkspace||profileOpen||trackingPage||customOrdersOpen)return;
    const timer=window.setTimeout(()=>{
      if(!summaryLoaded.current){
        summaryLoaded.current=true;
        void apiGetReviewSummaries().then(setReviewSummaries).catch(()=>{summaryLoaded.current=false;});
      }
      if(!productId&&!allProducts&&!highlightsLoaded.current){
        highlightsLoaded.current=true;
        void apiGetReviewHighlights().then(setReviewHighlights).catch(()=>{highlightsLoaded.current=false;});
      }
    },1200);
    return ()=>window.clearTimeout(timer);
  },[adminWorkspace,profileOpen,trackingPage,customOrdersOpen,productId,allProducts]);

  useEffect(()=>{
    if(studioPreview||editorRoute)return;
    return visiblePoll(async()=>{
      const {content,revision}=await publishedSnapshot(publishedVersion.current);
      if(!content)return;
      publishedVersion.current=revision;
      cachePublished(content);
      setSiteContent(content);
    },120000,false);
  },[studioPreview,editorRoute]);

  useEffect(() => {
    if (studioPreview||window.location.pathname.startsWith('/pages/')) return;
    updateStorefrontSeo({
      home: siteContent.seo,
      allProducts,
      productId,
      product: bouquets.find(product => product.id === productId),
      privatePage: trackingPage || profileOpen || editorRoute || isOwnerView || ['/owner-login','/login','/signup'].includes(window.location.pathname) || new URLSearchParams(window.location.search).has('owner'),
      missingProduct: Boolean(productId && catalogStatus === 'ready' && !bouquets.some(product => product.id === productId)),
      logoUrl: storeSettings.logoUrl,
      reviewSummary: productId ? reviewSummaries[productId] : undefined,
    });
  }, [siteContent.seo, editorRoute, productId, bouquets, allProducts, studioPreview, isOwnerView, catalogStatus, storeSettings.logoUrl, reviewSummaries, trackingPage, profileOpen]);

  // Fetch private order history only on surfaces that use it.
  const historyUser=!studioPreview&&!isOwner&&(profileOpen||trackingPage||trackingModalOpen)?activeUser?.id:undefined;
  const [loadedHistory,setLoadedHistory]=useState<string>();
  const historyLoading=!!historyUser&&loadedHistory!==historyUser;
  useEffect(()=>{
    let live=true;
    if(!historyUser){setLoadedHistory(undefined);return;}
    void apiGetMyOrders().then(result=>{
      if(!live)return;
      if(result.connected)setOrders(result.orders);
      else showToast('Order history unavailable. Please refresh to retry.');
      setLoadedHistory(historyUser);
    });
    return ()=>{live=false;};
  },[historyUser]);

  useEffect(()=>{
    if(!isOwner||!isOwnerView||studioPreview)return;
    let live=true,known:string|undefined;
    setOrderFeed('loading');
    const stop=visiblePoll(async()=>{
      const result=await apiGetOrders(known);
      if(!live)return;
      setOrderFeed(result.connected?'ready':'offline');
      if(!result.connected||result.unchanged)return;
      known=result.revision;
      setOrders(result.orders);
    },30000);
    return ()=>{live=false;stop();};
  },[isOwner,isOwnerView,studioPreview]);
  const logoutProfileCustomer=async()=>{await apiLogoutCustomer();setActiveUser(null);setUser(null);setOrders([]);setPreselectedTrackingId(undefined);showToast('Logged out of customer account.');};
  // Sync cart to storage when modified
  const updateCart = (newItems: CartItem[]) => {
    setCartItems(newItems);
    setCart(newItems);
  };

  // Cart operations
  const handleAddToCart = (bouquet: RibbonBouquet, quantity = 1, selectedSize?: ProductSizeKey,source?:HTMLElement) => {
    const needsSize = hasProductSizes(bouquet);
    const size = needsSize ? selectedSize || normalizeProductSizes(bouquet).find(v => v.available)?.size : undefined;
    const variant = needsSize ? productSizeFor(bouquet, size) : null;
    if (needsSize && !variant) { showToast('Select an available size for this product.'); return; }
    const chosenBouquet = variant ? { ...bouquet, ...variant.parcel, price: variant.price, flowerCount: variant.flowerCount, imageUrl: productPhotosFor(bouquet,variant.size)[0] || bouquet.imageUrl } : bouquet;
    if (!isProductAvailable(bouquet)) { showToast('This piece is currently unavailable.'); return; }
    const existingIndex = cart.findIndex(item => item.bouquet.id === bouquet.id && item.selectedSize === size);
    const alreadyInBag = existingIndex >= 0 ? cart[existingIndex].quantity : 0;
    if (!Number.isInteger(quantity) || quantity < 1 || alreadyInBag + quantity > 20) {
      showToast('Maximum 20 pieces of each product per order.');
      return;
    }

    const productQuantity = cart.reduce((sum, item) => sum + (item.bouquet.id === bouquet.id ? item.quantity : 0), 0);
    if (bouquet.stockLeft !== undefined && productQuantity + quantity > bouquet.stockLeft) {
      showToast(`Only ${bouquet.stockLeft} left in stock.`);
      return;
    }

    let updatedCart: CartItem[];
    if (existingIndex >= 0) {
      updatedCart = cart.map((item, i) => i === existingIndex
        ? { ...item, bouquet: chosenBouquet, quantity: item.quantity + quantity }
        : item);
    } else {
      updatedCart = [
        ...cart,
        {
          bouquet: chosenBouquet,
          quantity,
          selectedSize: size,
        },
      ];
    }
    updateCart(updatedCart);
    if(!studioPreview)flyBouquet(source,chosenBouquet.imageUrl);
    showToast(`Added ${quantity}× "${bouquet.title}" to bag!`);
  };

  const handleUpdateCartQuantity = (index: number, newQty: number) => {
    if (newQty <= 0) {
      handleRemoveCartItem(index);
      return;
    }
    if (newQty > 20) { showToast('Maximum 20 pieces per product.'); return; }
    const snapshot = cart[index].bouquet;
    const product = bouquets.find(item => item.id === snapshot.id) || snapshot;
    if (newQty > cart[index].quantity && !isProductAvailable(product)) { showToast('This piece is currently unavailable.'); return; }
    const otherQuantity = cart.reduce((sum, item, i) => sum + (i !== index && item.bouquet.id === product.id ? item.quantity : 0), 0);
    if (newQty > cart[index].quantity && product.stockLeft !== undefined && newQty + otherQuantity > product.stockLeft) {
      showToast(`Only ${product.stockLeft} left in stock.`);
      return;
    }
    const updated = cart.map((item, i) => i === index ? { ...item, quantity: newQty } : item);
    updateCart(updated);
  };

  const handleRemoveCartItem = (index: number) => {
    const updated = cart.filter((_, idx) => idx !== index);
    updateCart(updated);
    showToast('Item removed from shopping bag');
  };

  // Quick Buy (add & open checkout immediately)
  const handleQuickBuy = (bouquet: RibbonBouquet, quantity = 1, selectedSize?: ProductSizeKey, deliveryMode:DeliveryMode='standard') => {
    if (!isProductAvailable(bouquet)) { showToast('This piece is currently unavailable.'); return; }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20 || quantity > (bouquet.stockLeft ?? 0)) { showToast('Choose a quantity within available stock (maximum 20).'); return; }
    const needsSize = hasProductSizes(bouquet);
    const size = needsSize ? selectedSize || normalizeProductSizes(bouquet).find(v => v.available)?.size : undefined;
    const variant = needsSize ? productSizeFor(bouquet, size) : null;
    if (needsSize && !variant) { showToast('Select an available size first.'); return; }
    const selectedProduct = variant ? { ...bouquet, ...variant.parcel, price: variant.price, flowerCount: variant.flowerCount, imageUrl: productPhotosFor(bouquet,variant.size)[0] || bouquet.imageUrl } : bouquet;
    const openCheckout = () => {
      setPreferredDeliveryMode(deliveryMode);
      setDirectBuyItems([{ bouquet: selectedProduct, quantity, selectedSize: size }]);
      setCheckoutModalOpen(true);
    };
    if(studioPreview) openCheckout(); else storefrontTransition('Opening delivery details…',openCheckout);
  };

  // Order Placement
  const handleOrderSuccess = async (newOrder: Order) => {
    const result = await apiCreateOrder(newOrder);
    if (!result.success || !result.order) {
      showToast(result.error || 'Could not place the order. Please try again.');
      throw new Error(result.error || 'Order creation failed');
    }
    if (!directBuyItems) updateCart([]);
    setOrders((current) => [result.order!, ...current]);
    // Refresh authoritative inventory after successful checkout.
    void apiGetBouquets().then(response => { if (response.connected) setBouquets(response.bouquets); });
    showToast(`Order #${result.order.orderNumber} placed successfully!`);
    return result.order;
  };

  // Status updates by Owner
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const order=orders.find(o=>o.id===orderId)|| (selectedOrderForDetails?.id===orderId?selectedOrderForDetails:null);
    if(status==='Ready for Ship'){
      if(!order||order.status==='Ready for Ship')return;
      if(!['Order Placed','Pending','Confirmed','In Preparation'].includes(order.status)){showToast('Only active orders can be prepared for shipping.');return;}
      
      if(order.payment.method!=='COD'&&order.payment.paymentStatus!=='Verified'){setReadyShipIntent(false);setSelectedOrderForDetails(order);showToast('Mark the prepaid payment as Paid before shipping.');return;}
      if(!order.shippingEstimate?.localDelivery&&order.deliveryMode!=='local'&&order.customer.pincode!=='742101'){
        setReadyShipIntent(true);setSelectedOrderForDetails(order);return;
      }
    }
    const updated = await apiUpdateOrderStatus(orderId, status);
    if (!updated) { showToast('Could not update order status. Please try again.'); return; }
    setOrders((current) => current.map((order) => order.id === orderId ? updated : order));
    if (selectedOrderForDetails && selectedOrderForDetails.id === orderId) setSelectedOrderForDetails(updated);
    showToast(`Order status updated to "${status}"`);
  };

  // Bouquet Editor
  const handleSaveBouquet = async (saved: RibbonBouquet) => {
    const outcome = await apiSaveBouquet(saved);
    if (!outcome.success) { showToast(outcome.error || 'Could not save bouquet. Please try again.'); return false; }
    saved = outcome.bouquet ?? saved;
    setBouquets((current) => { const i = current.findIndex(b => b.id === saved.id); if (i < 0) return [saved, ...current]; const next = [...current]; next[i] = saved; return next; });
    showToast(outcome.cleanupWarning || `Bouquet "${saved.title}" saved to catalog!`);
    return true;
  };

  const handleDeleteBouquet = async (id: string) => {
    const outcome = await apiDeleteBouquet(id);
    if (!outcome.success) { showToast(outcome.error || 'Could not remove bouquet. Please try again.'); return; }
    setBouquets((current) => current.filter((b) => b.id !== id));
    showToast(outcome.cleanupWarning || 'Bouquet removed from catalog.');
  };

  // Instant Cloudinary Photo Update for Any Bouquet
  const handleUpdateBouquetImage = async (bouquetId: string, newImageUrl: string) => {
    const current = bouquets.find((b) => b.id === bouquetId);
    if (!current) return;
    const enabled = current.sizeOptions?.filter(option => option.available);
    const cover = enabled?.find(option => option.size === 'M') ?? enabled?.[0];
    const updatedBouquet = {
      ...current, imageUrl: newImageUrl, stockLeft: undefined,
      sizeOptions: current.sizeOptions?.map(option => option === cover
        ? { ...option, images: [newImageUrl, ...(option.images?.slice(1) ?? [])] } : option),
    };
    const outcome = await apiSaveBouquet(updatedBouquet);
    if (!outcome.success) { showToast(outcome.error || 'Could not save bouquet image. Please try again.'); return; }
    setBouquets((items) => items.map((b) => b.id === bouquetId ? outcome.bouquet ?? updatedBouquet : b));
    updateCart(cart.map((item) => item.bouquet.id === bouquetId ? { ...item, bouquet: {
      ...item.bouquet, imageUrl: productPhotosFor(updatedBouquet,item.selectedSize)[0] || newImageUrl,
    } } : item));
    // Product page displays the updated catalog record.
    showToast(outcome.cleanupWarning || 'Photo updated successfully.');
  };

  // Owner Auth
  const handleOwnerLoginSuccess = async () => {
    setIsOwner(true);
    setOwnerChecked(true);
    setIsOwnerView(!editorRoute);

    showToast('Owner mode verified! Welcome to the owner dashboard.');
  };

  const handleLogoutOwner = async () => {
    await ownerLogout();
    setIsOwner(false);
    setOrders([]);
    setIsOwnerView(false);
    showToast('Signed out of owner mode.');
  };

  // Smart bouquet search. The UI stays unchanged; search now understands
  // multiple words, product metadata, simple price queries, and small typos.
  const normalizeSearchText = (value: string) =>
    value
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9₹.\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const levenshteinDistance = (a: string, b: string) => {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const current = [i];
      for (let j = 1; j <= b.length; j++) {
        current[j] = Math.min(
          current[j - 1] + 1,
          previous[j] + 1,
          previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
      }
      previous = current;
    }
    return previous[b.length];
  };

  const matchesSearchTerm = (term: string, searchableWords: string[]) => {
    if (!term) return true;
    if (searchableWords.some((word) => word.includes(term) || term.includes(word))) return true;

    // Allow a small typo for normal words (e.g. lavendar -> lavender),
    // while avoiding fuzzy matches for very short terms.
    if (term.length >= 5) {
      const maxDistance = term.length >= 8 ? 2 : 1;
      return searchableWords.some((word) => {
        if (Math.abs(word.length - term.length) > maxDistance) return false;
        return levenshteinDistance(term, word) <= maxDistance;
      });
    }
    return false;
  };

  const productCategories: string[] = Array.from(new Set<string>(storeSettings.productCategories ?? ['Ribbon Bouquets', 'Pipecleaner Bouquets', 'Bouquet Keychains', 'Pipecleaner Keychains', 'Gift Combos', 'Decor Items']));

  const shopCategories = studioPreview ? productCategories : populatedCategories(productCategories, bouquets);
  const appCategories = shopCategories.map(c => ({
    id: c, label: categoryLabel(c),
    Icon: /key\s*chain/i.test(c) ? KeyRound : /pipe\s*cleaner|chenille/i.test(c) ? Sprout : /gift|combo|box/i.test(c) ? Gift : /ribbon|bouquet|flower/i.test(c) ? Flower2 : LayoutGrid,
    test: (s:string) => s.toLowerCase() === c.toLowerCase(),
  }));
  const renderAppCategories = () => <section aria-label="Shop by category" className="px-3 py-4 bg-white">
    <div className="flex items-center justify-between mb-3"><h2 className="text-sm font-semibold text-stone-900">Shop by category</h2><button className="text-xs font-semibold text-rose-700" onClick={()=>navigateCatalogue()}>View all</button></div>
    <div className="flex gap-3 overflow-x-auto pb-1">
      {appCategories.map(({id,label,Icon,test})=>{const picture=catalogStatus==='ready'?bouquets.find(p=>test(p.category)&&p.imageUrl)?.imageUrl:undefined;return <button key={id} type="button" aria-pressed={allProducts&&selectedCategory===id} onClick={()=>navigateCatalogue(id)} className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 text-center">
        <span className={`flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border ${allProducts&&selectedCategory===id?'border-rose-600 ring-2 ring-rose-200':'border-stone-200'} bg-rose-50 text-rose-700`}>{picture?<OptimizedProductImage src={picture} widthHint={160} decoding="async" alt="" className="h-full w-full object-cover" loading="lazy" onError={e=>{e.currentTarget.style.display='none';}}/>:<Icon size={23}/>}</span>
        <span className="text-[11px] font-medium leading-tight text-stone-700">{label}</span>
      </button>})}
    </div>
  </section>;
  const productListings = bouquets.flatMap(bouquet => {
    const sizes = bouquet.sizeOptions?.length ? normalizeProductSizes(bouquet).filter(size => size.available) : [];
    if (!sizes.length) return [{ ...bouquet, listingSize: undefined as ProductSizeKey | undefined }];
    return sizes.map(size => ({
      ...bouquet, ...size.parcel, listingSize: size.size,
      price: size.price, originalPrice: size.originalPrice ?? (!size.name && size.price === bouquet.price ? bouquet.originalPrice : undefined), flowerCount: size.flowerCount, imageUrl: productPhotosFor(bouquet,size.size)[0] ?? bouquet.imageUrl,
    }));
  });
  const filteredBouquets = productListings.filter((b) => {
    const matchesCategory =
      selectedCategory === 'ALL' || b.category.toLowerCase() === selectedCategory.toLowerCase();

    const rawQuery = normalizeSearchText(searchQuery);
    if (!rawQuery) return matchesCategory;

    // Handle useful price searches without changing the search UI.
    const priceMatch = rawQuery.match(/(?:under|below|less than|upto|up to|within|under ₹|below ₹)\s*₹?\s*(\d+(?:\.\d+)?)/i);
    const overPriceMatch = rawQuery.match(/(?:over|above|more than)\s*₹?\s*(\d+(?:\.\d+)?)/i);
    const exactPriceMatch = rawQuery.match(/^(?:₹\s*)?(\d+(?:\.\d+)?)$/);

    if (priceMatch && b.price > Number(priceMatch[1])) return false;
    if (overPriceMatch && b.price < Number(overPriceMatch[1])) return false;
    if (exactPriceMatch && b.price !== Number(exactPriceMatch[1])) return false;

    const searchableText = normalizeSearchText([
      b.title,
      b.description,
      b.category,
      b.ribbonColors.join(' '),
      b.ribbonMaterial,
      b.listingSize ? PRODUCT_SIZE_LABELS[b.listingSize] : '',
      `${b.flowerCount} flowers`,
      `₹${b.price}`,
      b.originalPrice ? `₹${b.originalPrice}` : '',
    ].join(' '));

    const searchableWords = searchableText.split(' ').filter(Boolean);
    const queryTerms = rawQuery
      .replace(/(?:under|below|less than|upto|up to|within|over|above|more than)\s*₹?\s*\d+(?:\.\d+)?/gi, ' ')
      .split(' ')
      .filter((term) => term.length > 0);

    // Every meaningful word must have a match, so "pink rose" doesn't return
    // unrelated pink-only or rose-only products.
    const matchesAllTerms = queryTerms.every((term) => matchesSearchTerm(term, searchableWords));
    return matchesCategory && matchesAllTerms;
  });

  const randomRank=(p:{id:string;listingSize?:ProductSizeKey})=>{let h=2166136261^catalogueSeed;for(const ch of p.id+':'+(p.listingSize||'')){h=Math.imul(h^ch.charCodeAt(0),16777619);}h^=h>>>16;h=Math.imul(h,0x45d9f3b);h^=h>>>16;return h>>>0;};
  const shuffleCatalogue=sortBy==='default'&&selectedCategory==='ALL'&&availability==='all'&&!searchQuery.trim()&&!androidApp;
  const catalogueProducts=filteredBouquets.filter(p=>availability==='all'||(availability==='in'?isProductAvailable(p):!isProductAvailable(p))).sort((a,b)=>sortBy==='price-low'?a.price-b.price:sortBy==='price-high'?b.price-a.price:sortBy==='name'?a.title.localeCompare(b.title):sortBy==='newest'?(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0):shuffleCatalogue?randomRank(a)-randomRank(b):Number(!!b.featured)-Number(!!a.featured));
  const featuredProducts=bouquets.filter(p=>p.featured).flatMap(p=>{const variants=productListings.filter(v=>v.id===p.id);const chosen=variants.find(v=>v.listingSize===p.featuredSize)||variants[0];return chosen?[chosen]:[];});
  // Navigation scroll helpers
  const scrollToSection = (id: string) => {
    if (productId || allProducts) {
      if (window.location.pathname !== '/') window.history.pushState({}, '', '/');
      setProductId(null);setAllProducts(false);
    }
    if (isOwnerView) {
      setIsOwnerView(false);
    }
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }, 50);
  };

  useEffect(()=>{
    if(!studioPreview||!ownerChecked||!isOwner)return;
    const selection=createCanvasSelectionBridge();
    const receive=(event:MessageEvent)=>{
      if(event.origin!==window.location.origin||event.source!==window.parent)return;
      if(event.data?.type==='jb-studio-probe'){window.parent.postMessage({type:'jb-studio-ready'},window.location.origin);return;}
      if(event.data?.type==='jb-studio-snap'){selection.setSnapping(event.data.enabled!==false);return;}
      if(event.data?.type==='jb-studio-focus'&&typeof event.data.key==='string'){selection.focus(event.data.key);return;}
      if(event.data?.type!=='jb-studio-draft')return;
      setSiteContent(sanitizeSiteContent(event.data.content));setPreviewReady(true);
      const area=event.data.area;setPreviewLanding(area==='landing'?String(event.data.productId||''):'');
      setAllProducts(area==='catalog');setProfileOpen(area==='profile');
      const product=bouquets.find(p=>p.id===event.data.productId)||bouquets[0];
      setProductId(area==='product'&&product?product.id:null);
      setCartDrawerOpen(area==='cart');setCheckoutModalOpen(area==='checkout');
      setAuthModalOpen(area==='auth');setTrackingModalOpen(area==='tracking');
      setPolicyOpen(area==='policy'&&['delivery','returns','privacy','terms'].includes(event.data.productId)?event.data.productId as PolicyType:area==='policy'?'delivery':null);setCustomOrdersOpen(false);
      setCartItems(product&&(area==='cart'||area==='checkout')?[{bouquet:product,quantity:1}]:[]);
    };
    let localPreviewClick:HTMLElement|null=null;
    const select=(event:Event)=>{
      if(event.type==='click'&&localPreviewClick&&event.target===localPreviewClick)return;
      if(event.type==='keydown'){const keyEvent=event as KeyboardEvent;const k=keyEvent.key.toLowerCase();if((keyEvent.ctrlKey||keyEvent.metaKey)&&!keyEvent.altKey&&['c','v'].includes(k)){event.preventDefault();event.stopImmediatePropagation();window.parent.postMessage({type:'jb-studio-clipboard',action:k==='c'?'copy':'paste'},window.location.origin);return;}const action=historyShortcut(keyEvent);if(action){event.preventDefault();event.stopImmediatePropagation();window.parent.postMessage({type:'jb-studio-history',action},window.location.origin);return;}if(!['Enter',' ','Spacebar'].includes((event as KeyboardEvent).key))return;}
      const target=event.target instanceof Element?event.target:null;
      if(!target)return;
      if(target.closest('[data-studio-control]'))return;
      event.preventDefault();event.stopImmediatePropagation();
      if(event.type==='contextmenu'){
        const action=target.closest<HTMLElement>('[data-studio-action],#sign-in-btn,#cart-btn,#nav-track-btn,#nav-shop-btn,#cart-checkout-btn,[data-cart-close],#mobile-menu-toggle,#search-toggle-btn');
        const name=action?.dataset.studioAction||action?.id;
        const copy=target.closest<HTMLElement>('[data-studio-copy]')?.dataset.studioCopy;
        const areas:Record<string,string>={'sign-in-btn':'auth','cart-btn':'cart','nav-track-btn':'tracking','nav-shop-btn':'catalog','cart-checkout-btn':'checkout','home':'home','auth':'auth','tracking':'tracking','catalog':'catalog','close-auth':'home','close-checkout':'cart','close-tracking':'home','policy':'policy'};
        const navigate=(area:string,productId?:string)=>window.parent.postMessage({type:'jb-studio-navigate',area,productId},location.origin);
        if(action?.hasAttribute('data-cart-close')){window.parent.postMessage({type:'jb-studio-cart',action:'close'},location.origin);return;}
        if(name==='policy'){navigate('policy',action?.dataset.previewPolicy);return;}
        if(name&&areas[name]){navigate(areas[name]);return;}
        if(copy==='navButton.4'||copy==='tracking.signIn'){navigate('auth');return;}
        if(copy==='navButton.2'||copy==='footer.track'){navigate('tracking');return;}
        if(copy==='cinematic.nav.products'){navigate('catalog');return;}
        if(copy==='cinematic.nav.custom'){navigate('custom-orders');return;}
        if(copy==='cinematic.nav.about'){document.getElementById('ribbon-story')?.scrollIntoView({block:'start'});return;}
        if(copy==='navButton.0'||copy==='footer.browse'){navigate('catalog');return;}
        if(copy==='navButton.3'||copy==='footer.aboutLink'){document.getElementById('ribbon-story')?.scrollIntoView({block:'start'});return;}
        if(action&&(name==='mobile-menu-toggle'||name==='search-toggle-btn'||name==='local')){
          // Only explicitly allowlisted UI toggles may run; never replay arbitrary clicks.
          localPreviewClick=action;try{action.click()}finally{localPreviewClick=null;}return;
        }
        const product=target.closest<HTMLElement>('[data-preview-product]');
        if(product?.dataset.previewProduct){navigate('product',product.dataset.previewProduct);return;}
        const link=target.closest<HTMLAnchorElement>('a[href]');
        if(link){const url=new URL(link.href,location.origin);if(url.origin!==location.origin)return;
          if(url.pathname.startsWith('/products/')){navigate('product',decodeURIComponent(url.pathname.slice(10)));return;}
          if(url.pathname==='/all-products'||url.pathname==='/collections'){navigate('catalog');return;}
          if(url.pathname.startsWith('/pages/')){navigate('landing',url.pathname.slice(7));return;}
          if(url.pathname==='/profile'){navigate('profile');return;}
          if(url.pathname==='/returnpolicy'){navigate('policy','returns');return;}
          if(url.pathname==='/'&&url.hash){document.getElementById(url.hash.slice(1))?.scrollIntoView({block:'start'});return;}
          if(url.pathname==='/'){navigate('home');return;}
        }
        if(copy==='navButton.1')document.getElementById('custom-builder')?.scrollIntoView({block:'start'});
        else if(target.closest('#nav-story-btn'))document.getElementById('ribbon-story')?.scrollIntoView({block:'start'});
        else if(target.closest('[data-editor-slot="hero.button"]'))document.getElementById('shop-section')?.scrollIntoView({block:'start'});
        return;
      }
      if(!target)return;
      const selected=selection.select(target,event instanceof MouseEvent&&event.shiftKey);
      const slot=target.closest('[data-editor-slot]')?.getAttribute('data-editor-slot');
      const customer=target.closest('[data-studio-copy]')?.getAttribute('data-studio-copy');
      const section=target.closest('[data-studio-section]')?.getAttribute('data-studio-section')|| (target.closest('.jb-product-card')?'cards':target.closest('footer')?'footer':target.closest('header')?'navbar':target.closest('#product-page')?'product':'');
      const banner=target.closest('[data-banner-field]')?.getAttribute('data-banner-field');
      window.parent.postMessage({type:'jb-studio-select',slot,customer,section,banner,...selected},window.location.origin);
    };
    window.addEventListener('message',receive);
    const events=['click','submit','keydown','auxclick','contextmenu'];
    events.forEach(type=>document.addEventListener(type,select,true));
    window.parent.postMessage({type:'jb-studio-ready'},window.location.origin);
    return()=>{selection.dispose();window.removeEventListener('message',receive);events.forEach(type=>document.removeEventListener(type,select,true));};
  },[studioPreview,ownerChecked,isOwner,bouquets]);
  useEffect(()=>{if(studioPreview||editorRoute||!window.location.hash)return;const id=window.location.hash.slice(1);const timer=window.setTimeout(()=>document.getElementById(id)?.scrollIntoView({behavior:'smooth'}),250);return()=>window.clearTimeout(timer);},[studioPreview,editorRoute,allProducts,productId,siteContent,catalogStatus]);
  const cinematicPalette=siteContent.theme==='default'&&!androidApp&&!editorRoute&&!isOwnerView&&!productId&&!profileOpen&&!customOrdersOpen&&!allProducts&&!authModalOpen&&!cartDrawerOpen&&!checkoutModalOpen&&!trackingModalOpen&&!wishlistOpen&&!policyOpen&&(studioPreview?!previewLanding:window.location.pathname.replace(/\/$/,'')==='')&&new URLSearchParams(window.location.search).get('hero')!=='classic';
  const cinematicSlide=siteContent.cinematicScenes[cinematicIndex]||siteContent.cinematicScenes[0];
  const cinLuminance=(hex:string)=>{const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
  const cinContrast=(a:string,b:string)=>{const x=cinLuminance(a),y=cinLuminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  const cinCandidates=[cinematicSlide.ink,'#ffffff','#170b20'];
  const cinScore=(v:string)=>Math.min(cinContrast(v,cinematicSlide.light),cinContrast(v,cinematicSlide.dark));
  const cinInk=cinScore(cinematicSlide.ink)>=4.5?cinematicSlide.ink:cinCandidates.reduce((a,b)=>cinScore(a)>=cinScore(b)?a:b);
  const cinOnInk=cinContrast('#ffffff',cinInk)>=cinContrast('#170b20',cinInk)?'#ffffff':'#170b20';
  const cinematicColors=[cinematicSlide.light,cinematicSlide.dark,cinInk];
  const storefrontStyle = {
    ...(cinematicPalette?{'--cin-light':cinematicColors[0],'--cin-dark':cinematicColors[1],'--cin-ink':cinematicColors[2],'--cin-on-ink':cinOnInk,'--cin-card':cinematicColors[1]}:{}),
    ...storeDesignStyle(siteContent.storeDesign),
    '--font-serif': FONT_STACKS[siteContent.appearance.headingFont],
    '--font-sans': FONT_STACKS[siteContent.appearance.bodyFont],
    '--site-accent': siteContent.appearance.accent,
    '--site-button': siteContent.appearance.button,
    '--site-button-text': siteContent.appearance.buttonText,
    '--site-text': siteContent.appearance.text,
    '--site-body-scale': String(siteContent.appearance.bodyScale),
    '--site-heading-scale': String(siteContent.appearance.headingScale),
    '--site-hero-bg': siteContent.appearance.heroBackground,
    '--site-story-bg': siteContent.appearance.storyBackground,
    '--site-custom-bg': siteContent.appearance.customBackground,
    '--site-footer-bg': siteContent.appearance.footerBackground,
    '--jb-nav-bg': siteContent.themeExtras[siteContent.theme].navBackground,
    '--jb-nav-text': siteContent.themeExtras[siteContent.theme].navText,
    '--jb-nav-accent': siteContent.themeExtras[siteContent.theme].navAccent,
    '--jb-hero-ink': siteContent.themeExtras[siteContent.theme].heroText,
    '--jb-hero-accent': siteContent.themeExtras[siteContent.theme].heroAccent,
    '--val-nav-bg': siteContent.valentines.colors.navBackground,
    '--val-nav-text': siteContent.valentines.colors.navText,
    '--val-nav-accent': siteContent.valentines.colors.navAccent,
    '--val-page-bg': siteContent.valentines.colors.pageBackground,
    '--val-card-bg': siteContent.valentines.colors.cardBackground,
    '--val-hero-text': siteContent.valentines.colors.heroText,
    '--val-hero-accent': siteContent.valentines.colors.heroAccent,
    '--val-button-bg': siteContent.valentines.colors.buttonBackground,
    '--val-button-text': siteContent.valentines.colors.buttonText,
    '--val-custom-text': siteContent.valentines.colors.customText,
    '--val-footer-bg': siteContent.valentines.colors.footerBackground,
    '--val-footer-text': siteContent.valentines.colors.footerText,
    '--val-footer-accent': siteContent.valentines.colors.footerAccent,
    '--val-silhouette': siteContent.valentines.colors.silhouette,
    backgroundColor: siteContent.appearance.background,
    color: siteContent.appearance.text,
  } as CSSProperties;

  const renderCatalogue=(featuredOnly:boolean)=>{const shown=featuredOnly?featuredProducts:catalogueProducts;return (<main key={featuredOnly?"shop":"catalog"} data-studio-section="shop" data-flow-box="shop.section" id="shop-section" data-cinematic-shop={cinematicPalette?"on":undefined} data-catalog-page={!featuredOnly&&!androidApp ? "all-products" : undefined} className={`jb-shop-section customer-catalog relative isolate ${androidApp?"py-4 px-3 space-y-4":"py-16 px-4 sm:px-6 lg:px-8 space-y-10"}`}>
            
            {/* Catalog Section Header */}
            <div className="catalog-heading flex flex-col gap-4">
              {androidApp?<h2 className="text-lg font-semibold text-stone-900">{featuredOnly?"Featured products":appCategories.find(c=>c.id===selectedCategory)?.label||"All products"}</h2>:<div>
                <p className="text-[10px] uppercase tracking-[0.28em] text-stone-500 mb-3"><RichText value={siteContent.shop.eyebrow} presentation={siteContent.textPresentations[siteContent.theme]['shop.eyebrow']} editorSlot="shop.eyebrow"/></p>
                <h2 className="site-editable-heading font-serif font-normal text-stone-900" style={{ fontSize: `clamp(${2.2 * siteContent.appearance.headingScale}rem, ${4 * siteContent.appearance.headingScale}vw, ${3.2 * siteContent.appearance.headingScale}rem)` }}>
                  {featuredOnly?<RichText value={siteContent.shop.heading} presentation={siteContent.textPresentations[siteContent.theme]['shop.heading']} editorSlot="shop.heading"/>:<CustomerCopy id="catalog.title" fallback="All Products"/>}
                </h2>
                <p className="site-body-copy mt-1 max-w-xl">
                  <RichText value={siteContent.shop.description} presentation={siteContent.textPresentations[siteContent.theme]['shop.description']} editorSlot="shop.description"/>
                </p>
              </div>}

                {!featuredOnly&&!androidApp&&<input type="search" aria-label="Search the catalogue" placeholder="Search products…" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} className="catalog-search"/>}
              {/* Product category filters */}
              {!featuredOnly&&<div className="catalog-controls flex flex-wrap items-center gap-2">

                {!androidApp&&<div className="jb-shop-filter-strip flex flex-wrap items-center gap-1.5 bg-stone-100/80 p-1.5 rounded-2xl border border-stone-200">
                  {['ALL', ...shopCategories].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`jb-shop-filter px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                        selectedCategory === cat
                          ? 'jb-filter-selected bg-stone-900 text-white shadow-xs'
                          : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                      }`}
                    >
                      {cat === 'ALL' ? 'All Products' : categoryLabel(cat)}
                    </button>
                  ))}
                </div>}
                <div className={androidApp ? 'flex flex-wrap gap-2' : 'catalog-filter-wrap'}>
                  {!androidApp && <button type="button" popoverTarget="catalog-filter-options" aria-label="Filter products" title="Filter products" className="catalog-filter-trigger"><Filter size={18} aria-hidden="true"/></button>}
                  <div id="catalog-filter-options" popover={androidApp ? undefined : 'auto'} className={androidApp ? 'flex flex-wrap gap-2' : 'catalog-filter-menu'}>
                    <label className="text-xs font-medium"><CustomerCopy id="catalog.sort" fallback="Sort by"/> <select aria-label="Sort by" value={sortBy} onChange={e=>setSortBy(e.target.value)} className="ml-1 rounded border bg-white px-2 py-2"><option value="default">Default</option><option value="featured">Featured first</option><option value="newest">Newest</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name: A–Z</option></select></label><label className="text-xs font-medium">Availability <select aria-label="Availability filter" value={availability} onChange={e=>setAvailability(e.target.value)} className="ml-1 rounded border bg-white px-2 py-2"><option value="all">All</option><option value="in">In stock</option><option value="out">Out of stock</option></select></label>
                  </div>
                </div>
              </div>}
            </div>

            {catalogStatus === 'offline' && bouquets.length > 0 && (
              <div className="mb-5 border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900" role="status">
                We couldn't refresh the collection. Availability and prices will be checked when you place an order.
              </div>
            )}
            {/* Bouquets Grid */}
            {catalogStatus === 'loading' && bouquets.length === 0 ? (
              <div className="border border-stone-200 bg-[#FAF8F5] px-6 py-16 text-center" role="status">
                <p className="font-serif text-xl text-stone-800">{siteContent.storeDesign.loadingTitle}</p>
                <p className="mt-2 text-sm text-stone-500">{siteContent.storeDesign.loadingText}</p>
              </div>
            ) : catalogStatus === 'offline' && (bouquets.length === 0 || androidApp) ? (
              <div className="border border-stone-200 bg-[#FAF8F5] px-6 py-14 text-center" role="alert">
                <h3 className="font-serif text-2xl text-stone-900">Our collection is temporarily unavailable.</h3>
                <p className="mt-2 text-sm text-stone-600">We're having trouble loading products. Please try again.</p>
                <button type="button" onClick={async () => {
                  setCatalogStatus('loading');
                  const response = await apiGetBouquets();
                  if (response.connected) { setBouquets(response.bouquets); setCatalogStatus('ready'); }
                  else setCatalogStatus('offline');
                }} className="mt-6 bg-stone-900 px-6 py-3 text-xs font-semibold uppercase tracking-wide text-white hover:bg-stone-700">
                  Retry loading
                </button>
              </div>
            ) : shown.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-3xl border border-stone-200">
                <p className="text-stone-700 font-bold text-base">{featuredOnly?'More handcrafted gifts are in our full collection':bouquets.length===0?'Our collection is coming soon':selectedCategory === 'Gift Combos' && !bouquets.some(product => product.category === selectedCategory) ? 'Gift combos are coming soon' : 'No pieces found'}</p>
                <p className="text-stone-500 text-xs mt-1">{featuredOnly?'Browse all products to discover more.':bouquets.length===0?'New handcrafted arrangements will appear here.':'Try another category or search.'}</p>
                {!featuredOnly&&<button
                  onClick={() => {
                    setSelectedCategory('ALL');
                    setSearchQuery('');setAvailability('all');setSortBy('default');
                  }}
                  className="mt-4 px-5 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold"
                >
                  Reset filters
                </button>}
              </div>
            ) : (
              <div data-flow-box="shop.grid" className="jb-catalog-grid grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4 lg:gap-6">
                {shown.map((bouquet) => (
                  <BouquetCard
                    key={bouquet.id + (bouquet.listingSize ? ":" + bouquet.listingSize : "")}
                    bouquet={bouquet}
                    size={bouquet.listingSize}
                    isOwner={isOwner}
                    onSelect={() => navigateToProduct(bouquet, bouquet.listingSize)}
                    onAddToCart={(_,source) => handleAddToCart(bouquet, 1, bouquet.listingSize,source)}
                    saved={wishlist.ids.includes(bouquet.id)} wishlistBusy={wishlist.busy} onToggleWishlist={studioPreview?undefined:()=>void wishlist.toggle(bouquet.id)}
                    onQuickBuy={() => handleQuickBuy(bouquet, 1, bouquet.listingSize)}
                    onUpdatePhoto={handleUpdateBouquetImage}
                    reviewSummary={reviewSummaries[bouquet.id]}
                  />
                ))}
              </div>
            )}

          {featuredOnly&&<div className="text-center"><a href="/all-products" onClick={e=>{e.preventDefault();navigateCatalogue();}} className="inline-flex items-center gap-2 rounded border border-stone-400 px-6 py-3 text-sm font-semibold hover:bg-stone-100"><CustomerCopy id="shop.viewMore" fallback="View more"/><ArrowRight size={16}/></a></div>}</main>);};
  const pro=siteContent.studioPro||sanitizeStudioPro(null);
  const landingSlug=studioPreview?previewLanding:!productId&&!allProducts&&!profileOpen&&window.location.pathname.startsWith('/pages/')?window.location.pathname.slice(7).replace(/\/$/,''):'';
  const landing=pro.pages.find(p=>p.slug===landingSlug&&(studioPreview||p.enabled));
  if (!publishedReady && !studioPreview && !editorRoute) return <div className="min-h-screen grid place-items-center" role="status" aria-label="Loading Jame Bouquets"><p className="text-sm">Preparing your bouquets…</p></div>;
  if(studioPreview&&(!ownerChecked||!isOwner||!previewReady))return <div className="p-8 text-sm">{ownerChecked&&!isOwner?'Owner session required for preview.':'Preparing secure storefront preview…'}</div>;
  const overlayNavigation = siteContent.theme !== 'default' && !androidApp && !customOrdersOpen && !landingSlug && !profileOpen && !productId && !allProducts && window.location.pathname === '/' && siteContent.sections.visible.hero && siteContent.sections.order.includes('hero');
  const cinematicOverlay = cinematicPalette && !allProducts && !landingSlug && siteContent.sections.visible.hero && siteContent.sections.order.find(id=>siteContent.sections.visible[id]) === 'hero' && (window.location.pathname === '/' || studioPreview && !previewLanding);
  const storefrontNavigation = (<Navbar
            androidApp={androidApp&&!studioPreview}
            appAppearance={appAppearance.mode}
            onToggleAppAppearance={appAppearance.toggle}
            appShop={allProducts||Boolean(productId)||customOrdersOpen}
            hideSearch={allProducts&&!productId}
            appTracking={trackingPage||trackingModalOpen}
            appProfile={profileOpen||authModalOpen}
            theme={siteContent.theme}
            themeExtras={siteContent.themeExtras[siteContent.theme]}
            navigationLabels={siteContent.navigationLabels[siteContent.theme]}
            cartCount={cart.reduce((sum, it) => sum + it.quantity, 0)}
            onOpenCart={() => setCartDrawerOpen(true)}
            wishlistCount={wishlist.ids.length} onOpenWishlist={studioPreview?undefined:()=>setWishlistOpen(true)}
            onOpenTracking={() => {
              if(!studioPreview){window.location.assign('/track-order');return;}
              setPreselectedTrackingId(undefined);
              setTrackingModalOpen(true);
            }}
            onOpenAuth={(mode = 'login') => openAuth(mode)}
            onOpenOwnerModal={() => {
              if (isOwner) {
                setIsOwnerView(true);
              } else {
                setOwnerLoginModalOpen(true);
              }
            }}
            onNavigateToBuilder={navigateCustomOrders}
            onNavigateToShop={()=>navigateCatalogue()}
            onNavigateHome={goHome}
            navigationBoxes={siteContent.navigationBoxes}
            textLinks={siteContent.textLinks}
            onNavigateToStory={() => scrollToSection('ribbon-story')}
            activeUser={studioPreview?null:activeUser}
            onOpenProfile={openProfile}
            onLogoutUser={logoutProfileCustomer}
            isOwner={studioPreview?false:isOwner}
            onOpenOwnerDashboard={() => setIsOwnerView(true)}
            storeSettings={storeSettings}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            products={bouquets}
            cartIconUrl={siteContent.cartIconUrl}
            onSelectProduct={p=>{setSearchQuery('');navigateToProduct(p);}}
            onSearchSubmit={()=>navigateCatalogue('ALL',true)}
          />);

  return (
    <div className={`${editorRoute?'jb-editor-shell':adminWorkspace?'jb-admin-shell':'site-shell'} flex flex-col selection:bg-rose-100 selection:text-rose-900 ${editorRoute ? 'min-h-0' : 'min-h-screen'} ${androidApp&&!isOwnerView?'pb-24':''}`} style={adminWorkspace?undefined:storefrontStyle} data-studio-preview={studioPreview?'true':undefined} data-store-design={!adminWorkspace && siteContent.storeDesign.enabled ? "on" : "off"} data-cinematic-palette={cinematicPalette?'on':undefined} data-cinematic-overlay={cinematicOverlay?'on':undefined} data-site-theme={adminWorkspace?undefined:siteContent.theme} data-hover-lift={!adminWorkspace&&siteContent.effects.hoverLift ? "on" : "off"} data-festive-decor={!adminWorkspace&&siteContent.effects.enabled && siteContent.effects.illustrationEnabled ? "on" : "off"} data-illustration-placement={siteContent.effects.illustrationPlacement} data-festive-motion={!adminWorkspace&&siteContent.effects.enabled && siteContent.effects.artworkMotion ? "on" : "off"}>
      
      {cinematicPalette&&!studioPreview&&cinematicState.revision>0&&<div key={'cinematic-flow-'+cinematicState.revision} className="jb-cinematic-color-flow" aria-hidden="true" style={{'--cin-previous-light':siteContent.cinematicScenes[cinematicState.previous]?.light||cinematicSlide.light,'--cin-previous-dark':siteContent.cinematicScenes[cinematicState.previous]?.dark||cinematicSlide.dark} as CSSProperties}/>}
      {!editorRoute&&<style>{'.site-shell{--studio-radius:'+pro.tokens.radius+'px;--studio-gap:'+pro.tokens.gap+'px;--studio-shadow:'+({none:'none',soft:'0 4px 18px #00000018',strong:'0 12px 32px #00000033'}[pro.tokens.shadow])+'}'+flowStyles(siteContent.flowLayouts,siteContent.studioThemes.active||siteContent.theme)}</style>}
      <CanvasOffsetContext.Provider value={{theme:siteContent.studioThemes.active||siteContent.theme,offsets:siteContent.canvasOffsets,links:siteContent.textLinks}}><CustomerTextContext.Provider value={{text:siteContent.customerText || {},styles:siteContent.customerTextStyles || {},links:siteContent.textLinks}}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className={`fixed ${androidApp?"bottom-24":"bottom-6"} right-6 z-50 bg-stone-900 text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-2xl border border-stone-700 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3`}>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Separate, admin-only no-code editing workspace. */}
      {editorRoute ? (
        isOwner ? (
          <StudioErrorBoundary label="Website Studio">
            <Suspense fallback={<div className="p-8 text-sm">Loading Website Editor…</div>}><WebsiteStudio products={bouquets} onPublished={setSiteContent}
              onExit={() => window.location.assign('/?owner=dashboard')}/></Suspense>
          </StudioErrorBoundary>
        ) : (
          <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F4F0EB] px-6 text-center">
            <h1 className="font-serif text-3xl text-stone-900">Jame Bouquets Studio</h1>
            <p className="max-w-md text-sm text-stone-600">
              {ownerChecked ? 'This editor is available to the authenticated store owner only.' : 'Checking owner session…'}
            </p>
            {ownerChecked && <div className="flex gap-3">
              <button onClick={() => setOwnerLoginModalOpen(true)}
                className="bg-stone-900 px-5 py-3 text-xs font-medium text-white">Owner sign in</button>
              <button onClick={() => window.location.assign('/')}
                className="border border-stone-300 px-5 py-3 text-xs">Return to store</button>
            </div>}
          </div>
        )
      ) : isOwner && isOwnerView ? (
        <Suspense fallback={<div className="p-8 text-sm">Loading owner dashboard…</div>}><OwnerDashboard
          orderFeed={orderFeed}
          orders={orders}
          bouquets={bouquets}
          storeSettings={storeSettings}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onOrderDeleted={id=>{setOrders(old=>old.filter(o=>o.id!==id));setSelectedOrderForDetails(old=>old?.id===id?null:old);void apiGetBouquets().then(r=>{if(r.connected)setBouquets(r.bouquets);});}}
          onPaymentUpdated={updated=>{setOrders(old=>old.map(o=>o.id===updated.id?updated:o));setSelectedOrderForDetails(old=>old?.id===updated.id?updated:old);}}
          onOpenOrderDetails={(ord) => {setReadyShipIntent(false);setSelectedOrderForDetails(ord);}}
          onOpenBouquetEditor={(b) => {
            setBouquetToEdit(b || null);
            setBouquetEditorOpen(true);
          }}
          onDeleteBouquet={handleDeleteBouquet}
          onStockUpdated={updated => setBouquets(items => items.map(item => item.id === updated.id ? updated : item))}
          onUpdateSettings={async (newSettings) => {
            const result = await apiUpdateSettings(newSettings);
            if (!result.success || !result.settings) { showToast(result.error || 'Could not save settings.'); return false; }
            updateStoreSettings(result.settings);
            setSettings(result.settings);
            showToast(result.cleanupWarning || 'Settings saved!');
            return true;
          }}
          onLogoutOwner={handleLogoutOwner}
          onCloseDashboard={() => setIsOwnerView(false)}
          onOpenSiteEditor={() => window.location.assign('/admin/editor')}
        /></Suspense>
      ) : (
        /* CUSTOMER SHOP VIEW */
        <>
          {!studioPreview && !cartDrawerOpen && !checkoutModalOpen && !authModalOpen && !trackingModalOpen && !wishlistOpen && !profileOpen && !allProducts && (Boolean(productId)||window.location.pathname==='/') && (
            !productId && siteContent.rewardPopup && promotionActive(siteContent.rewardPopup,false)
              ? <PromotionPopup key="reward" reward config={siteContent.rewardPopup} product={false}/>
              : <PromotionPopup key="promotion" config={siteContent.promotion} product={Boolean(productId)}/>
          )}
          {/* Header & Navigation */}
          {overlayNavigation ? <div className="seasonal-hero-shell seasonal-fixed-nav">{storefrontNavigation}</div> : storefrontNavigation}
          {pro.pages.some(p=>p.enabled&&p.showInNav)&&<nav aria-label="Campaign pages" data-flow-box="navbar.campaigns" className="flex flex-wrap justify-center gap-4 border-b border-current/10 px-3 py-2 text-xs">{pro.pages.filter(p=>p.enabled&&p.showInNav).map(p=><a key={p.id} href={'/pages/'+p.slug} className="hover:underline">{p.title}</a>)}</nav>}
          {trackingPage ? ((!ownerChecked||historyLoading)&&!studioPreview?<AccountLoading/>:<Suspense fallback={<AccountLoading/>}><OrderTrackingModal isOpen page onClose={()=>window.location.assign('/')} orders={orders} activeUser={activeUser} storeSettings={storeSettings} preselectedOrderId={preselectedTrackingId} onSignIn={()=>openAuth('login')}/></Suspense>) : customOrdersOpen ? ((!ownerChecked||historyLoading)&&!studioPreview?<AccountLoading/>:<CustomOrdersPage theme={siteContent.theme} pricing={storeSettings.customPricing} deliveryFee={storeSettings.customPricing?.deliveryFee ?? storeSettings.deliveryFee} user={activeUser} orders={orders} onBack={goHome} onSignIn={()=>setAuthModalOpen(true)} onTrack={id=>{setPreselectedTrackingId(id);setTrackingModalOpen(true);}} onSubmit={async payload=>{
            if(studioPreview)throw new Error('Preview cannot submit enquiries.');
            const result=await apiSendCustomEnquiry(payload);

            return {orderNumber:result.orderNumber};
          }}/>) : landingSlug ? (landing?<StudioLanding key={landing.id} page={landing} pro={pro} products={bouquets} preview={studioPreview} onProduct={navigateToProduct}/>:<main className="mx-auto max-w-3xl p-12 text-center"><h1 className="text-2xl">Page unavailable</h1><a href="/all-products" className="mt-4 inline-block underline">Browse products</a></main>) : !studioPreview&&window.location.pathname.replace(/\/$/,'')==='/vipmembersfaq' ? <main className="mx-auto min-h-[55vh] max-w-3xl px-6 py-16 text-center"><h1 className="font-serif text-3xl">VIP Membership</h1><p className="mt-4 text-sm">Membership information is coming soon.</p><a className="mt-6 inline-block underline text-sm" href="/profile#rewards">View my rewards</a></main> : profileOpen&&studioPreview ? <ProfilePage preview user={{id:'studio-sample',name:'Sample Customer',email:'preview@example.invalid',createdAt:'2026-01-01'}} orders={[]} products={bouquets} wishlist={[]} onRemove={()=>{}} onTrack={()=>{}} onSignIn={()=>{}} onReview={()=>{}} onUser={()=>{}} onAdd={()=>{}} design={getProfileDesign(siteContent.profileDesign,siteContent.theme,siteContent.studioThemes.active)}/> : profileOpen&&!studioPreview ? (!ownerChecked||historyLoading?<AccountLoading/>:activeUser?<ProfilePage design={getProfileDesign(siteContent.profileDesign,siteContent.theme,siteContent.studioThemes.active)} key={activeUser.id} user={activeUser} orders={orders} products={bouquets} recentlyViewed={recentlyViewed} onLogout={()=>void logoutProfileCustomer()} wishlist={wishlist.ids} onRemove={id=>void wishlist.toggle(id)} onTrack={id=>window.location.assign('/track-order?track='+encodeURIComponent(id))} onSignIn={()=>setAuthModalOpen(true)} onReview={refreshReviewDisplays} onUser={setUser} onAdd={handleAddToCart}/>:<main className="mx-auto max-w-xl p-8 text-center"><h1 className="text-2xl">My account</h1><p className="my-4 text-sm">{ownerChecked?'Sign in to manage your account.':'Checking session…'}</p>{ownerChecked&&<button className="bg-[#650c2c] px-5 py-3 text-white" onClick={()=>setAuthModalOpen(true)}>Sign in</button>}</main>) : productId ? (
            bouquets.find(item => item.id === productId) ? (
              <ProductPage key={productId}
                accountId={activeUser?.id} savedPin={activeUser?.savedDeliveryAddresses?.[0]?.pincode}
                accountReady={ownerChecked} checkoutOpen={checkoutModalOpen} product={bouquets.find(item => item.id === productId)!}
                initialSize={isProductSize(productSize) ? productSize : undefined}
                products={bouquets} reviewSummaries={reviewSummaries} recentlyViewed={recentlyViewed} freeDeliveryThreshold={storeSettings.freeDeliveryThreshold}
                activeUserEmail={activeUser?.email}
                onSelectProduct={navigateToProduct} onBackToShop={navigateHome}
                onAddToCart={handleAddToCart} onBuyNow={handleQuickBuy}
                 saved={wishlist.ids.includes(productId)} wishlistBusy={wishlist.busy} onToggleWishlist={studioPreview?undefined:()=>void wishlist.toggle(productId)}
                onSignIn={() => setAuthModalOpen(true)}
                onReviewSubmitted={refreshReviewDisplays} showRecommendations={siteContent.storeDesign.showRecommendations}/>
            ) : (
              <main className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center gap-5 px-6 text-center">
                <h1 className="font-serif text-3xl text-stone-900">
                  {catalogStatus === 'loading' ? 'Loading the product…' : 'This product is unavailable.'}
                </h1>
                <p className="text-sm text-stone-600">The product may have been removed or the catalogue is temporarily unavailable.</p>
                <button onClick={() => navigateHome()} className="bg-stone-900 px-6 py-3 text-xs text-white">View collection</button>
              </main>
            )
          ) : allProducts?(androidApp?<>{renderAppCategories()}{renderCatalogue(false)}</>:renderCatalogue(false)):(<>
          {androidApp&&<>
            <ThemeBanner theme={siteContent.theme} config={siteContent.themeBanners[siteContent.theme]} editorPreview={false}/>
            <section className="mx-3 mt-3 flex min-h-32 overflow-hidden rounded-2xl border border-rose-100 bg-rose-50 text-stone-900">
              <div className="flex flex-1 flex-col items-start justify-center gap-2 p-4"><span className="text-[10px] font-semibold uppercase tracking-wider text-rose-700">Handmade gifts</span><h1 className="text-xl font-semibold leading-tight">Flowers that last forever.</h1><button onClick={()=>navigateCatalogue()} className="rounded-full bg-stone-900 px-4 py-2 text-xs font-semibold text-white">Shop now</button></div>
              {catalogStatus==='ready'&&bouquets.find(p=>p.featured&&p.imageUrl)?.imageUrl&&<OptimizedProductImage src={bouquets.find(p=>p.featured&&p.imageUrl)?.imageUrl || ''} widthHint={480} decoding="async" alt="" className="w-[40%] object-cover"/>}
            </section>
            {renderAppCategories()}
            {renderCatalogue(true)}
          </>}
          {/* Shared published homepage layout; the editor controls section order. */}
          {siteContent.sections.order.filter(id => siteContent.sections.visible[id] && (!androidApp || !['hero','collections','shop'].includes(id))).map(id => {
            if (id === 'hero') return (
              <div key={id} data-studio-section="hero" data-flow-box="hero.section">
                <div data-studio-section="banner" data-flow-box="banner.wrapper"><ThemeBanner theme={siteContent.theme} config={siteContent.themeBanners[siteContent.theme]} editorPreview={studioPreview}/></div>
                <div className={overlayNavigation ? "seasonal-hero-shell" : undefined}>
                {new URLSearchParams(window.location.search).get("hero") === "classic" ? <Hero
                content={siteContent.theme === 'valentines' ? siteContent.valentines.hero : siteContent.hero} headingScale={siteContent.appearance.headingScale} effects={siteContent.effects} theme={siteContent.theme}
                photoUrl={siteContent.themeMedia[siteContent.theme]}
                mobilePhotoUrl={siteContent.theme === 'valentines' ? siteContent.valentines.heroMobileImageUrl : siteContent.themeMobileMedia[siteContent.theme]}
                imageCrop={siteContent.heroCrop[siteContent.theme]}
                textPresentations={siteContent.textPresentations[siteContent.theme]}
                imagePosition={siteContent.heroImagePosition[siteContent.theme]}
                offer={siteContent.theme === 'default' ? undefined : siteContent.offers[siteContent.theme]}
                onExploreClick={() => scrollToSection('shop-section')}
                featuredProduct={bouquets.find(product => product.featured && isProductAvailable(product) && product.imageUrl) || null}
                onFeaturedClick={navigateToProduct}
                /> : siteContent.theme === "default" ? <CinematicHero studioPreview={studioPreview} onProducts={()=>navigateCatalogue()} onAbout={()=>scrollToSection("ribbon-story")} onCustom={navigateCustomOrders} scenes={siteContent.cinematicScenes} hint={siteContent.cinematicHint} initialIndex={cinematicIndex} onScene={setCinematicIndex} onExplore={() => scrollToSection("shop-section")} /> : <BouquetPoster theme={siteContent.theme} offer={siteContent.offers[siteContent.theme]} />}
                </div>
              </div>
            );
            if (id === 'collections') return (
              <CollectionShowcase key={id} editorPreview={studioPreview} content={siteContent.collections} categories={shopCategories} products={bouquets} catalogStatus={catalogStatus} headingScale={siteContent.appearance.headingScale} textPresentations={siteContent.textPresentations[siteContent.theme]}
                onCategoryClick={cat=>navigateCatalogue(cat)}/>
            );
            if (id === 'shop') return (
renderCatalogue(true)
            );
            if (id === 'reviews') return (
              <CustomerReviewsSection key={id} reviews={reviewHighlights} onSelect={productId => {
                const product = bouquets.find(item => item.id === productId);
                if (product) navigateToProduct(product);
              }}/>
            );
            if (id === 'custom') return null;
            if (id === 'story') return <RibbonStory key={id} content={siteContent.story} headingScale={siteContent.appearance.headingScale} effects={siteContent.effects} theme={siteContent.theme} textPresentations={siteContent.textPresentations[siteContent.theme]}/>;
            const block = siteContent.blocks.find(item => item.id === id);
            return block ? <div key={block.id} data-studio-section={block.id}><CustomPageBlock block={block}/></div> : null;
          })}

          </>)}

          {!androidApp && !studioPreview && !productId && !customOrdersOpen && (
            <nav aria-label="Gift guides" className="mx-auto flex max-w-5xl flex-wrap justify-center gap-x-6 gap-y-3 px-5 py-7 text-center text-sm">
              {giftGuides.map(guide => (
                <a key={guide.slug} href={`/guides/${guide.slug}.html`} className="underline underline-offset-4">
                  {guide.title}
                </a>
              ))}
            </nav>
          )}

          {/* Boutique Footer */}
          {!customOrdersOpen&&(<Footer
            theme={siteContent.theme}
            valentines={siteContent.theme === 'valentines' ? siteContent.valentines : undefined}
            themeExtras={siteContent.themeExtras[siteContent.theme]}
            textPresentations={siteContent.textPresentations[siteContent.theme]}
            storeSettings={storeSettings}
            content={siteContent.footer}
            isOwner={isOwner}
            onOpenOwnerLogin={() => {
              if (isOwner) {
                setIsOwnerView(true);
              } else {
                setOwnerLoginModalOpen(true);
              }
            }}
            onOpenTracking={() => {
              setPreselectedTrackingId(undefined);
              setTrackingModalOpen(true);
            }}
            onNavigateToShop={()=>navigateCatalogue()}
            onOpenPolicy={setPolicyOpen}
          />)}
        </>
      )}

      <Suspense fallback={<ModalLoading/>}>
      {wishlistOpen&&!studioPreview&&<WishlistDrawer ids={wishlist.ids} products={bouquets} busy={wishlist.busy} error={wishlist.error} onClose={()=>setWishlistOpen(false)} onSelect={p=>{setWishlistOpen(false);navigateToProduct(p);}} onRemove={id=>void wishlist.toggle(id)} onShop={()=>{setWishlistOpen(false);navigateCatalogue();}}/>}
      {!adminWorkspace&&!studioPreview&&cart.length>0&&!cartDrawerOpen&&!checkoutModalOpen&&!authModalOpen&&!wishlistOpen&&!trackingModalOpen&&!policyOpen&&!ownerLoginModalOpen&&<button type="button" onClick={()=>setCartDrawerOpen(true)} aria-label={'View Cart, '+cart.reduce((sum,i)=>sum+i.quantity,0)+' items'} className="fixed left-1/2 z-[45] flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-full bg-[#400719] px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_28px_rgba(64,7,25,0.28)] ring-1 ring-white/20 transition hover:bg-[#650c2c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4" style={{bottom:androidApp?'calc(82px + env(safe-area-inset-bottom, 0px))':'calc(24px + env(safe-area-inset-bottom, 0px))'}}><ShoppingBag size={18}/><span>View Cart</span><span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{cart.reduce((sum,i)=>sum+i.quantity,0)}</span><ArrowRight size={16}/></button>}
      {/* Cart Drawer */}
      {cartDrawerOpen && (
        <CartDrawer
          isOpen={cartDrawerOpen}
          onClose={() => setCartDrawerOpen(false)}
          cartItems={cart}
          onUpdateQuantity={handleUpdateCartQuantity}
          onRemoveItem={handleRemoveCartItem}
          onCheckout={() => {
            storefrontTransition('Opening delivery details…',()=>{
              setCartDrawerOpen(false);
              setDirectBuyItems(null);
              setPreferredDeliveryMode('standard');
              setCheckoutModalOpen(true);
            });
          }}
        />
      )}

      {/* Customer details only checkout */}
      {checkoutModalOpen && (
        <CheckoutModal
          isOpen={checkoutModalOpen}
          onClose={() => { setCheckoutModalOpen(false); setDirectBuyItems(null); }}
          initialDeliveryMode={directBuyItems?preferredDeliveryMode:'standard'}
          cartItems={directBuyItems ?? cart}
          storeSettings={storeSettings}
          activeUser={studioPreview?null:activeUser}
          onAddressSaved={user=>setUser(current=>current?.email===user.email?user:current)}
          onTrackOrder={orderNumber => {
            setCheckoutModalOpen(false);
            setDirectBuyItems(null);
            setPreselectedTrackingId(orderNumber);
            setTrackingModalOpen(true);
          }}
          onOrderSuccess={async (order) => {
            if(studioPreview)throw new Error('Preview cannot submit orders.');
            const savedOrder = await handleOrderSuccess(order);
            setPreselectedTrackingId(savedOrder.orderNumber);
            // Confirmation stays visible; the customer can track later with the order reference.
            return savedOrder;
          }}
        />
      )}

      {/* Order Tracking Modal (Order Placed | Pending | Delivered | Cancelled) */}
      {trackingModalOpen && !trackingPage && (
        (!ownerChecked||historyLoading)&&!studioPreview?<AccountLoading modal/>:<OrderTrackingModal
          isOpen={trackingModalOpen}
          onClose={() => setTrackingModalOpen(false)}
          orders={studioPreview?[]:orders}
          activeUser={studioPreview?null:activeUser}
          storeSettings={storeSettings}
          preselectedOrderId={preselectedTrackingId}
          onSignIn={() => setAuthModalOpen(true)}
        />
      )}

      {/* Customer Sign In / Register Modal with OTP & Password */}
      {authModalOpen && (
        <AuthModal
          onOpenPolicy={setPolicyOpen}
          isOpen={authModalOpen}
          initialMode={authInitialMode}
          onClose={() => { setAuthModalOpen(false); setAuthInitialMode('login'); if(['/login','/signup'].includes(location.pathname))history.replaceState(null,'','/'); }}
          onAdminLoginSuccess={handleOwnerLoginSuccess}
          onLoginSuccess={async (u) => {
            setUser(u);
            setOrders([]);
            showToast(`Welcome back, ${u.name}!`);
          }}
          onRegisterSuccess={() => {
            signupPromptDisplayed.current = true;
            try { localStorage.setItem('jb-signup-prompt-shown-v1', '1'); } catch {}

          }}
        />
      )}

      {/* Owner Login Modal */}
      {ownerLoginModalOpen && (
        <OwnerLoginModal
          isOpen={ownerLoginModalOpen}
          onClose={() => setOwnerLoginModalOpen(false)}
          onOwnerLoginSuccess={handleOwnerLoginSuccess}
        />
      )}

      {/* Owner's Customer Details & Payment Modal */}
      {selectedOrderForDetails && (
        <OrderDetailsModal
          key={selectedOrderForDetails.id}
          order={selectedOrderForDetails}
          readyShipIntent={readyShipIntent}
          onShipmentUpdated={updated=>{setReadyShipIntent(false);setSelectedOrderForDetails(updated);setOrders(current=>current.map(o=>o.id===updated.id?updated:o));}}
          onClose={() => {setReadyShipIntent(false);setSelectedOrderForDetails(null);}}
          onUpdateStatus={handleUpdateOrderStatus}
        />
      )}

      {policyOpen && <StorePolicies selected={policyOpen} onSelect={setPolicyOpen} onClose={() => setPolicyOpen(null)} policyCopy={siteContent.policyCopy}/>}
      {/* Bouquet Editor Modal (Add/Edit) */}
      {bouquetEditorOpen && (
        <BouquetEditorModal
          isOpen={bouquetEditorOpen}
          onClose={() => {
            setBouquetEditorOpen(false);
            setBouquetToEdit(null);
          }}
          bouquetToEdit={bouquetToEdit}
          productCategories={productCategories}
          onSave={handleSaveBouquet}
        />
      )}

      </Suspense>
      {!adminWorkspace&&!editorRoute&&!studioPreview&&<JameChatbot android={androidApp} customerKey={activeUser?.id} onSignIn={()=>setAuthModalOpen(true)} hidden={cartDrawerOpen||checkoutModalOpen||authModalOpen||wishlistOpen||trackingModalOpen||Boolean(policyOpen)||ownerLoginModalOpen}/>}
      {!editorRoute&&!studioPreview&&androidApp&&<LegacyAppUpdate/>}
      </CustomerTextContext.Provider></CanvasOffsetContext.Provider>
    </div>
  );
}
