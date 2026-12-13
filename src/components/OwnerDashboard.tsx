import {CreditCard,Palette,Tags} from 'lucide-react';
import {visiblePoll} from '../services/visiblePoll';
import {chatRequest as chatbotRequest} from '../services/chatbot';
import ChatbotAdmin from './ChatbotAdmin';
import GrievancePanel from './GrievancePanel';
import MarketingPanel from './MarketingPanel';
import {canSetManualStatus,paymentReviewDue} from '../../shared/accountOrderRules';
import { canAdjustStock, stockStatus } from '../../shared/stockRules';
import AdminTrustedDevices from './AdminTrustedDevices';
import {FULFILMENT_STATUSES,orderStatusLabel,PREPARATION_STATUSES} from '../../shared/accountOrderRules';
import AppDownloadsCard from './AppDownloadsCard';
import {AccountDeletionManager,RewardCustomerList} from './RewardRestrictions';
import RewardManager from './RewardManager';
import {apiDeleteOrder,apiMarkOrderPaid,apiMarkOrderUnpaid} from '../services/api';
import SheetSyncButton from './SheetSyncButton';
import {apiSetCouponActive} from '../services/api';
import BlogEditor from './BlogEditor';
import AboutEditor from './AboutEditor';
import SeoCollectionEditor from './SeoCollectionEditor';
import { useState, useEffect, type FormEvent } from 'react';
import { 
  Package, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  DollarSign, 
  Search, 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  LogOut, 
  Sliders, 
  ArrowLeft, 
  ShieldCheck, 
  Phone, 
  QrCode, 
  Save, 
  Check, 
  Sparkles,
  RefreshCw,
  Cloud,
  Database,
  Users,
  Mail,
  MapPin,
  ExternalLink,
  AlertTriangle,
  Layers,
  ArrowRight,
  ShieldAlert,
  Tag,
  LayoutDashboard,
  Menu,
  X
} from 'lucide-react';
import { Order, OrderStatus, RibbonBouquet, StoreSettings, UserAccount, Coupon } from '../types';
import { PRODUCT_SIZE_LABELS, normalizeProductSizes, hasProductSizes, productSizeFor, discountPercent } from '../../shared/productSizes';
import CustomerInsights from './CustomerInsights';
import CustomPricingEditor from './CustomPricingEditor';
import { DEFAULT_CUSTOM_PRICING } from '../../shared/customPricing';
import ReviewModerationPanel from './ReviewModerationPanel';
import { isCloudinaryUrl, uploadImageToCloudinary } from '../services/cloudinary';
import {
  checkMongoStatus,
  apiGetCustomers,
  type MongoStatusResponse,
  apiGetCoupons,
  apiSaveCoupon,
  apiDeleteCoupon,
  apiAdjustStock,
} from '../services/api';

interface OwnerDashboardProps {
  orders: Order[];
  bouquets: RibbonBouquet[];
  storeSettings: StoreSettings;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onOrderDeleted:(id:string)=>void;
  onPaymentUpdated:(order:Order)=>void;
  onOpenOrderDetails: (order: Order) => void;
  onOpenBouquetEditor: (bouquet?: RibbonBouquet) => void;
  onDeleteBouquet: (id: string) => void;
  onStockUpdated: (bouquet: RibbonBouquet) => void;
  onUpdateSettings: (settings: StoreSettings) => Promise<boolean>;
  onLogoutOwner: () => void;
  onCloseDashboard: () => void;
  onOpenSiteEditor: () => void;
}

