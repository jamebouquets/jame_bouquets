import {warmCatalogue} from './services/catalogueRequest';
import {StrictMode, Suspense, lazy, useEffect, useRef} from 'react';
import {createRoot} from 'react-dom/client';
import StorefrontErrorBoundary from './components/StorefrontErrorBoundary.tsx';
import {isAndroidStorefront} from './services/appAppearance';
import './index.css';

const App=lazy(()=>import('./App.tsx'));
const Payment=lazy(()=>import('./components/PrepaidPaymentPage'));
const paymentRoute=/^\/payment\/?$/.test(location.pathname);
const Auth=lazy(()=>import('./components/AuthModal'));
const appAccountRoute=isAndroidStorefront()&&/^\/(login|signup)\/?$/.test(location.pathname);

function AndroidAccountPage(){
  const next=useRef('/');
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>document.getElementById('jb-boot-splash')?.remove());
    document.title='Account | Jame Bouquets';
    return ()=>cancelAnimationFrame(frame);
  },[]);
  return <Auth standalone isOpen initialMode={location.pathname.replace(/\/$/,'')==='/signup'?'register':'login'}
    onClose={()=>window.location.replace(next.current)}
    onLoginSuccess={()=>{next.current='/';}}
    onAdminLoginSuccess={()=>{next.current='/?owner=dashboard';}}
    onRegisterSuccess={()=>{try{localStorage.setItem('jb-signup-prompt-shown-v1','1');}catch{}}}/>;
}

if (!paymentRoute && !appAccountRoute) warmCatalogue();

// Keep the boot overlay until the lazy account form has actually mounted.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StorefrontErrorBoundary><Suspense fallback={<div role="status" aria-label={appAccountRoute?'Loading account':'Loading Jame Bouquets'} className="min-h-screen grid place-items-center"><p className="text-sm">{appAccountRoute?'Loading your account…':'Preparing your bouquets…'}</p></div>}>{paymentRoute?<Payment/>:appAccountRoute?<AndroidAccountPage/>:<App/>}</Suspense></StorefrontErrorBoundary>
  </StrictMode>,
);
