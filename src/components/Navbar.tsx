import { productImageUrl } from '../../shared/productImages';
import OptimizedProductImage from './OptimizedProductImage';
import CustomerCopy from './CustomerCopy';
import { useEffect, useMemo, useRef, useState } from 'react';
import { suggestProducts } from '../services/productSuggestions';
import { Heart, ShoppingBag, Search, ShieldCheck, User as UserIcon, X, Instagram, Mail, LogOut, Package, House, Store, Truck, Sun, Moon, MapPin } from 'lucide-react';
import Logo from './Logo';
import WhatsAppIcon from './WhatsAppIcon';
import { UserAccount, StoreSettings, RibbonBouquet } from '../types';
import RichText from './RichText';
import {safeTextLink,type NavTextBox} from '../../shared/siteEditor';
import type { ThemeId, ThemeExtras, NavigationLabels } from '../../shared/siteEditor';

interface NavbarProps {
  androidApp?: boolean;
  appAppearance?: 'light'|'dark';
  onToggleAppAppearance?:()=>void;
  appShop?: boolean;
  hideSearch?: boolean;
  appTracking?: boolean;
  appProfile?: boolean;
  theme?: ThemeId;
  themeExtras?: ThemeExtras;
  navigationLabels?: NavigationLabels;
  storeSettings: StoreSettings;
  cartCount: number;
  wishlistCount?:number;onOpenWishlist?:()=>void;
  onOpenCart: () => void;
  onOpenTracking: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onOpenOwnerModal: () => void;
  onNavigateToBuilder: () => void;
  onNavigateToShop: () => void;
  onNavigateHome?: () => void;
  navigationBoxes?: NavTextBox[];
  textLinks?: Record<string,string>;
  onNavigateToStory: () => void;
  activeUser: UserAccount | null;
  onLogoutUser: () => void;
  onOpenProfile?: () => void;
  isOwner: boolean;
  onOpenOwnerDashboard: () => void;
  products?: RibbonBouquet[];
  cartIconUrl?: string;
  onSelectProduct?: (product: RibbonBouquet) => void;
  onSearchSubmit?: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export default function Navbar({
  androidApp = false, appShop = false, appTracking = false, appProfile = false, hideSearch = false,
  appAppearance='light',onToggleAppAppearance,
  theme = 'default',
  themeExtras,
  navigationLabels,
  storeSettings,
  cartCount,wishlistCount=0,onOpenWishlist,
  onOpenCart,
  onOpenTracking,
  onOpenAuth,
  onOpenOwnerModal,
  onNavigateToBuilder,
  onNavigateToShop, onNavigateHome, navigationBoxes=[],textLinks={},
  onNavigateToStory,
  activeUser,
  onLogoutUser,
  onOpenProfile,
  isOwner,
  onOpenOwnerDashboard,
  searchQuery,
  setSearchQuery,
  products = [], cartIconUrl = '', onSelectProduct, onSearchSubmit,
}: NavbarProps) {
  const shopLabel=navigationLabels?.shop&&navigationLabels.shop!=='Shop Products'?navigationLabels.shop:'All Products';
  const follow=(key:string,fallback:()=>void)=>{const link=safeTextLink(textLinks[key]);if(link)window.location.assign(link);else fallback();};
  const navBoxes=(mobile:boolean)=>navigationBoxes.map(box=>{const link=safeTextLink(box.link),classes=mobile?'block w-full py-2 text-left text-sm border-b border-stone-100':'shrink-0 py-2 text-sm';const content=<span data-studio-copy={box.id}><RichText value={box.text} presentation={box.presentation} inline/></span>;return link?<a key={box.id} href={link} className={classes} onClick={()=>setMobileMenuOpen(false)}>{content}</a>:<span key={box.id} className={classes}>{content}</span>;});
  const [cinematicScrolled,setCinematicScrolled]=useState(false);
  useEffect(()=>{const sync=()=>{const hero=document.querySelector('.site-shell[data-cinematic-overlay] .jb-cinematic');const nav=document.querySelector('.site-shell[data-cinematic-overlay] .jb-nav-surface');setCinematicScrolled(!!hero&&hero.getBoundingClientRect().bottom<=(nav?.getBoundingClientRect().height||72));};sync();window.addEventListener('scroll',sync,{passive:true});window.addEventListener('resize',sync);return()=>{window.removeEventListener('scroll',sync);window.removeEventListener('resize',sync)};},[]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [failedCartIcon,setFailedCartIcon]=useState('');
  const useCustomCartIcon=!!cartIconUrl&&failedCartIcon!==cartIconUrl;
  const [activeSuggestion,setActiveSuggestion]=useState(-1);
  const searchRef=useRef<HTMLDivElement>(null),searchToggle=useRef<HTMLButtonElement>(null),searchInput=useRef<HTMLInputElement>(null);
  const suggestions=useMemo(()=>suggestProducts(products,searchQuery),[products,searchQuery]);
  const closeSearch=(clear=false)=>{setShowSearchBar(false);setActiveSuggestion(-1);if(clear)setSearchQuery('');};
  const selectProduct=(product:RibbonBouquet)=>{closeSearch(true);onSelectProduct?.(product);};
  useEffect(()=>{setActiveSuggestion(-1);},[searchQuery]);
  useEffect(()=>{if(!showSearchBar)return;searchInput.current?.focus();const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!searchRef.current?.contains(e.target)&&!searchToggle.current?.contains(e.target)){setShowSearchBar(false);setSearchQuery('');}};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[showSearchBar,setSearchQuery]);

  useEffect(()=>{if(hideSearch)setShowSearchBar(false);},[hideSearch]);
  const [failedAvatar,setFailedAvatar]=useState('');
  const avatar=activeUser?.avatarUrl&&activeUser.avatarUrl!==failedAvatar?<img src={activeUser.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" onError={()=>setFailedAvatar(activeUser.avatarUrl||'')}/>:<span>{activeUser?.name?.charAt(0).toUpperCase()||'?'}</span>;
  const openOrders=()=>window.location.assign('/profile?tab=orders');
  const [appSearchFocused,setAppSearchFocused] = useState(false);
  if(androidApp) return <>
    <header className="jb-android-header sticky top-0 z-40 border-b border-stone-200 bg-white text-stone-900 shadow-sm">
      <div className="flex items-center justify-between px-3 py-2">
        <button type="button" onClick={()=>{setAppSearchFocused(false);(onNavigateHome||onNavigateToShop)();}} aria-label="Jame Bouquets home"><Logo size="sm" showSubtitle={false} logoUrl={storeSettings.logoUrl} fallbackLogoUrl="/favicon.png" brandName={storeSettings.storeName||'Jame Bouquets'}/></button>
        <div className="flex items-center gap-1">{!appShop&&!appTracking&&!appProfile&&onToggleAppAppearance&&<button type="button" role="switch" aria-checked={appAppearance==='dark'} aria-label="Dark night mode" title={appAppearance==='dark'?'Switch to Day Light':'Switch to Dark Night'} onClick={onToggleAppAppearance} className="jb-app-theme-switch" data-mode={appAppearance}><span className="jb-app-theme-thumb" aria-hidden="true"/><Sun size={14} aria-hidden="true"/><Moon size={14} aria-hidden="true"/></button>}{activeUser&&<><button type="button" aria-label="Account options" onClick={()=>setUserDropdownOpen(v=>!v)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full overflow-hidden bg-stone-100 text-stone-800 text-xs">{avatar}</button></>}{onOpenWishlist&&<button type="button" aria-label={'Open wishlist, '+wishlistCount+' saved items'} onClick={onOpenWishlist} className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-rose-700"><Heart size={20}/>{wishlistCount>0&&<span className="absolute right-0 top-0 rounded-full bg-rose-700 px-1 text-[10px] text-white">{wishlistCount}</span>}</button>}
        <button type="button" data-flow-box="navbar.cart" id="cart-btn" onClick={()=>{setAppSearchFocused(false);onOpenCart();}} aria-label={`Shopping cart, ${cartCount} items`} className="relative flex h-10 w-10 items-center justify-center rounded-full bg-stone-100">
          {useCustomCartIcon?<img src={cartIconUrl} alt="" className="h-6 w-6 object-contain" onError={()=>setFailedCartIcon(cartIconUrl)}/>:<ShoppingBag size={20}/>}
          {cartCount>0&&<span className="absolute -right-1 -top-1 rounded-full bg-rose-700 px-1.5 py-0.5 text-[10px] font-bold text-white">{cartCount}</span>}
        </button></div>
      </div>
      <div className="relative px-3 pb-3" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setAppSearchFocused(false);}}>
        <form className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3" onSubmit={e=>{e.preventDefault();setAppSearchFocused(false);(onSearchSubmit||onNavigateToShop)();}}>
          <Search size={18} className="shrink-0 text-stone-500"/>
          <input type="search" aria-label="Search products" value={searchQuery} onFocus={()=>setAppSearchFocused(true)} onChange={e=>{setSearchQuery(e.target.value);setAppSearchFocused(true);}} placeholder="Search flowers, gifts and more" className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none"/>
          <button type="submit" className="text-xs font-semibold text-rose-700">Search</button>
        </form>
        {appSearchFocused&&searchQuery.trim()&&<div className="absolute left-3 right-3 top-full max-h-[50vh] overflow-auto rounded-xl border bg-white shadow-lg">
          {suggestions.length?suggestions.map(p=><button type="button" key={p.id} onMouseDown={e=>e.preventDefault()} onClick={()=>{setAppSearchFocused(false);selectProduct(p);}} className="flex w-full items-center gap-3 border-b border-stone-100 p-2 text-left text-sm"><OptimizedProductImage src={p.imageUrl} widthHint={120} decoding="async" alt="" className="h-10 w-10 rounded-lg object-cover"/><span>{p.title}</span></button>):<p className="p-3 text-sm text-stone-500">No matching products. Try another search.</p>}
        </div>}
      </div>
    </header>
    <nav aria-label="Android bottom navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-stone-200 bg-white px-2 pb-[max(6px,env(safe-area-inset-bottom))] pt-2 text-stone-600 shadow-[0_-4px_18px_rgba(0,0,0,0.06)]">
      {[
        {label:'Home',Icon:House,active:!appShop&&!appTracking&&!appProfile,action:()=>{setUserDropdownOpen(false);(onNavigateHome||onNavigateToShop)();}},
        {label:'Shop',Icon:Store,active:appShop&&!appTracking&&!appProfile,action:()=>{setUserDropdownOpen(false);onNavigateToShop();}},
        {label:'Track',Icon:Package,active:appTracking,action:()=>{setUserDropdownOpen(false);onOpenTracking();}},
        {label:activeUser?'Profile':'Sign Up',Icon:UserIcon,active:appProfile||userDropdownOpen,action:()=>{if(activeUser)setUserDropdownOpen(v=>!v);else onOpenAuth('register');}}
      ].map(({label,Icon,active,action})=><button key={label} type="button" aria-current={active?'page':undefined} onClick={()=>{setAppSearchFocused(false);action();}} className={`flex min-h-12 flex-col items-center justify-center gap-1 text-[11px] font-medium ${active?'text-rose-700':'text-stone-500'}`}><span className={`rounded-full px-4 py-1 ${active?'bg-rose-100':''}`}><Icon size={21}/></span>{label}</button>)}
    </nav>
    {userDropdownOpen&&activeUser&&<div className="fixed inset-0 z-50 flex items-end bg-black/30" onClick={()=>setUserDropdownOpen(false)}>
      <div role="dialog" aria-modal="true" aria-label="Profile menu" onClick={e=>e.stopPropagation()} className="w-full rounded-t-2xl bg-white p-5 pb-8 text-stone-900 shadow-xl">
        <div className="mb-4 flex items-center justify-between"><div><p className="font-semibold">{activeUser.name}</p><p className="text-xs text-stone-500">{activeUser.email}</p></div><button aria-label="Close profile menu" onClick={()=>setUserDropdownOpen(false)}><X size={22}/></button></div>
        <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 w-full my-1" onClick={()=>{setUserDropdownOpen(false);onOpenProfile?.();}}><UserIcon size={17}/>My Profile</button><button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 w-full my-1" onClick={()=>{setUserDropdownOpen(false);window.location.assign('/profile?tab=addresses');}}><MapPin size={17}/>Saved Addresses</button>
        <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 w-full my-1" onClick={()=>{setUserDropdownOpen(false);openOrders();}}><Package size={17}/>My Orders</button><button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 w-full my-1" onClick={()=>{setUserDropdownOpen(false);onOpenTracking();}}><Truck size={17}/>Track Order</button>
        <button className="block w-full border-t py-3 text-left text-sm text-red-700" onClick={()=>{setUserDropdownOpen(false);onLogoutUser();}}>Sign out</button>
      </div>
    </div>}
  </>;

  return (
    <header className="jb-nav-surface sticky top-0 z-40 border-b border-stone-200/80 backdrop-blur-md transition-all" data-nav-theme={theme} data-cinematic-scrolled={cinematicScrolled?"true":undefined}>
      {themeExtras?.navImageUrl && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <picture>
            {themeExtras.navMobileImageUrl && <source media="(max-width: 680px)" srcSet={productImageUrl(themeExtras.navMobileImageUrl, 800)}/>}
            <img src={productImageUrl(themeExtras.navImageUrl, 1440)} alt="" loading="eager" decoding="async" fetchPriority="low"
              className="jb-nav-photo h-full w-full object-cover"
              style={{
                '--jb-nav-desktop-crop': `${themeExtras.navImageCrop.x}% ${themeExtras.navImageCrop.y}%`,
                '--jb-nav-mobile-crop': `${themeExtras.navMobileCrop.x}% ${themeExtras.navMobileCrop.y}%`,
                opacity: themeExtras.navImageOpacity,
              } as import('react').CSSProperties}
              onError={event => { const img=event.currentTarget; if (img.dataset.originalFallback !== '1') { img.dataset.originalFallback='1'; img.parentElement?.querySelector('source')?.removeAttribute('srcset'); img.src=themeExtras.navImageUrl; } else img.style.display='none'; }}/>
          </picture>
          <div className="jb-nav-photo-scrim absolute inset-0"/>
        </div>
      )}
      {theme !== 'default' && (
        <div className="jb-navbar-festive-details pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {theme === 'valentines' && (
            <svg className="jb-valentine-nav-ribbon" viewBox="0 0 240 80" fill="none"
              xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <defs>
                <linearGradient id="val-ribbon" x1="0" y1="0" x2="1" y2="1">
                  <stop stopColor="#FFD1CE"/><stop offset=".42" stopColor="#AD354F"/>
                  <stop offset=".68" stopColor="#71162E"/><stop offset="1" stopColor="#F5A8AD"/>
                </linearGradient>
              </defs>
              <path d="M37 26 C19 -3 2 4 8 32 C14 57 39 43 54 36 C31 66 12 83 0 80 C36 58 58 43 72 39
                C94 54 119 65 162 67 C125 49 92 29 73 31 C95 12 112 -6 121 2 C126 16 113 28 92 38
                C114 22 143 25 178 23" stroke="url(#val-ribbon)" strokeWidth="9" strokeLinecap="round"
                strokeLinejoin="round" opacity=".75"/>
              <path d="M59 24 Q76 33 65 44 Q47 40 59 24Z" fill="#EBA9A8" opacity=".85"/>
            </svg>
          )}
          {theme === 'puja' && <><span className="jb-nav-ornament jb-nav-ornament-a">✳</span><span className="jb-nav-ornament jb-nav-ornament-b">✦</span></>}
          {theme === 'eid' && <><span className="jb-nav-ornament jb-nav-ornament-a">☾</span><span className="jb-nav-ornament jb-nav-ornament-b">✦</span></>}
          {theme === 'winter' && <><span className="jb-nav-ornament jb-nav-ornament-a">❄</span><span className="jb-nav-ornament jb-nav-ornament-b">✧</span></>}
        </div>
      )}
      <div className="relative max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div data-flow-box="navbar.inner" className="jb-nav-inner flex min-h-[68px] items-center justify-between gap-2 sm:min-h-20">
          {/* Brand Logo */}
          <div onClick={onNavigateHome||onNavigateToShop} data-flow-box="navbar.brand" data-studio-action="home" className="jb-nav-brand min-w-0 shrink cursor-pointer">
            <Logo editableBrand showSubtitle={false} size="md" logoUrl={storeSettings.logoUrl} fallbackLogoUrl="/favicon.png" brandName={storeSettings.storeName || "Jame Bouquets"} />
          </div>

