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
    document.getElementById('jb-boot-splash')?.remove();
    document.title='Account | Jame Bouquets';
  },[]);
  return <Auth standalone isOpen initialMode={location.pathname.replace(/\/$/,'')==='/signup'?'register':'login'}
    onClose={()=>window.location.replace(next.current)}
    onLoginSuccess={()=>{next.current='/';}}
    onAdminLoginSuccess={()=>{next.current='/?owner=dashboard';}}
    onRegisterSuccess={()=>{try{localStorage.setItem('jb-signup-prompt-shown-v1','1');}catch{}}}/>;
}

// The native welcome screen already supplies the introduction; do not show the shop splash.
if(appAccountRoute)document.getElementById('jb-boot-splash')?.remove();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StorefrontErrorBoundary><Suspense fallback={<div role="status" aria-label={appAccountRoute?'Loading account':'Loading Jame Bouquets'} className="min-h-screen"/>}>{paymentRoute?<Payment/>:appAccountRoute?<AndroidAccountPage/>:<App/>}</Suspense></StorefrontErrorBoundary>
  </StrictMode>,
);