export default function OwnerDashboard({
  orders,
  bouquets,
  storeSettings,
  onUpdateOrderStatus,
  onOrderDeleted,
  onPaymentUpdated,
  onOpenOrderDetails,
  onOpenBouquetEditor,
  onDeleteBouquet,
  onStockUpdated,
  onUpdateSettings,
  onLogoutOwner,
  onCloseDashboard,
  onOpenSiteEditor,
}: OwnerDashboardProps) {
  const [rewardCustomerFilter,setRewardCustomerFilter]=useState<'all'|'restricted'>('all');
  const [mobileNavOpen,setMobileNavOpen]=useState(false);
  const [activeTab, setActiveTab] = useState<'orders' | 'catalog' | 'stock' | 'customers' | 'coupons' | 'rewards' | 'rewardCustomers' | 'accountDeletion' | 'reviews' | 'blog' | 'about' | 'seoCollections' | 'customPricing' | 'grievances' | 'chatbot' | 'marketing' | 'payments' | 'brand' | 'categories' | 'settings'>('orders');
  const [newComplaintCount,setNewComplaintCount]=useState(0);
  const [complaintRefresh,setComplaintRefresh]=useState(0);
  useEffect(()=>{let live=true;const refresh=()=>chatbotRequest<{count:number}>('/admin/chatbot/complaints/count').then(r=>{if(live)setNewComplaintCount(r.count)}).catch(()=>{});const stop=visiblePoll(refresh,30000);return()=>{live=false;stop();}},[complaintRefresh]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [catalogSearch,setCatalogSearch]=useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFrom, setOrderFrom] = useState('');
  const [orderTo, setOrderTo] = useState('');

  // Customers & MongoDB states
  const [customers, setCustomers] = useState<UserAccount[]>([]);
  const [mongoStatus, setMongoStatus] = useState<MongoStatusResponse | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponStatusBusy,setCouponStatusBusy]=useState<string|null>(null);
  const [couponEditingId, setCouponEditingId] = useState<string | null>(null);
  const [couponForm, setCouponForm] = useState<Coupon>({ id: '', code: '', discountType: 'PERCENT', discountValue: 10, expiresAt: '', applicableProductIds: [], usageLimitPerCustomer: undefined, firstOrderOnly: false, active: true, createdAt: '', updatedAt: '' });

  // Load customers and check MongoDB connection status
  useEffect(() => {
    const loadCustomersAndStatus = async () => {
      // 1. Check MongoDB status
      try {
        const status = await checkMongoStatus();
        setMongoStatus(status);
      } catch (err) {
        console.warn('Could not check MongoDB status:', err);
      }

      // 2. Fetch customers from the authenticated owner API only
      try {
        const res = await apiGetCustomers();
        setCustomers(res.connected ? res.customers : []);
      } catch {
        setCustomers([]);
      }
      try { const cRes = await apiGetCoupons(); if (cRes.connected) setCoupons(cRes.coupons); } catch { setCoupons([]); }
    };

    loadCustomersAndStatus();
  }, []);

  // Editable settings form
  const [paymentBusy,setPaymentBusy]=useState('');
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(storeSettings);
  const [newCategory, setNewCategory] = useState('');
  const [stockAmounts, setStockAmounts] = useState<Record<string, string>>({});
  const [stockBusy, setStockBusy] = useState<string | null>(null);
  const [stockDetail, setStockDetail] = useState<RibbonBouquet | null>(null);
  const adjustStock = async (b: RibbonBouquet, direction: 'add' | 'reduce') => {
    const amount = Number(stockAmounts[b.id]);
    if (stockBusy !== null || !canAdjustStock(b.stockLeft, amount, direction)) return;
    setStockBusy(b.id);
    try {
      const result = await apiAdjustStock(b.id, amount, direction);
      if (result.success && result.bouquet) {
        onStockUpdated(result.bouquet);
        setStockAmounts(old => ({ ...old, [b.id]: '' }));
      } else alert(result.error || 'Stock update failed. Refresh the page and try again.');
    } finally { setStockBusy(null); }
  };
  useEffect(() => setSettingsForm(storeSettings), [storeSettings]);
  const [settingsSavedMessage, setSettingsSavedMessage] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState('');

  const handleLogoUpload = async (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setLogoUploadError('Choose a PNG, JPG or WebP logo.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLogoUploadError('Maximum file size is 5 MB.');
      return;
    }
    setLogoUploading(true);
    setLogoUploadError('');
    try {
      const upload = await uploadImageToCloudinary(file, 'jame_bouquets_branding');
      setSettingsForm(current => ({ ...current, logoUrl: upload.url }));
    } catch (err: any) {
      setLogoUploadError(err?.message || 'Unable to upload the brand logo.');
    } finally {
      setLogoUploading(false);
    }
  };

  // Analytics Metrics
  const overdueReviews=orders.filter(order=>(paymentReviewDue(order)??Infinity)<=Date.now());
  const totalOrdersCount = orders.length;
  const pendingOrdersCount = orders.filter((o) => o.status === 'Pending').length;
  const deliveredOrdersCount = orders.filter((o) => o.status === 'Delivered').length;
  const cancelledOrdersCount = orders.filter((o) => o.status === 'Cancelled').length;
  const orderPlacedCount = orders.filter((o) => o.status === 'Order Placed').length;

  const totalRevenue = orders
    .filter((o) => o.status !== 'Cancelled' && o.orderType !== 'Custom')
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const customQuotesToReview=orders.filter(o=>o.orderType==='Custom'&&!o.customDetails?.finalPrice&&o.status!=='Cancelled').length;
  const indiaMonthKey=(value:string|Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit'}).format(new Date(value)).slice(0,7);
  const monthSeries=Array.from({length:6},(_,index)=>{
    const date=new Date(new Date().getFullYear(),new Date().getMonth()-5+index,1);
    const key=indiaMonthKey(date);
    const value=orders.filter(order=>order.orderType!=='Custom'&&order.status!=='Cancelled'&&indiaMonthKey(order.createdAt)===key).reduce((sum,order)=>sum+order.totalAmount,0);
    return {label:new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',month:'short'}).format(date),value};
  });
  const maxMonthlyValue=Math.max(1,...monthSeries.map(month=>month.value));
  const statusSeries=[
    {label:'Pending',value:orders.filter(o=>o.status==='Pending'||o.status==='Confirmed').length,color:'bg-amber-400'},
    {label:'Order placed',value:orderPlacedCount,color:'bg-sky-500'},
    {label:'Ready to ship',value:orders.filter(o=>o.status==='Ready for Ship').length,color:'bg-violet-500'},
    {label:'Delivered',value:deliveredOrdersCount,color:'bg-emerald-500'},
    {label:'Cancelled',value:cancelledOrdersCount,color:'bg-rose-500'},
  ];
  const maxStatusCount=Math.max(1,...statusSeries.map(item=>item.value));
  const tabTitles:Record<typeof activeTab,string>={orders:'Dashboard',catalog:'Products',stock:'Stock Manager',customers:'Customer insights',coupons:'Offers',rewards:'Rewards',rewardCustomers:'Reward customers',accountDeletion:'Account deletion',reviews:'Reviews',blog:'Blog',about:'About Us',seoCollections:'SEO pages',customPricing:'Custom Order Pricing',grievances:'Grievances',chatbot:'Chatbot',marketing:'Email campaigns',payments:'Payment Settings',brand:'Brand Identity',categories:'Product Categories',settings:'Settings'};
  const sidebarGroups=[
    {heading:'OVERVIEW',items:[{tab:'orders' as const,label:'Dashboard',icon:LayoutDashboard,count:null}]},
    {heading:'COMMERCE',items:[{tab:'customers' as const,label:'Customers',icon:Users,count:customers.length},{tab:'catalog' as const,label:'Products',icon:Layers,count:bouquets.length},{tab:'stock' as const,label:'Stock manager',icon:Package,count:null},{tab:'coupons' as const,label:'Offers',icon:Tag,count:null},{tab:'rewards' as const,label:'Rewards',icon:Sparkles,count:null}]},
    {heading:'MARKETING',items:[{tab:'marketing' as const,label:'Email campaigns',icon:Mail,count:null}]},
    {heading:'STUDIO',items:[{tab:'reviews' as const,label:'Reviews',icon:CheckCircle2,count:null},{tab:'blog' as const,label:'Blog',icon:Edit,count:null},{tab:'about' as const,label:'About us',icon:Mail,count:null},{tab:'seoCollections' as const,label:'SEO pages',icon:Search,count:null},{tab:'customPricing' as const,label:'Custom order pricing',icon:DollarSign,count:null}]},
    {heading:'STORE',items:[
      {tab:'payments' as const,label:'Payment Settings',icon:CreditCard,count:null},
      {tab:'brand' as const,label:'Brand Identity',icon:Palette,count:null},
      {tab:'categories' as const,label:'Product Categories',icon:Tags,count:null},
    ]},
    {heading:'ADMIN',items:[{tab:'grievances' as const,label:'Grievances',icon:Mail,count:null},{tab:'chatbot' as const,label:'Chatbot',icon:Mail,count:newComplaintCount||null},{tab:'accountDeletion' as const,label:'Account deletion',icon:ShieldAlert,count:null},{tab:'settings' as const,label:'Settings',icon:Sliders,count:null}]},
  ];

  // Filtered Orders
  const filteredOrders = orders.filter((order) => {
    const matchesStatus = statusFilter === 'ALL' || order.status === statusFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (q === 'custom' && order.orderType === 'Custom') ||
      order.orderNumber.toLowerCase().includes(q) ||
      order.customer.fullName.toLowerCase().includes(q) ||
      String(order.customer.email || '').toLowerCase().includes(q) ||
      order.customer.phone.includes(q) ||
      order.customer.deliveryAddress.toLowerCase().includes(q);
    const day = new Date(order.createdAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    return matchesStatus && matchesSearch && (!orderFrom || day >= orderFrom) && (!orderTo || day <= orderTo);
  });

  useEffect(()=>{setSettingsSavedMessage(false);setLogoUploadError('')},[activeTab]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsSavedMessage(false);
    if(logoUploading)return;
    const fields: (keyof StoreSettings)[] =
      activeTab==='payments' ? ['prepaidPaymentHours','upiId','upiName','prepaidQrUrl','codHandlingCharge'] :
      activeTab==='brand' ? ['storeName','logoUrl'] :
      activeTab==='categories' ? ['productCategories'] :
      ['freeDeliveryThreshold','preparationDays','standardDeliveryEnabled','expressDeliveryEnabled','phone','whatsapp','address'];
    const changes=Object.fromEntries(fields.map(key=>[key,settingsForm[key]]));
    const ok = await onUpdateSettings({ ...storeSettings, ...changes });
    if (ok) {
      setSettingsSavedMessage(true);
      setTimeout(() => setSettingsSavedMessage(false), 3000);
    }
  };

  const handleSaveCustomPricing = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsSavedMessage(false);
    const ok = await onUpdateSettings({ ...storeSettings, customPricing: settingsForm.customPricing || DEFAULT_CUSTOM_PRICING });
    if (ok) {
      setSettingsSavedMessage(true);
      setTimeout(() => setSettingsSavedMessage(false), 3000);
    }
  };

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
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F5F9] text-slate-800">
      {mobileNavOpen&&<button type="button" aria-label="Close navigation" onClick={()=>setMobileNavOpen(false)} className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"/>}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${mobileNavOpen?'translate-x-0':'-translate-x-full'}`}>
        <div className="flex h-[72px] items-center justify-between border-b border-slate-100 px-5">
          <div className="flex min-w-0 items-center gap-3">
            {storeSettings.logoUrl?<img src={storeSettings.logoUrl} alt="" className="h-9 w-9 rounded-full object-cover"/>:<span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#400719] font-serif text-sm text-white">JM</span>}
            <div className="min-w-0"><p className="truncate font-serif text-[15px] font-semibold text-slate-900">{storeSettings.storeName||'Jame Bouquets'}</p><p className="text-[10px] tracking-wide text-slate-500">OWNER WORKSPACE</p></div>
          </div>
          <button type="button" aria-label="Close navigation" onClick={()=>setMobileNavOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><X size={17}/></button>
        </div>
        <nav aria-label="Owner dashboard sections" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {sidebarGroups.map(group=><div key={group.heading}>
            <p className="mb-2 px-3 text-[9px] font-bold tracking-[.18em] text-slate-400">{group.heading}</p>
            <div className="space-y-1">{group.items.map(item=>{
              const active=activeTab===item.tab;
              return <button key={item.label} type="button" onClick={()=>{setActiveTab(item.tab);setMobileNavOpen(false);}} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[12px] transition ${active?'bg-[#400719]/[.07] font-semibold text-[#650c2c]':'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                <item.icon size={16} strokeWidth={1.8}/><span className="flex-1">{item.label}</span>{item.count!==null&&<span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[9px] ${item.tab==='chatbot'?'bg-red-600 text-white':active?'bg-white text-[#650c2c]':'bg-slate-100 text-slate-500'}`}>{item.count}</span>}
              </button>;
            })}</div>
          </div>)}
        </nav>
        <div className="space-y-2 border-t border-slate-100 p-3">
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[10px] text-slate-600"><span className={`h-2 w-2 rounded-full ${mongoStatus?.connected?'bg-emerald-500':'bg-amber-500'}`}/>{mongoStatus?.connected?'Database connected':'Database unavailable'}</div>
          <button onClick={()=>{onCloseDashboard();setMobileNavOpen(false);}} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"><ArrowLeft size={15}/>Back to store</button>
          <button onClick={onOpenSiteEditor} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"><Edit size={15}/>Website editor</button>
          <button onClick={()=>window.location.assign('/admin/editor?mode=themes')} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"><Sparkles size={15}/>Theme manager</button>
          <button onClick={onLogoutOwner} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50"><LogOut size={15}/>Sign out</button>
        </div>
      </aside>
      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button type="button" aria-label="Open navigation" onClick={()=>setMobileNavOpen(true)} className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"><Menu size={18}/></button>
            <div className="hidden min-w-0 sm:block"><p className="text-[10px] uppercase tracking-[.16em] text-slate-400">Jame Bouquets</p><p className="truncate text-sm font-semibold text-slate-800">{tabTitles[activeTab]}</p></div>
            <label className="ml-auto flex max-w-xl flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-400 focus-within:border-slate-300 focus-within:bg-white">
              <Search size={16}/><input value={orderSearch} onChange={event=>setOrderSearch(event.target.value)} placeholder="Search orders by name, phone or ID" className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"/>
            </label>
            <button onClick={()=>setActiveTab('settings')} className="hidden rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex">Settings</button>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 space-y-6">
        {overdueReviews.length>0&&<section role="alert" className="mb-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          <strong>Payment review overdue ({overdueReviews.length})</strong>
          <p>Submitted over 24 hours ago. Check the receiving account before accepting or rejecting each payment.</p>
          <div className="flex flex-wrap gap-3">{overdueReviews.map(o=><button type="button" key={o.id} className="underline" onClick={()=>onOpenOrderDetails(o)}>{o.orderNumber}</button>)}</div>
        </section>}
        {/* Sync result banner */}
        {syncNotice && (
          <div className="p-4 bg-stone-900 text-stone-100 rounded-2xl shadow-xl border border-stone-700 flex items-center justify-between gap-3 text-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{syncNotice}</span>
            </div>
            <button
              onClick={() => setSyncNotice(null)}
              className="text-stone-400 hover:text-white text-xs cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-slate-400">Dashboard / {tabTitles[activeTab]}</p><h1 className="mt-1 font-serif text-3xl font-medium text-slate-900">{tabTitles[activeTab]}</h1></div>
          {activeTab==='orders'&&<p className="text-xs text-slate-500">Orders, customers and studio activity at a glance.</p>}
        </div>

        {activeTab==='orders'&&<>
          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(250px,.8fr)]">
            <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full bg-[#650c2c]/[.035]"/>
              <div className="relative flex flex-col justify-between gap-7">
                <div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#8a6670]">Jame Bouquets · Studio overview</p><h2 className="mt-3 max-w-xl font-serif text-3xl leading-tight text-slate-900 sm:text-4xl">Welcome back,<br/><span className="text-[#650c2c]">{storeSettings.storeName||'Jame Bouquets'}</span></h2><p className="mt-3 max-w-lg text-sm text-slate-500">Here’s a quick look at your orders and today’s store activity.</p></div>
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                  <div className="rounded-2xl bg-slate-50 p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Total orders</p><p className="mt-2 text-2xl font-semibold text-slate-900">{totalOrdersCount}</p><p className="mt-1 text-[10px] text-slate-500">{orderPlacedCount} placed</p></div>
                  <div className="rounded-2xl bg-amber-50/80 p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">Pending</p><p className="mt-2 text-2xl font-semibold text-amber-800">{pendingOrdersCount}</p><p className="mt-1 text-[10px] text-amber-700/80">Needs attention</p></div>
                  <div className="rounded-2xl bg-emerald-50/80 p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Delivered</p><p className="mt-2 text-2xl font-semibold text-emerald-800">{deliveredOrdersCount}</p><p className="mt-1 text-[10px] text-emerald-700/80">Fulfilled orders</p></div>
                  <div className="rounded-2xl bg-rose-50/80 p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-rose-700">Order value</p><p className="mt-2 text-2xl font-semibold text-rose-900">₹{totalRevenue.toLocaleString('en-IN')}</p><p className="mt-1 text-[10px] text-rose-700/80">Product orders only</p></div>
                </div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <button type="button" onClick={()=>{setActiveTab('orders');setStatusFilter('ALL');setOrderSearch('Custom');}} className="group rounded-3xl border border-rose-100 bg-[#fff9fa] p-5 text-left shadow-sm transition hover:border-rose-200 hover:shadow-md">
                <div className="flex items-start justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-[#8b1736]"><AlertTriangle size={18}/></span><ArrowRight size={16} className="text-rose-400 transition group-hover:translate-x-1"/></div>
                <p className="mt-5 text-xs text-slate-500">Custom quotes to review</p><p className="mt-1 text-3xl font-semibold text-slate-900">{customQuotesToReview}</p><p className="mt-1 text-[11px] text-slate-500">Call to confirm details and final price</p>
              </button>
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-slate-400">Customer base</p><p className="mt-2 text-3xl font-semibold text-slate-900">{customers.length.toLocaleString('en-IN')}</p></div><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700"><Users size={17}/></span></div>
                <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">Registered customers in your store</p>
              </div>
            </div>
          </section>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start justify-between gap-4"><div><h3 className="text-sm font-semibold text-slate-900">Monthly order value</h3><p className="mt-1 text-[11px] text-slate-500">Product orders · custom enquiries excluded</p></div><span className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-500">Last 6 months</span></div>
              <div className="mt-6 flex h-44 items-end gap-3 border-b border-slate-100 px-1 sm:gap-5">{monthSeries.map((month,index)=><div key={month.label+index} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><div className="flex h-[82%] w-full items-end justify-center"><div title={'₹'+month.value.toLocaleString('en-IN')} className={'w-full max-w-10 rounded-t-lg transition-all '+(index===monthSeries.length-1?'bg-[#650c2c]':'bg-rose-200')} style={{height:Math.max(4,(month.value/maxMonthlyValue)*100)+'%'}}/></div><span className="pb-2 text-[10px] text-slate-400">{month.label}</span></div>)}</div>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500"><span className="h-2 w-2 rounded-full bg-[#650c2c]"/><span>Order value</span><span className="ml-auto font-semibold text-slate-700">₹{totalRevenue.toLocaleString('en-IN')} total</span></div>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div><h3 className="text-sm font-semibold text-slate-900">Order status</h3><p className="mt-1 text-[11px] text-slate-500">Current orders by status</p></div>
              <div className="mt-6 space-y-4">{statusSeries.map(item=><div key={item.label}><div className="mb-1.5 flex items-center justify-between text-[11px]"><span className="text-slate-600">{item.label}</span><span className="font-medium text-slate-800">{item.value}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={'h-full rounded-full '+item.color} style={{width:Math.max(0,(item.value/maxStatusCount)*100)+'%'}}/></div></div>)}</div>
              <p className="mt-5 border-t border-slate-100 pt-4 text-[10px] leading-relaxed text-slate-400">Custom estimates remain separate until a final price is set.</p>
            </div>
          </section>
          <AppDownloadsCard/>
        </>}

        <div key={activeTab} className="jb-admin-tab-motion">
        {activeTab === 'stock' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between"><h3 className="font-serif text-2xl">Stock Manager</h3>              <button
                id="post-new-bouquet-btn"
                onClick={() => onOpenBouquetEditor()}
                className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-rose-700 text-white font-bold text-xs uppercase tracking-wider transition-colors shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button></div>
            <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="bg-stone-100 text-xs uppercase"><tr><th className="p-3">Product name</th><th className="p-3">Category</th><th className="p-3">Stock</th><th className="p-3">Actions</th></tr></thead>
                <tbody>{bouquets.map(b => (
                  <tr key={b.id} className="border-t border-stone-100">
                    <td className="p-3 font-medium">{b.title}</td>
                    <td className="p-3">{b.category}</td>
                    <td className={`p-3 font-bold ${typeof b.stockLeft === 'number' && b.stockLeft < 3 ? 'text-red-700' : 'text-stone-800'}`}>
                      {b.stockLeft ?? 'Not set'} · {stockStatus(b)}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button type="button" className="underline text-xs" onClick={() => setStockDetail(b)}>View details</button>
                        <input aria-label={`Adjust quantity for ${b.title}`} type="number" min="1" step="1" placeholder="Qty" className="w-16 rounded border px-2 py-1"
                          value={stockAmounts[b.id] ?? ''} onChange={e => setStockAmounts(old => ({...old, [b.id]: e.target.value}))}/>
                        <button type="button" disabled={stockBusy !== null || !canAdjustStock(b.stockLeft, Number(stockAmounts[b.id]), 'reduce')}
                          className="rounded border border-rose-600 px-3 py-1.5 text-xs font-medium text-rose-700 disabled:opacity-40"
                          onClick={() => void adjustStock(b, 'reduce')}>Reduce stock</button>
                        <button type="button" disabled={stockBusy !== null || !canAdjustStock(b.stockLeft, Number(stockAmounts[b.id]), 'add')}
                          className="rounded bg-stone-900 px-3 py-1.5 text-xs text-white disabled:opacity-40"
                          onClick={() => void adjustStock(b, 'add')}>Add stock</button>
                      </div>
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            {stockDetail && (
              <div role="dialog" aria-modal="true" aria-label="Product details" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onClick={() => setStockDetail(null)}>
                <div className="max-h-[85vh] w-full max-w-lg overflow-auto rounded-xl bg-white p-6" onClick={e => e.stopPropagation()}>
                  <div className="flex items-center justify-between"><h3 className="font-serif text-xl">{stockDetail.title}</h3><button type="button" onClick={() => setStockDetail(null)}>Close</button></div>
                  <img src={stockDetail.imageUrl} alt={stockDetail.title} className="my-4 h-40 w-full object-contain"/>
                  <p className="text-sm">Category: {stockDetail.category}</p>
                  <p className="text-sm">Stock: {stockDetail.stockLeft ?? 'Not set'}</p>
                  <p className="text-sm">Price: ₹{stockDetail.price}</p>
                  <p className="text-sm">Delivery: calculated from destination PIN and packed parcel.</p>
                  <p className="mt-2 text-sm">{stockDetail.description}</p>
                  <p className="mt-2 text-sm">Variants: {stockDetail.ribbonColors?.join(', ')}</p>
                  <div className="mt-3 space-y-1">{stockDetail.sizeOptions?.map(size => <p key={size.size} className="text-sm">{size.name || size.size}: ₹{size.price}, {size.flowerCount} flowers</p>)}</div>
                  <button type="button" className="mt-4 rounded bg-stone-900 px-4 py-2 text-white" onClick={() => { setStockDetail(null); onOpenBouquetEditor(stockDetail); }}>Edit product details</button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 1: ORDERS LIST & STATUS MANAGEMENT */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <SheetSyncButton kind="orders"/>
            
            {/* Filter & Search Bar */}
            <div className="bg-white rounded-2xl p-4 border border-stone-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              
              {/* Status Pills */}
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', ...FULFILMENT_STATUSES] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setStatusFilter(filter)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      statusFilter === filter
                        ? 'bg-rose-700 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    {filter === 'ALL' ? 'All Orders' : filter}
                  </button>
                ))}
              </div>

              {/* Search input */}
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search email, phone, order ID..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/50 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 mb-4 text-xs"><label>From <input type="date" value={orderFrom} onChange={e=>setOrderFrom(e.target.value)} /></label><label>To <input type="date" min={orderFrom || undefined} value={orderTo} onChange={e=>setOrderTo(e.target.value)} /></label><button onClick={()=>{setOrderFrom('');setOrderTo('');}}>Clear dates</button></div>
            <details className="mb-4 rounded-xl border border-stone-200 bg-white p-3 text-xs text-stone-600"><summary className="cursor-pointer font-semibold">ID format guide</summary><p className="mt-2">Customer: C-DDMMYY#Serial — C-010126#73 means customer 73, registered 1 January 2026.</p><p className="mt-1">Order: O-DDMMYY#CustomerSerial-OrderSequence — O-010126#73-7 means customer 73's seventh order, placed 1 January 2026.</p><p className="mt-1">Guest: O-DDMMYY#G-DailySequence. Dates use Indian Standard Time. Older order IDs retain their original format.</p></details>
            {/* Orders Table / Cards */}
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
              {filteredOrders.length === 0 ? (
                <div className="text-center py-16">
                  <Package className="w-12 h-12 text-stone-300 mx-auto mb-2" />
                  <p className="text-stone-600 font-bold text-sm">No orders matching this filter</p>
                  <p className="text-xs text-stone-400">Try changing status or clearing search query.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase tracking-wider font-semibold">
                      <tr>
                        <th className="py-3.5 px-4">Order # & Date</th>
                        <th className="py-3.5 px-4">Customer Info</th>
                        <th className="py-3.5 px-4">Items Summary</th>
                        <th className="py-3.5 px-4">Products & Confirmation</th>
                        <th className="py-3.5 px-4">Status & Action</th>
                        <th className="py-3.5 px-4 text-right">Customer Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {filteredOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-stone-50/70 transition-colors">
                          
                          {/* Order # */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="font-mono font-bold text-stone-900 text-sm block">
                              {order.orderNumber}
                              {order.cancelledBy==='customer'&&<span title="Cancelled by customer" className="ml-2 inline-flex rounded-full bg-red-100 px-2 text-xs text-red-700 shadow-[0_0_12px_#ef4444]">ⓘ Customer cancelled</span>}
                            </span>
                            {order.orderType === 'Custom' && (
                              <span className="mt-1 inline-block border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-rose-800">Custom</span>
                            )}
                            <span className="text-[11px] text-stone-500">
                              {new Date(order.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </td>

                          {/* Customer */}
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-stone-900">{order.customer.fullName}</p>
                            <p className="text-stone-500 font-mono text-[11px]">{order.customer.phone}</p>
                            <p className="text-[10px] text-stone-400 truncate max-w-[160px]">{order.customer.city}</p>
                          </td>

                          {/* Items Summary */}
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-stone-800 flex items-center gap-2">
                              {order.orderType === 'Custom' && order.customDetails
                                ? `${order.customDetails.occasion} · ${order.customDetails.flowerCount} flowers`
                                : order.items.map(it => `${it.quantity}x ${it.bouquet.title}${it.selectedSize ? ' (' + (productSizeFor(it.bouquet, it.selectedSize)?.name || PRODUCT_SIZE_LABELS[it.selectedSize]) + ')' : ''}`).join(', ')}
                              {order.orderType==='Custom'&&!order.customDetails?.finalPrice&&<AlertTriangle size={14} className="shrink-0 text-red-600" aria-label="Custom quote needed"/>}
                            </p>
                            <p className="text-[10px] text-stone-400">
                              {order.items.reduce((sum, it) => sum + (it.bouquet.flowerCount * it.quantity), 0)} Items
                            </p>
                          </td>

                          {/* Amount & Payment */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="font-bold text-stone-900 text-sm block">
                              {order.orderType === 'Custom' && order.customDetails
                                ? order.customDetails.finalPrice ? `₹${order.customDetails.finalPrice.toLocaleString('en-IN')}` : order.customDetails.pricingEstimateComplete===false ? 'Estimate needs pricing' : `₹${order.customDetails.estimatedMin.toLocaleString('en-IN')} – ₹${order.customDetails.estimatedMax.toLocaleString('en-IN')}`
                                : `₹${order.totalAmount}`}
                            </span>
                            <span className={`text-[10px] font-medium px-2 py-0.5 rounded ${
                              order.payment.method === 'COD' 
                                ? 'text-amber-800 bg-amber-100 font-bold' 
                                : 'text-emerald-700 bg-emerald-50'
                            }`}>
                              {order.orderType === 'Custom' ? order.customDetails?.finalPrice ? 'Custom · Quote set' : 'Custom · Needs quote' : `${order.payment.method==='COD'?'COD':'Prepaid'} · ${order.payment.paymentStatus==='Verified'?'Paid':order.payment.paymentStatus==='Refunded'?'Refunded':'Unpaid'}`}
                            </span>
                            {order.orderType!=='Custom'&&<div className="mt-2 flex flex-col items-start gap-1">{order.payment.submittedAt&&order.payment.paymentStatus==='Awaiting Payment'&&<span className="text-xs font-semibold text-amber-700">{(paymentReviewDue(order)??Infinity)<=Date.now()?'Review overdue':'Payment submitted'}</span>}
                            {order.status!=='Cancelled'&&order.payment.paymentStatus!=='Refunded'&&(order.payment.paymentStatus==='Verified'?(!order.courierShipment&&!order.refundPending&&!order.refundRequest&&!order.delayedCancellation&&PREPARATION_STATUSES.includes(order.status)):(order.payment.method==='COD'?order.status==='Delivered':!order.courierShipment))&&<button type="button" disabled={!!paymentBusy} className="rounded border border-stone-300 bg-white px-2 py-1 text-xs font-semibold text-[#650c2c] disabled:opacity-50" onClick={async()=>{const paid=order.payment.paymentStatus==='Verified';if(!confirm(paid?'Correct an incorrectly marked payment? No refund will be sent. Only use if no money was received.':'Confirm receipt of ₹'+order.totalAmount+'?'))return;setPaymentBusy(order.id);try{const r=paid?await apiMarkOrderUnpaid(order.id):await apiMarkOrderPaid(order.id);onPaymentUpdated(r.order);}catch(e){alert(e instanceof Error?e.message:'Payment update failed.');}finally{setPaymentBusy('');}}}>{paymentBusy===order.id?'Updating…':order.payment.paymentStatus==='Verified'?'Mark Unpaid':'Mark Paid'}</button>}</div>}
                          </td>

                          {/* Order Status & Quick Change */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <select
                                value={order.status}
                                onChange={(e) => onUpdateOrderStatus(order.id, e.target.value as OrderStatus)}
                                className={`text-xs font-bold py-1.5 px-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer ${getStatusBadge(order.status)}`}
                              >
                                {FULFILMENT_STATUSES.map(status=><option key={status} value={status} disabled={status!==order.status&&!canSetManualStatus(order,status)}>{orderStatusLabel(status)}</option>)}
                              </select>
                            </div>
                          </td>

                          {/* Short button: View Full Customer Details */}
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              id={`view-order-details-${order.id}`}
                              onClick={() => onOpenOrderDetails(order)}
                              className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-rose-700 text-white font-semibold text-xs transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                              title="View order and contact information"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Details</span>
                            </button>
                            {order.rewardGift&&<p className="mt-1 text-xs text-emerald-700">Free reward: {order.rewardGift.title}</p>}{order.refundPending&&<p className="mt-1 text-xs text-red-700">Refund review required</p>}{order.deliveryFailure&&!order.delayedCancellation&&<p className="mt-1 text-xs text-amber-700">Delivery reattempt: {order.deliveryFailure.state.replaceAll('_',' ')}</p>}{order.delayedCancellation&&<p className="mt-1 text-xs font-semibold text-amber-700">{order.delayedCancellation.status}</p>}{order.refundRequest&&<p className="mt-1 text-xs font-semibold text-rose-700">{order.refundRequest.status}</p>}{order.exchangeRequest&&<p className="mt-1 text-xs text-amber-700">{order.exchangeRequest.status}</p>}{order.paymentProgress&&<p className="mt-1 text-xs text-stone-600">{order.paymentProgress}</p>}{order.returnRequest&&<p className="mt-1 text-xs text-amber-700" title={order.returnRequest.details}>Previous issue: {order.returnRequest.reason}</p>}
                            <button type="button" className="ml-2 text-xs text-red-700 underline" onClick={async()=>{const testOnly=confirm('Is this a test order with NO real payment, shipment or outstanding customer obligation? OK = delete test order; Cancel = normal deletion (unpaid unshipped or settled cancelled orders).');const confirmation=prompt('Type DELETE ORDER to permanently erase this order from customer history, counters and coupon usage. This cannot be undone.');if(confirmation!=='DELETE ORDER')return;try{const r=await apiDeleteOrder(order.id,confirmation,testOnly);onOrderDeleted(order.id);if(r.warning)alert(r.warning);}catch(e){alert(e instanceof Error?e.message:'Could not delete order.');}}}>Delete</button>
                          </td>

                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 2: BOUQUET CATALOG MANAGEMENT */}
        {activeTab === 'catalog' && (
          <div className="space-y-6">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-stone-200">
              <div>
                <h3 className="font-serif font-bold text-lg text-stone-900">
                  Product Catalogue
                </h3>
                <p className="text-xs text-stone-500">
                  Browse products, check stock and edit product details.
                </p>
              </div>

              <input type="search" placeholder="Search products…" aria-label="Search admin products" className="rounded-full border px-4 py-2 text-sm" value={catalogSearch} onChange={e=>setCatalogSearch(e.target.value)}/>
            </div>

            {/* Catalog Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
              {bouquets.filter(b=>(b.title+' '+b.category).toLowerCase().includes(catalogSearch.trim().toLowerCase())).map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs flex flex-col justify-between"
                >
                  <div className="relative aspect-square m-2 mb-0 overflow-hidden rounded-xl bg-stone-50">
                    <img
                      src={b.imageUrl}
                      alt={b.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                      {isCloudinaryUrl(b.imageUrl) && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-sky-600/90 text-white flex items-center gap-1 shadow-xs">
                          <Cloud className="w-2.5 h-2.5" />
                          Cloudinary
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${stockStatus(b) !== 'Out of stock' ? 'bg-emerald-500 text-white' : 'bg-stone-500 text-white'}`}>
                        {stockStatus(b)}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] text-stone-400 uppercase font-bold">{b.category}{b.stockLeft !== undefined && ` · ${b.stockLeft} left`}</span>
                      <h4 className="font-serif font-bold text-stone-900 text-sm line-clamp-1">{b.title}</h4>
                      <p className="text-xs font-bold text-stone-900 mt-1">₹{b.price} {discountPercent(b.price, b.originalPrice) > 0 && <>
                        <span className="text-[10px] font-normal text-stone-400 line-through">₹{b.originalPrice}</span>
                        <span className="ml-1 rounded bg-rose-100 px-1 py-0.5 text-[10px] text-rose-800">{discountPercent(b.price, b.originalPrice)}% off</span>
                      </>}</p>
                      <p className="text-[11px] text-stone-500 line-clamp-2 mt-1">{b.description}</p>
                    </div>

                    <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => onOpenBouquetEditor(b)}
                        className="flex-1 py-1.5 px-3 rounded-xl border border-stone-300 hover:border-rose-400 hover:bg-rose-50 text-stone-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        onClick={() => {
                          if (confirm(`Delete "${b.title}" from store catalog?`)) {
                            onDeleteBouquet(b.id);
                          }
                        }}
                        className="p-1.5 rounded-xl border border-stone-200 hover:border-red-400 hover:bg-red-50 text-stone-400 hover:text-red-600 transition-colors cursor-pointer"
                        title="Delete Bouquet"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

          </div>
        )}

        {/* TAB 3: REGISTERED CUSTOMERS (MONGODB ATLAS & LOCAL) */}
        {activeTab === 'customers' && (
          <div><SheetSyncButton kind="users"/><details className="mb-4 rounded-xl border border-stone-200 bg-white p-3 text-xs text-stone-600"><summary className="cursor-pointer font-semibold">ID format guide</summary><p className="mt-2">Customer: C-DDMMYY#Serial — C-010126#73 means customer 73, registered 1 January 2026. The serial is global, not reset daily.</p><p className="mt-1">Order: O-DDMMYY#CustomerSerial-OrderSequence — O-010126#73-7 means customer 73's seventh order, placed 1 January 2026. G denotes guest orders. Legacy accounts may not yet have a customer ID.</p></details><CustomerInsights customers={customers} orders={orders} onViewOrder={onOpenOrderDetails} onCustomerChanged={(id,user)=>setCustomers(old=>user?old.map(c=>c.id===id?user:c):old.filter(c=>c.id!==id))}/></div>
        )}

        {/* TAB 4: UPI & STORE SETTINGS */}
        {activeTab === 'coupons' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-xs lg:col-span-1">
              <div className="flex items-center gap-2 text-rose-700 text-xs font-bold uppercase tracking-wider"><Tag className="w-4 h-4" /> Coupon Manager</div>
              <h3 className="font-serif font-bold text-xl text-stone-900 mt-1">{couponEditingId ? 'Update Coupon' : 'Create Coupon'}</h3>
              <div className="space-y-3 mt-5 text-xs">
                <input disabled={Boolean(couponEditingId&&coupons.find(c=>c.id===couponEditingId)?.singleUse)} value={couponForm.code} onChange={e => setCouponForm({...couponForm, code:e.target.value.toUpperCase()})} placeholder="COUPON CODE" className="w-full px-3 py-2.5 rounded-xl border border-stone-200 font-mono font-bold" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={couponForm.discountType} onChange={e => setCouponForm({...couponForm, discountType:e.target.value as Coupon['discountType'],...(e.target.value==='SELL_AT'?{freeDelivery:false,freeDeliveryPinCodes:[],publicOffer:false}:{})})} className="px-3 py-2.5 rounded-xl border border-stone-200"><option value="PERCENT">Percentage %</option><option value="AMOUNT">Fixed ₹ off</option><option value="SELL_AT">Selling at ₹</option></select>
                  <input type="number" aria-label={couponForm.discountType==='SELL_AT'?'Final selling price':'Discount value'} min={couponForm.freeDelivery&&couponForm.discountType!=='SELL_AT'?0:1} value={couponForm.discountValue} onChange={e => setCouponForm({...couponForm, discountValue:Number(e.target.value)})} className="px-3 py-2.5 rounded-xl border border-stone-200" />
                </div>
                {couponForm.discountType==='SELL_AT'&&<p className="text-xs text-emerald-700">Exact final price for one eligible item, including standard/local delivery and COD fees. No additional charges.</p>}
                <div><label className="block font-bold text-stone-700 mb-1">Expiry date</label><input type="date" value={couponForm.expiresAt} onChange={e => setCouponForm({...couponForm, expiresAt:e.target.value})} className="w-full px-3 py-2.5 rounded-xl border border-stone-200" /></div>
                <div><label className="block font-bold text-stone-700 mb-1">Applicable products</label><select multiple value={couponForm.applicableProductIds} onChange={e => setCouponForm({...couponForm, applicableProductIds:Array.from(e.target.selectedOptions as HTMLCollectionOf<HTMLOptionElement>).map(o=>o.value)})} className="w-full px-3 py-2.5 rounded-xl border border-stone-200 min-h-32"><option value="">All products</option>{bouquets.map(b=>hasProductSizes(b)?<optgroup key={b.id} label={b.title}><option value={b.id}>All sizes — {b.title}</option>{normalizeProductSizes(b).filter(s=>s.available).map(s=><option key={s.size} value={b.id+'::'+s.size}>{b.title} — {s.name||PRODUCT_SIZE_LABELS[s.size]} ({s.flowerCount} flowers) — ₹{s.price}</option>)}</optgroup>:<option key={b.id} value={b.id}>{b.title} — ₹{b.price}</option>)}</select><p className="text-[10px] text-stone-500 mt-1">Hold Ctrl/Cmd to select multiple. Leave all unselected for every product.</p></div>
                <div className="rounded-xl border border-stone-200 p-3 space-y-2"><label className="flex items-center gap-2 font-medium"><input type="checkbox" disabled={couponForm.discountType==='SELL_AT'} checked={couponForm.discountType==='SELL_AT'||couponForm.freeDelivery===true} onChange={e=>setCouponForm({...couponForm,freeDelivery:e.target.checked,freeDeliveryPinCodes:[]})}/> Free Delivery</label>{couponForm.freeDelivery&&<><label className="flex items-center gap-2"><input type="radio" name="coupon-pin-scope" checked={!couponForm.freeDeliveryPinCodes?.length} onChange={()=>setCouponForm({...couponForm,freeDeliveryPinCodes:[]})}/> All PIN codes</label><label className="flex items-center gap-2"><input type="radio" name="coupon-pin-scope" checked={Boolean(couponForm.freeDeliveryPinCodes?.length)} onChange={()=>setCouponForm({...couponForm,freeDeliveryPinCodes:['']})}/> Selected PIN codes</label>{Boolean(couponForm.freeDeliveryPinCodes?.length)&&<textarea rows={3} aria-label="Selected PIN codes" placeholder="742101, 700101" value={couponForm.freeDeliveryPinCodes?.join(',')} onChange={e=>setCouponForm({...couponForm,freeDeliveryPinCodes:e.target.value.split(/[,\s]+/)})} className="w-full rounded-lg border p-2"/>}<p className="text-xs text-stone-500">Standard/local delivery only. Set discount to 0 for free delivery only.</p></>}</div>
                <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={Boolean(couponForm.singleUse)} disabled={Boolean(couponEditingId&&coupons.find(c=>c.id===couponEditingId)?.singleUse)} onChange={e=>setCouponForm({...couponForm,singleUse:e.target.checked,usageLimitPerCustomer:e.target.checked?undefined:couponForm.usageLimitPerCustomer})}/> Unique (one use total)</label>
                <label className="flex items-center gap-2 font-medium"><input type="checkbox" disabled={Boolean(couponForm.singleUse)||couponForm.discountType==='SELL_AT'} checked={!couponForm.singleUse&&couponForm.discountType!=='SELL_AT'&&Boolean(couponForm.publicOffer)} onChange={e=>setCouponForm({...couponForm,publicOffer:e.target.checked})}/> Show on customer product cards (public offer)</label>
                {couponForm.singleUse?<p className="text-[11px] text-stone-500">Only one successful order can redeem this code, regardless of customer.</p>:<input type="number" min="1" step="1" placeholder="Uses per customer (optional)" value={couponForm.usageLimitPerCustomer ?? ''} onChange={e => { const v = e.target.value.trim(); setCouponForm({...couponForm, usageLimitPerCustomer: v ? Number(v) : undefined}); }} className="w-full px-3 py-2.5 rounded-xl border border-stone-200" />}
                <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={Boolean(couponForm.firstOrderOnly)} onChange={e=>setCouponForm({...couponForm, firstOrderOnly:e.target.checked})} /> First order only</label>
                <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={couponForm.active} onChange={e=>setCouponForm({...couponForm, active:e.target.checked})} /> Active</label>
                <div className="flex gap-2 pt-2"><button type="button" onClick={async()=>{ const now=new Date().toISOString(); const usage = couponForm.singleUse?undefined:couponForm.usageLimitPerCustomer; if (usage !== undefined && (!Number.isInteger(usage) || usage < 1)) { alert('Uses per customer must be a whole number of at least 1.'); return; } if(couponForm.freeDelivery&&couponForm.freeDeliveryPinCodes?.some(p=>!/^\d{6}$/.test(p))){alert('Enter valid six-digit PIN codes.');return;} const payload={...couponForm,id:couponForm.id||`coupon-${Date.now()}`,createdAt:couponForm.createdAt||now,updatedAt:now,applicableProductIds:couponForm.applicableProductIds.filter(Boolean),usageLimitPerCustomer: usage}; const r=await apiSaveCoupon(payload); if(r.success&&r.coupon){setCoupons(cs=>{const i=cs.findIndex(c=>c.id===r.coupon!.id); if(i<0)return [r.coupon!,...cs]; const n=[...cs];n[i]=r.coupon!;return n;});setCouponEditingId(null);setCouponForm({id:'',code:'',discountType:'PERCENT',discountValue:10,expiresAt:'',applicableProductIds:[],usageLimitPerCustomer:undefined,firstOrderOnly:false,active:true,createdAt:'',updatedAt:''});} else { alert(r.error || 'Could not save coupon.'); }}} className="flex-1 px-4 py-2.5 rounded-xl bg-stone-900 text-white font-bold">{couponEditingId?'Update':'Create'} Coupon</button>{couponEditingId&&<button type="button" onClick={()=>{setCouponEditingId(null);setCouponForm({id:'',code:'',discountType:'PERCENT',discountValue:10,expiresAt:'',applicableProductIds:[],usageLimitPerCustomer:undefined,firstOrderOnly:false,active:true,createdAt:'',updatedAt:''})}} className="px-4 py-2.5 rounded-xl border border-stone-200">Cancel</button>}</div>
              </div>
            </div>
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-xs lg:col-span-2">
              <div className="flex items-center justify-between mb-4"><div><h3 className="font-serif font-bold text-xl text-stone-900">Coupons</h3><p className="text-xs text-stone-500">Create, update, expire or remove customer offers.</p></div></div>
              <div className="space-y-3">{coupons.length===0?<p className="text-sm text-stone-500 py-8 text-center">No coupons created yet.</p>:coupons.map(c=><div key={c.id} className="p-4 rounded-2xl border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0"><div className="font-mono font-bold text-rose-700 break-all">{c.code}</div><div className="text-xs text-stone-600 mt-1">{c.discountType==='SELL_AT'?`Selling at ₹${c.discountValue} (all inclusive)`:c.discountType==='PERCENT'?`${c.discountValue}% off`:`₹${c.discountValue} off`} {c.freeDelivery?' · Free delivery'+(c.freeDeliveryPinCodes?.length?' ('+c.freeDeliveryPinCodes.length+' PINs)':' (all PINs)'):''} · Expires {c.expiresAt} · {c.applicableProductIds.length?`${c.applicableProductIds.length} selected product(s)`:'All products'}</div>
                <div className="text-[11px] text-stone-500 mt-1">{c.singleUse?'Unique · '+(c.redeemedAt?'Redeemed':'One use total'):c.usageLimitPerCustomer?`Max ${c.usageLimitPerCustomer} use(s) per customer`:'No per-customer limit'}{c.firstOrderOnly?' · First order only':''}</div>
                {c.redeemedAt&&<div className="mt-1 text-xs text-stone-600">Order {c.redeemedOrderNumber||c.redeemedOrderId} · Customer {c.redeemedCustomerId||c.redeemedCustomerEmail} · {new Date(c.redeemedAt).toLocaleString('en-IN')}</div>}</div>
                <div className="flex flex-wrap gap-2 items-center">
                <button type="button" role="switch" aria-checked={Boolean(c.active&&!c.redeemedAt)} aria-label={'Active status for '+c.code} disabled={couponStatusBusy!==null||Boolean(c.redeemedAt)} onClick={async()=>{setCouponStatusBusy(c.id);try{const updated=await apiSetCouponActive(c.id,!c.active);setCoupons(cs=>cs.map(row=>row.id===c.id?updated:row));if(couponEditingId===c.id)setCouponForm(form=>({...form,active:updated.active}));}catch(e){alert(e instanceof Error?e.message:'Could not update status.');}finally{setCouponStatusBusy(null);}}} className={'px-3 py-2 rounded-lg border text-xs font-bold disabled:opacity-50 '+(c.active&&!c.redeemedAt?'bg-emerald-50 text-emerald-800 border-emerald-200':'bg-stone-100 text-stone-600 border-stone-200')}>{couponStatusBusy===c.id?'Saving…':c.redeemedAt?'Redeemed':c.active?'Active':'Inactive'}</button>
                {!c.redeemedAt&&<button type="button" onClick={()=>{setCouponEditingId(c.id);setCouponForm(c)}} className="px-3 py-2 rounded-lg border border-stone-200 text-xs font-bold">Edit</button>}
                <button type="button" onClick={()=>void navigator.clipboard.writeText(c.code).catch(()=>alert('Copy the displayed code manually.'))} className="px-3 py-2 rounded-lg border text-xs font-bold">Copy</button>
                {!c.redeemedAt&&<button type="button" disabled={couponStatusBusy!==null} onClick={async()=>{if(!confirm(`Permanently delete ${c.code}?`))return;setCouponStatusBusy(c.id);try{const ok=await apiDeleteCoupon(c.id);if(ok){setCoupons(cs=>cs.filter(x=>x.id!==c.id));if(couponEditingId===c.id){setCouponEditingId(null);setCouponForm({id:'',code:'',discountType:'PERCENT',discountValue:10,expiresAt:'',applicableProductIds:[],usageLimitPerCustomer:undefined,firstOrderOnly:false,active:true,createdAt:'',updatedAt:''});}}else alert('Could not delete coupon. It may already have been redeemed.');}finally{setCouponStatusBusy(null);}}} className="px-3 py-2 rounded-lg bg-red-50 text-red-700 border border-red-100 text-xs font-bold">Delete</button>}
                </div></div>)}</div>
            </div>
          </div>
        )}

        {activeTab === 'rewards' && <RewardManager products={bouquets} onOpenCustomers={filter=>{setRewardCustomerFilter(filter);setActiveTab('rewardCustomers')}}/>}
        {activeTab==='rewardCustomers'&&<RewardCustomerList initialFilter={rewardCustomerFilter} onBack={()=>setActiveTab('rewards')}/>}
        {activeTab==='grievances'&&<GrievancePanel admin/>}
        {activeTab==='chatbot'&&<ChatbotAdmin initialInbox={newComplaintCount>0} onComplaintChange={()=>setComplaintRefresh(v=>v+1)}/>}
        {activeTab==='marketing'&&<MarketingPanel/>}
        {activeTab==='accountDeletion'&&<AccountDeletionManager/>}
        {activeTab === 'reviews' && <ReviewModerationPanel/>}
        {activeTab === 'blog' && <BlogEditor/>}
        {activeTab === 'about' && <AboutEditor/>}
        {activeTab === 'seoCollections' && <SeoCollectionEditor products={bouquets}/>}
        {activeTab === 'customPricing' && (
          <section className="mx-auto max-w-5xl space-y-5">
            <div>
              <h2 className="font-serif text-2xl text-stone-900">Custom Order Pricing</h2>
              <p className="mt-1 max-w-3xl text-sm text-stone-500">Set per-flower prices, delivery charge, estimate markup and flower-count ranges for wrappers and decorations. These prices power the live estimate on the custom-order page.</p>
            </div>
            <form onSubmit={handleSaveCustomPricing} className="space-y-5">
              <CustomPricingEditor value={settingsForm.customPricing||DEFAULT_CUSTOM_PRICING} onChange={customPricing=>setSettingsForm(current=>({...current,customPricing}))}/>
              {settingsSavedMessage&&<p className="text-sm font-medium text-emerald-700" role="status">Custom order pricing saved.</p>}
              <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-rose-700"><Save className="h-4 w-4"/>Save Custom Order Pricing</button>
            </form>
          </section>
        )}
        {activeTab === 'settings' && <AdminTrustedDevices onCurrentRevoked={onLogoutOwner}/>}
        {['settings','payments','brand','categories'].includes(activeTab) && (
          <div className={activeTab==='settings'?'grid grid-cols-1 lg:grid-cols-3 gap-6':'max-w-4xl'}>
            <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-xs space-y-6">
              {settingsSavedMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-medium flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Store settings updated</span>
                </div>
              )}
                {activeTab==='categories' && <>
              <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
                <h4 className="font-serif text-lg text-stone-900">Product categories</h4>
                <p className="text-xs text-stone-500">Add or remove categories, then click Save Product Categories below. Categories with existing products cannot be removed until those products are reassigned or deleted.</p>
                <div className="flex flex-wrap gap-2">
                  {(settingsForm.productCategories ?? ['Ribbon Bouquets', 'Pipecleaner Bouquets', 'Bouquet Keychains', 'Pipecleaner Keychains', 'Gift Combos', 'Decor Items']).map(name => {
                    const used = bouquets.some(b => b.category.toLowerCase() === name.toLowerCase());
                    return <span key={name} className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-2 text-xs">
                      {name}
                      <button type="button" disabled={used} title={used ? 'Reassign or delete products in this category first' : 'Remove category'} aria-label={`Remove ${name}`}
                        className="disabled:opacity-30 text-red-700"
                        onClick={() => setSettingsForm(current => ({...current, productCategories: (current.productCategories ?? ['Ribbon Bouquets', 'Pipecleaner Bouquets', 'Bouquet Keychains', 'Pipecleaner Keychains', 'Gift Combos', 'Decor Items']).filter(item => item !== name)}))}>×</button>
                    </span>;
                  })}
                </div>
                <div className="flex gap-2">
                  <input aria-label="New product category" maxLength={50} value={newCategory} onChange={e => setNewCategory(e.target.value)}
                    placeholder="New category name" className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm"/>
                  <button type="button" className="rounded-lg bg-stone-900 px-4 py-2 text-white disabled:opacity-40"
                    disabled={!newCategory.trim() || newCategory.trim().length < 2}
                    onClick={() => {
                      const name = newCategory.trim();
                      setSettingsForm(current => {
                        const items = current.productCategories ?? ['Ribbon Bouquets', 'Pipecleaner Bouquets', 'Bouquet Keychains', 'Pipecleaner Keychains', 'Gift Combos', 'Decor Items'];
                        return {...current, productCategories: items.some(item => item.toLowerCase() === name.toLowerCase()) ? items : [...items, name]};
                      });
                      setNewCategory('');
                    }}>Add</button>
                </div>
              </div>
                </>}
              <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
                {activeTab==='payments' && <>
                <section className="space-y-3 rounded-lg border p-4"><h3 className="font-serif text-lg">Prepaid payment settings</h3>
                  <label className="block">Payment deadline (48–72 hours after placement)<input type="number" required min={48} max={72} value={settingsForm.prepaidPaymentHours??72} onChange={e=>setSettingsForm(v=>({...v,prepaidPaymentHours:Number(e.target.value)}))} className="mt-1 w-full rounded border p-2"/></label>
                  <label className="block">Merchant UPI ID<input value={settingsForm.upiId||''} onChange={e=>setSettingsForm(v=>({...v,upiId:e.target.value}))} placeholder="merchant@upi" className="mt-1 w-full rounded border p-2"/></label>
                  <label className="block">Merchant name<input value={settingsForm.upiName||''} onChange={e=>setSettingsForm(v=>({...v,upiName:e.target.value}))} className="mt-1 w-full rounded border p-2"/></label>
                  {settingsForm.prepaidQrUrl&&<img src={settingsForm.prepaidQrUrl} alt="Payment QR preview" className="h-36 w-36 object-contain"/>}
                  <label className="block">Upload payment QR<input type="file" accept="image/png,image/jpeg,image/webp" disabled={logoUploading} onChange={async e=>{const f=e.target.files?.[0];if(!f)return;setLogoUploading(true);setLogoUploadError('');try{const r=await uploadImageToCloudinary(f,'jame_bouquets_payments');setSettingsForm(v=>({...v,prepaidQrUrl:r.url}));}catch(err){setLogoUploadError(err instanceof Error?err.message:'QR upload failed');}finally{setLogoUploading(false);}}} className="mt-2 block w-full"/></label>
                  {settingsForm.prepaidQrUrl&&<button type="button" onClick={()=>setSettingsForm(v=>({...v,prepaidQrUrl:''}))}>Remove QR</button>}
                  <p>Changes to the deadline apply to new orders. Verify payment manually before confirming.</p>
                </section>
                </>}
                {activeTab==='payments' && <>
                <section className="border border-stone-200 bg-[#FCFAF7] p-5 sm:p-6">
                  <h4 className="font-serif text-xl text-stone-900">Cash on Delivery handling</h4>
                  <label className="mt-4 block text-xs font-medium text-stone-700">
                    COD handling charge (₹)
                    <input type="number" min="0" max="10000" step="1" required
                      value={settingsForm.codHandlingCharge ?? 0}
                      onChange={event => setSettingsForm(current => ({ ...current, codHandlingCharge: Number(event.target.value) }))}
                      className="mt-2 w-full border border-stone-300 bg-white px-4 py-3 text-sm text-stone-900"/>
                  </label>
                  <p className="mt-2 text-xs text-stone-500">This fee is added only to Cash on Delivery orders. Set 0 to disable it. The customer sees it in the checkout total.</p>
                </section>
                </>}
                {activeTab==='payments' && <>
                                <p className="text-xs text-stone-500">Customers provide details online; our team arranges confirmation and payment by phone.</p>
                </>}
                {activeTab==='brand' && <>
                <div className="border border-stone-200 bg-[#FCFAF7] p-5 sm:p-6 space-y-4">
                  <div>
                    <h4 className="font-serif text-xl text-stone-900">Brand identity</h4>
                    <label className="mt-5 block text-[11px] font-medium uppercase tracking-wider text-stone-600">
                      Display name beside logo
                      <input required minLength={2} maxLength={60} value={settingsForm.storeName || ''}
                        onChange={event => setSettingsForm(current => ({...current, storeName: event.target.value}))}
                        placeholder="Jame Bouquets"
                        className="mt-2 w-full border border-stone-300 bg-white px-4 py-3 text-sm font-normal tracking-normal text-stone-900 outline-none focus:border-stone-900"/>
                    </label>
                    <p className="mt-1.5 text-xs leading-relaxed text-stone-500">Upload your logo and edit your business name, then save. Both appear beside each other in the storefront header and footer. Transparent PNG works best.</p>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    <div className="flex h-24 w-48 items-center justify-center border border-stone-200 bg-white p-3">
                      {settingsForm.logoUrl ? (
                        <img src={settingsForm.logoUrl} alt="Selected Jame Bouquets brand logo" className="max-h-full max-w-full object-contain"/>
                      ) : (
                        <span className="font-serif text-xl text-stone-800">Jame Bouquets</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 border border-stone-300 px-4 py-3 text-xs font-medium text-stone-800 hover:bg-stone-100">
                        <Cloud className="h-4 w-4"/>
                        {logoUploading ? 'Uploading...' : 'Upload Brand Logo'}
                        <input
                          type="file" accept="image/png,image/jpeg,image/webp"
                          disabled={logoUploading}
                          className="sr-only"
                          onChange={event => void handleLogoUpload(event.target.files?.[0])}
                        />
                      </label>
                      {settingsForm.logoUrl && (
                        <button type="button" onClick={() => setSettingsForm(current => ({ ...current, logoUrl: '' }))}
                          className="block text-xs text-stone-500 underline hover:text-stone-900">Restore default logo</button>
                      )}
                      {settingsForm.logoUrl && <p className="text-[11px] text-stone-500">Preview ready. Click Save Store Settings below to publish.</p>}
                    </div>
                  </div>
                </div>
                </>}
                {activeTab==='settings' && <>
                <section className="border border-stone-200 bg-[#FCFAF7] p-5 sm:p-6">
                  <h4 className="font-serif text-xl text-stone-900">Free delivery offer</h4>
                  <label className="mt-4 block text-xs font-medium text-stone-700">
                    Free delivery on orders of ₹
                    <input type="number" min="0" max="1000000" step="1" required
                      value={settingsForm.freeDeliveryThreshold ?? 0}
                      onChange={event => setSettingsForm(current => ({ ...current, freeDeliveryThreshold: Number(event.target.value) }))}
                      className="mt-2 w-full border border-stone-300 bg-white px-4 py-3 text-sm text-stone-900"/>
                  </label>
                  <p className="mt-2 text-xs text-stone-500">Set 0 to disable. Eligible standard/local orders get free delivery, while courier charges are paid by the store. Express delivery is charged separately. Eligibility is based on product subtotal before coupons.</p>
                </section>
                </>}
                {activeTab==='settings' && <>
                <section className="border border-stone-200 bg-[#FCFAF7] p-5 sm:p-6 space-y-3">
                  <h4 className="font-serif text-xl text-stone-900">Delivery methods & preparation</h4>
                  <label className="block text-xs font-medium">Preparation and packaging days (before courier pickup)<input type="number" min="0" max="30" step="1" required value={settingsForm.preparationDays??3} onChange={e=>setSettingsForm(current=>({...current,preparationDays:Number(e.target.value)}))} className="mt-2 w-full rounded border p-3"/></label>
                  <label className="flex gap-2 text-sm"><input type="checkbox" checked={settingsForm.standardDeliveryEnabled!==false} onChange={e=>setSettingsForm(current=>({...current,standardDeliveryEnabled:e.target.checked}))}/> Standard Delivery (Surface)</label>
                  <label className="flex gap-2 text-sm"><input type="checkbox" checked={settingsForm.expressDeliveryEnabled!==false} onChange={e=>setSettingsForm(current=>({...current,expressDeliveryEnabled:e.target.checked}))}/> Express Delivery</label>
                  <p className="text-xs text-stone-500">Enable at least one courier method. Estimated arrival adds carrier transit time to preparation days. Free-delivery threshold applies to standard and local delivery, not Express. Local delivery keeps its own delivery schedule.</p>
                </section>
                {/* Contact Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Store Phone / Contact
                    </label>
                    <input
                      type="text"
                      value={settingsForm.phone}
                      onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Store WhatsApp Number
                    </label>
                    <input
                      type="text"
                      value={settingsForm.whatsapp}
                      onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Studio Address / Physical Location
                  </label>
                  <input
                    type="text"
                    value={settingsForm.address}
                    onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                </>}
                      {logoUploadError && <p role="alert" className="text-xs text-red-700">{logoUploadError}</p>}

                <div className="pt-2">
                  <button
                    type="submit" disabled={logoUploading}
                    className="px-6 py-3 rounded-xl bg-stone-900 hover:bg-rose-700 text-white font-bold text-xs uppercase tracking-wider transition-colors shadow-md flex items-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save {tabTitles[activeTab]}</span>
                  </button>
                </div>

              </form>
            </div>

                {activeTab==='settings' && <>
            {/* MongoDB Atlas Database Info & Management (1 col) */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-xs space-y-5 h-fit">
              <div>
                <div className="flex items-center gap-2 text-rose-700 text-xs font-bold uppercase tracking-wider">
                  <Database className="w-4 h-4 text-emerald-600" />
                  <span>MongoDB Atlas Cloud DB</span>
                </div>
                <h4 className="font-serif font-bold text-lg text-stone-900 mt-1">
                  Database Status & Setup
                </h4>
              </div>

              {/* Status Badge */}
              <div className={`p-4 rounded-2xl border text-xs ${
                mongoStatus?.connected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold">
                    <div className={`w-2.5 h-2.5 rounded-full ${mongoStatus?.connected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                    <span>{mongoStatus?.connected ? 'Connected to MongoDB Atlas' : 'Atlas Connection Action Required'}</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/80 border border-stone-200 text-stone-700">
                    db: {mongoStatus?.database || 'jerrysgarden'}
                  </span>
                </div>
                
                <p className="text-[11px] mt-2 text-stone-700 leading-relaxed font-sans">
                  {mongoStatus?.message || (mongoStatus?.connected ? 'Cluster connection established.' : 'Connecting to cluster...')}
                </p>

                {/* Counts of Collections */}
                {mongoStatus?.counts && (
                  <div className="mt-3 pt-2.5 border-t border-stone-200/80 grid grid-cols-3 gap-2 text-[10px] font-mono">
                    <div className="bg-white/80 p-1.5 rounded-lg border border-stone-200">
                      <span className="text-stone-500 block">Customers:</span>
                      <span className="font-bold text-stone-900 text-xs">{mongoStatus.counts.customers}</span>
                    </div>
                    <div className="bg-white/80 p-1.5 rounded-lg border border-stone-200">
                      <span className="text-stone-500 block">Customerinfo:</span>
                      <span className="font-bold text-stone-900 text-xs">{mongoStatus.counts.Customerinfo ?? mongoStatus.counts.customers}</span>
                    </div>
                    <div className="bg-white/80 p-1.5 rounded-lg border border-stone-200">
                      <span className="text-stone-500 block">Products:</span>
                      <span className="font-bold text-stone-900 text-xs">{mongoStatus.counts.products ?? mongoStatus.counts.bouquets}</span>
                    </div>
                    <div className="bg-white/80 p-1.5 rounded-lg border border-stone-200">
                      <span className="text-stone-500 block">Bouquets:</span>
                      <span className="font-bold text-stone-900 text-xs">{mongoStatus.counts.bouquets}</span>
                    </div>
                    <div className="bg-white/80 p-1.5 rounded-lg border border-stone-200">
                      <span className="text-stone-500 block">Orders:</span>
                      <span className="font-bold text-stone-900 text-xs">{mongoStatus.counts.orders}</span>
                    </div>
                    <div className="bg-white/80 p-1.5 rounded-lg border border-stone-200">
                      <span className="text-stone-500 block">Status:</span>
                      <span className={`font-bold text-xs ${mongoStatus.connected ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {mongoStatus.connected ? 'ONLINE' : 'BLOCKED'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <p className="border-t border-stone-200 pt-4 text-xs leading-6 text-stone-500">
                Database maintenance and connection credentials are managed in your secure Render environment.
                This dashboard intentionally offers read-only database status.
              </p>
            </div>
                </>}

          </div>
        )}

        </div>
        </main>
      </div>
    </div>
  );
}