      {!hideSearch && showSearchBar && <div id="jb-search-panel" ref={searchRef} role="dialog" aria-label="Search products" className="jb-search-popup text-stone-900">
        <div className="flex items-center gap-2 rounded-lg border border-stone-300 bg-stone-50 px-3 py-2">
          <Search className="w-4 h-4 shrink-0 text-stone-500"/>
          <input ref={searchInput} type="search" role="combobox" aria-label="Search products" aria-autocomplete="list" aria-expanded={!!searchQuery.trim()} aria-controls="jb-search-results" aria-activedescendant={activeSuggestion>=0&&suggestions[activeSuggestion]?'jb-search-option-'+activeSuggestion:undefined} placeholder="Search products..." value={searchQuery} onFocus={()=>setShowSearchBar(true)} onChange={e=>{setSearchQuery(e.target.value);setShowSearchBar(true);}} className="min-w-0 flex-1 bg-transparent text-sm outline-none" onKeyDown={e=>{
            if(e.key==='Escape'){e.preventDefault();closeSearch(true);searchToggle.current?.focus();}
            else if(e.key==='ArrowDown'&&suggestions.length){e.preventDefault();setActiveSuggestion(i=>(i+1)%suggestions.length);}
            else if(e.key==='ArrowUp'&&suggestions.length){e.preventDefault();setActiveSuggestion(i=>i<=0?suggestions.length-1:i-1);}
            else if(e.key==='Enter'){e.preventDefault();if(activeSuggestion>=0&&suggestions[activeSuggestion])selectProduct(suggestions[activeSuggestion]);else if(searchQuery.trim()){closeSearch();onSearchSubmit?.();}}
          }}/>
          {<button type="button" aria-label="Close search" onClick={()=>{closeSearch(true);searchToggle.current?.focus();}} className="p-1 text-stone-500"><X size={18}/></button>}
        </div>
        {showSearchBar&&searchQuery.trim()&&<div className="absolute inset-x-0 top-full z-50 rounded-lg border bg-white p-3 shadow-lg"><div role="listbox" id="jb-search-results" aria-label="Suggested products" className="mt-2 max-h-[50vh] overflow-y-auto">
          {suggestions.map((p,i)=><button key={p.id} id={'jb-search-option-'+i} role="option" aria-selected={i===activeSuggestion} type="button" onPointerEnter={()=>setActiveSuggestion(i)} onClick={()=>selectProduct(p)} className={'flex w-full items-center gap-3 rounded-md px-2 py-2 text-left '+(i===activeSuggestion?'bg-rose-50':'hover:bg-stone-50')}>
            {p.imageUrl&&<OptimizedProductImage src={p.imageUrl} widthHint={120} decoding="async" alt="" className="h-12 w-12 shrink-0 rounded object-cover bg-stone-100"/>}
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.title}</span><span className="block truncate text-xs text-stone-500">{p.category}{!p.inStock?' · Out of stock':''}</span></span><span className="text-xs font-semibold">₹{p.price}</span>
          </button>)}
          {!suggestions.length&&<p role="status" className="px-2 py-3 text-sm text-stone-500">No matching products.</p>}
        </div><button type="button" onClick={()=>{closeSearch();onSearchSubmit?.();}} className="mt-2 w-full border-t border-stone-100 pt-3 text-left text-sm font-medium text-rose-700">See all results for “{searchQuery.trim()}”</button></div>}
      </div>}
          {/* Right Action Icons */}
          <div className="jb-nav-actions flex shrink-0 items-center gap-1 sm:gap-4">

            {!hideSearch && <button type="button" ref={searchToggle} aria-label="Search products" aria-controls="jb-search-panel" aria-expanded={showSearchBar} onClick={()=>showSearchBar ? closeSearch(true) : setShowSearchBar(true)} className="jb-search-icon grid h-10 w-10 place-items-center rounded-full"><Search size={20}/></button>}
            {onOpenWishlist&&<button type="button" aria-label={'Open wishlist, '+wishlistCount+' saved items'} onClick={onOpenWishlist} className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-rose-700"><Heart size={20}/>{wishlistCount>0&&<span className="absolute right-0 top-0 rounded-full bg-rose-700 px-1 text-[10px] text-white">{wishlistCount}</span>}</button>}
            {/* Cart Button with Count Badge */}
            <button
              id="cart-btn"
              type="button"
              onClick={()=>{setShowSearchBar(false);setMobileMenuOpen(false);setUserDropdownOpen(false);onOpenCart();}}
              aria-haspopup="dialog"
              aria-label="View shopping cart"
              className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center p-2 text-stone-700 hover:text-rose-600 hover:bg-rose-50 rounded-full transition-colors"
            >
              {useCustomCartIcon?<img key={cartIconUrl} src={cartIconUrl} alt="" data-custom-cart-icon="true" draggable={false} className="pointer-events-none h-7 w-7 shrink-0 object-contain" onError={()=>setFailedCartIcon(cartIconUrl)}/>:<ShoppingBag className="pointer-events-none w-5 h-5" aria-hidden="true"/>}
              {cartCount > 0 && (
                <span className="pointer-events-none absolute top-1 right-1 flex items-center justify-center min-w-[18px] h-[18px] text-[10px] font-bold text-white bg-stone-800 rounded-full px-1 shadow-sm animate-scale">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Customer Account Button / Dropdown */}
            {activeUser ? (
              <div className="relative hidden lg:flex items-center gap-1">
                <button
                  id="user-menu-btn"
                  type="button"
                  aria-expanded={userDropdownOpen}
                  aria-label="Account options"
                  onClick={() => { setUserDropdownOpen(current => !current); setMobileMenuOpen(false); }}
                  className="jb-account-pill flex items-center gap-2 py-1 px-1.5 md:px-2.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium transition-colors"
                >
                  <div className="jb-account-avatar w-7 h-7 shrink-0 overflow-hidden rounded-full bg-rose-200 text-rose-800 font-bold flex items-center justify-center text-[11px]">{avatar}</div>
                  <span className="hidden md:inline max-w-[90px] truncate">{activeUser.name}</span>
                </button>

                
                {userDropdownOpen && (
                  <div className="jb-customer-dropdown absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-xl border border-stone-200 bg-white py-2 text-stone-800 shadow-xl z-50">
                    <div className="px-4 py-2 border-b border-stone-100">
                      <p className="text-xs text-stone-400 font-medium"><CustomerCopy id={"nav.0"} fallback={"Signed in as"}/></p>
                      <p className="text-xs font-semibold text-stone-800 truncate">{activeUser.name}</p>
                      <p className="text-[11px] text-stone-500 truncate">{activeUser.email}</p>
                    </div>
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        openOrders();
                      }}
                      className="w-full text-left px-4 py-2 text-xs text-stone-700 hover:bg-stone-50 flex items-center gap-2"
                    >
                      <Package className="w-3.5 h-3.5 text-rose-500" />
                      <span>My Orders</span>
                    </button>
                    <button type="button" onClick={()=>{setUserDropdownOpen(false);onOpenTracking();}} className="flex min-h-11 w-full items-center gap-2 px-4 py-2 text-left text-xs text-stone-700 hover:bg-stone-50"><Truck size={16}/>Track Order</button><button onClick={() => { setUserDropdownOpen(false); onOpenProfile?.(); }} className="w-full text-left px-4 py-2 text-xs text-stone-700 hover:bg-stone-50">My Profile</button>
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onLogoutUser();
                      }}
                      className="w-full text-left px-4 py-2 text-xs text-red-600 hover:bg-red-50 flex items-center gap-2 border-t border-stone-100 mt-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <CustomerCopy id="nav.signOut" fallback="Sign Out"/>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                data-flow-box="navbar.sign-in" id="sign-in-btn"
                onClick={() => onOpenAuth('register')}
                className="hidden lg:flex items-center gap-1.5 text-xs font-medium text-stone-700 hover:text-stone-900 px-3 py-2 rounded-lg border border-stone-200 hover:border-stone-300 transition-colors"
              >
                <UserIcon className="w-4 h-4 text-stone-500" />
                <span>Sign Up</span>
              </button>
            )}

            {/* Owner Mode Indicator (Only visible when logged in as Owner) */}
            {isOwner && (
              <button
                id="owner-dashboard-active-btn"
                onClick={onOpenOwnerDashboard}
                className="flex items-center gap-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg shadow-sm transition-all cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span className="hidden sm:inline"><CustomerCopy id={"nav.1"} fallback={"Dashboard"}/></span>
              </button>
            )}

            {/* Mobile account action: guests see Sign Up; customers use their profile icon for the menu. */}
            {activeUser ? (
              <button
                id="mobile-menu-toggle"
                type="button"
                aria-expanded={mobileMenuOpen}
                aria-controls="jb-mobile-menu"
                aria-label="Open profile and navigation menu"
                onClick={() => { setMobileMenuOpen(current => !current); setUserDropdownOpen(false); }}
                className="lg:hidden relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-stone-100 text-stone-800"
              >
                <span className="jb-account-avatar grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-rose-200 text-rose-800 text-xs font-semibold">{avatar}</span>
              </button>
            ) : (
              <button
                id="mobile-menu-toggle"
                type="button"
                aria-label="Sign up for a Jame Bouquets account"
                onClick={() => { setMobileMenuOpen(false); onOpenAuth('register'); }}
                className="lg:hidden rounded-full bg-rose-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-rose-800"
              >
                Sign Up
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div id="jb-mobile-menu" className="jb-mobile-menu lg:hidden border-b border-stone-200 px-4 pt-2 pb-6 space-y-3 shadow-lg">
          {activeUser && <div className="border-b border-stone-100 pb-3">
            <p className="text-sm font-semibold text-stone-800">{activeUser.name}</p>
            <p className="text-xs text-stone-500">{activeUser.email}</p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <button onClick={() => { setMobileMenuOpen(false); onOpenProfile?.(); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"><UserIcon size={16}/>My Profile</button>
              <button onClick={()=>{setMobileMenuOpen(false);openOrders();}} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"><Package size={16}/>My Orders</button><button onClick={()=>{setMobileMenuOpen(false);onOpenTracking();}} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"><Truck size={16}/>Track Order</button>
              <button onClick={() => { setMobileMenuOpen(false); onLogoutUser(); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 text-red-600"><LogOut size={16}/>Sign Out</button>
            </div>
          </div>}
          <button
            onClick={() => {
              follow('navButton.0',onNavigateToShop);
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2 text-sm font-medium text-stone-800 hover:text-rose-600 border-b border-stone-100"
          >
            <CustomerCopy id="navButton.0" fallback={shopLabel}/>
          </button>
          <button
            onClick={() => {
              follow('navButton.1',onNavigateToBuilder);
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2 text-sm font-medium text-stone-800 hover:text-rose-600 border-b border-stone-100"
          >
            <CustomerCopy id="navButton.1" fallback={navigationLabels?.custom || 'Custom Event Bouquets'}/>
          </button>
          <button
            onClick={() => {
              onOpenTracking();
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2 text-sm font-medium text-stone-800 hover:text-rose-600 border-b border-stone-100"
          >
            <CustomerCopy id="navButton.2" fallback={navigationLabels?.track || 'Track My Order'}/>
          </button>
          <button
            onClick={() => {
              follow('navButton.3',onNavigateToStory);
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2 text-sm font-medium text-stone-800 hover:text-rose-600 border-b border-stone-100"
          >
            <CustomerCopy id="navButton.3" fallback={navigationLabels?.story || 'Our Craft'}/>
          </button>
          {navBoxes(true)}

          <div className="flex items-center gap-3 border-t border-stone-100 pt-4" aria-label="Jame Bouquets social media">
            <a href="https://www.instagram.com/jamebouquets" target="_blank" rel="noopener noreferrer"
              aria-label="Instagram: Jame Bouquets" className="inline-flex h-11 w-11 items-center justify-center border border-stone-200 text-stone-800 hover:border-stone-400">
              <Instagram className="h-5 w-5" strokeWidth={1.8}/>
            </a>
            <a href="https://whatsapp.com/channel/0029Vb8zmzh5kg70106NvN1i" target="_blank" rel="noopener noreferrer"
              aria-label="Jame Bouquets WhatsApp channel" className="inline-flex h-11 w-11 items-center justify-center border border-stone-200 text-stone-800 hover:border-stone-400">
              <WhatsAppIcon className="h-5 w-5"/>
            </a>
            <a href="mailto:jamebouquets@gmail.com" aria-label="Email Jame Bouquets"
              className="inline-flex h-11 w-11 items-center justify-center border border-stone-200 text-stone-800 hover:border-stone-400">
              <Mail className="h-5 w-5" strokeWidth={1.8}/>
            </a>
          </div>

          {!activeUser && (
            <button
              onClick={() => { onOpenAuth('register'); setMobileMenuOpen(false); }}
              className="block w-full text-center py-2.5 text-xs font-medium bg-rose-50 text-rose-800 rounded-lg"
            >
              Sign Up
            </button>
          )}

          {isOwner && (
            <div className="pt-2">
              <button
                onClick={() => {
                  onOpenOwnerDashboard();
                  setMobileMenuOpen(false);
                }}
                className="w-full text-center py-2 text-xs font-bold bg-emerald-600 text-white rounded-lg shadow-sm"
              >
                Open Owner Dashboard
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
