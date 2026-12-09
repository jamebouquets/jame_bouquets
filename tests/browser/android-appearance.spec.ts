import {test,expect} from '@playwright/test';
import {DEFAULT_SITE_CONTENT,sanitizeSiteContent} from '../../shared/siteEditor';

test.use({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 JameBouquetsAndroid/1.3'});
test('Android home toggle, account navigation and persisted day/night surfaces',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const customer={id:'test-account',name:'Test Customer',email:'test@example.invalid',createdAt:'2026-01-01',address:'',savedDeliveryAddresses:[]};
  const product={id:'test-rose',title:'Test Rose',price:300,featured:true,category:'Ribbon Bouquets',imageUrl:'',description:'Handmade flower',ribbonColors:['Red'],ribbonMaterial:'Ribbon',flowerCount:3,inStock:true,stockLeft:10,createdAt:'2026-11-01',parcelLengthCm:20,parcelWidthCm:15,parcelHeightCm:10,parcelWeightGrams:400};
  const headers={'Access-Control-Allow-Origin':'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type, X-JG-Client','Access-Control-Allow-Methods':'GET, PUT, POST, DELETE, OPTIONS'};
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    let body:any={success:true,connected:true,bouquets:[product],products:[product],orders:[],reviews:[],highlights:[],coupons:[],summary:{},settings:{storeName:'Jame Bouquets',productCategories:['Gift Combos','Ribbon Bouquets','New Category']},tiers:[],ids:[]};
    if(path==='/api/admin/session')body={authenticated:false};
    if(path==='/api/customers/session')body={authenticated:true,user:customer};
    if(path==='/api/site-content')body={success:true,content:sanitizeSiteContent(DEFAULT_SITE_CONTENT)};
    if(path==='/api/customers/vip-badge')body={rank:'Brass',iconUrl:'',completed:0};
    if(path==='/api/shipping/serviceability')body={success:true,serviceable:true,prepaid:true};
    if(path==='/api/shipping/quote')body={success:true,shippingCharge:58,estimatedDeliveryDate:'2027-01-15',estimateStatus:'store_estimate'};
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)});
  });
  await page.route('https://res.cloudinary.com/**',route=>route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#762a46"/></svg>'}));
  await page.addInitScript(()=>localStorage.setItem('jb_delivery_pin','742101'));
  await page.goto('/');
  const categoryButtons=page.getByRole('region',{name:'Shop by category'}).getByRole('button');
  await expect(categoryButtons).toHaveText(['View all','Gift Combos','Ribbon Bouquets','New Category']);
  const toggle=page.getByRole('switch',{name:'Dark night mode'});
  await expect(toggle).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-jb-app-theme','light');
  const card=page.locator('#shop-section .jb-product-card').first();
  const buy=card.getByRole('button',{name:'Buy Now',exact:true});
  await expect(card).toBeVisible();
  await expect(card.getByText(/Estimated delivery by/)).toBeVisible();
  await expect(card.getByText(/Delivery Charge:/)).toHaveCount(0);
  await expect(card).toHaveCSS('background-color','rgb(255, 253, 249)');
  await expect(card.locator('.jb-card-title')).toHaveCSS('color','rgb(72, 35, 49)');
  await expect(buy).toHaveCSS('background-color','rgb(118, 42, 70)');
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-jb-app-theme','dark');
  await expect(card).toHaveCSS('background-color','rgb(48, 32, 41)');
  await expect(card.locator('.jb-card-title')).toHaveCSS('color','rgb(248, 238, 233)');
  await expect(buy).toHaveCSS('background-color','rgb(160, 80, 112)');
  await expect(page.locator('.jb-android-header')).toHaveCSS('background-color','rgb(40, 26, 34)');
  await page.getByRole('button',{name:'Account options'}).click();
  const menu=page.getByRole('dialog',{name:'Profile menu'});
  await expect(menu.getByRole('button',{name:'My Profile',exact:true})).toBeVisible();
  await expect(menu.getByRole('button',{name:'Saved Addresses',exact:true})).toBeVisible();
  await expect(menu.getByRole('button',{name:'My Orders',exact:true})).toBeVisible();
  await expect(menu.getByRole('button',{name:'Track Order',exact:true})).toBeVisible();
  await menu.getByRole('button',{name:'Saved Addresses',exact:true}).click();
  await expect(page).toHaveURL(/profile\?tab=addresses/);
  await expect(page.getByRole('heading',{name:'Saved addresses',exact:true})).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-jb-app-theme','dark');
  await expect(page.locator('.jb-profile-center')).toHaveCSS('background-color','rgb(40, 26, 34)');
  for(const path of ['/all-products','/products/test-rose','/custom-orders','/track-order']){
    await page.goto(path);
    await expect(page.locator('.site-shell')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-jb-app-theme','dark');
    await expect(page.locator('.site-shell')).toHaveCSS('background-color','rgb(27, 16, 22)');
  }
  const accountRequests:string[]=[];
  const captureAccountRequests=(request:import('@playwright/test').Request)=>{const path=new URL(request.url()).pathname;if(path.includes('/api/'))accountRequests.push(path);};
  page.on('request',captureAccountRequests);
  await page.goto('/login');
  await expect(page.getByRole('heading',{name:'Welcome back'})).toBeVisible();
  await expect(page.locator('.ag-standalone')).toBeVisible();
  await expect(page.locator('.ag-dialog, .site-shell, #jb-boot-splash')).toHaveCount(0);
  await expect(page.locator('.ag-standalone')).toHaveCSS('background-color','rgb(27, 16, 22)');
  await page.getByRole('button',{name:'Sign Up',exact:true}).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByRole('heading',{name:'Create an account'})).toBeVisible();
  await page.goto('/signup');
  await expect(page.getByRole('heading',{name:'Create an account'})).toBeVisible();
  expect(accountRequests.filter(p=>!p.endsWith('/api/customers/google-config'))).toEqual([]);
  page.off('request',captureAccountRequests);
  await page.goto('/');
  await expect(toggle).toHaveAttribute('aria-checked','true');
  await page.getByRole('button',{name:/Shopping cart,/}).click();
  await expect(page.getByRole('dialog',{name:'Shopping cart'})).toBeVisible();
  await page.getByRole('button',{name:'Close shopping cart'}).click();
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-jb-app-theme','light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-jb-app-theme','light');
  expect(errors).toEqual([]);
});

test('Android admin stays light without changing saved dark customer preference',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('jb.app.appearance.v1','dark'));
  await page.route('**/api/**',async route=>{
    const headers={'Access-Control-Allow-Origin':'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type, X-JG-Client','Access-Control-Allow-Methods':'GET, PUT, POST, DELETE, OPTIONS'};
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    const path=new URL(route.request().url()).pathname;
    const body:any=path==='/api/admin/session'?{authenticated:true}:path==='/api/site-content'?{success:true,content:sanitizeSiteContent(DEFAULT_SITE_CONTENT)}:{success:true,connected:true,bouquets:[],products:[],orders:[],customers:[],reviews:[],highlights:[],coupons:[],summary:{},settings:{storeName:'Jame Bouquets',productCategories:['Gift Combos','Ribbon Bouquets']},tiers:[],ids:[]};
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)});
  });
  await page.goto('/?owner=dashboard');
  await expect(page.locator('.jb-admin-shell')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-jb-admin-view','true');
  await expect(page.locator('html')).toHaveCSS('color-scheme','light');
  // Chromium can serialize Tailwind's translucent white as rgba or OKLab.
  // Compare the rendered sRGB pixels rather than the CSS serialization.
  const headerColor=await page.locator('.jb-admin-shell header').evaluate(el=>{
    const canvas=document.createElement('canvas');canvas.width=1;canvas.height=1;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle=getComputedStyle(el).backgroundColor;ctx.fillRect(0,0,1,1);
    return Array.from(ctx.getImageData(0,0,1,1).data);
  });
  for(const [i,value] of [255,255,255,242].entries())expect(Math.abs(headerColor[i]-value)).toBeLessThanOrEqual(2);
  expect(await page.evaluate(()=>localStorage.getItem('jb.app.appearance.v1'))).toBe('dark');
  await page.getByRole('button',{name:'Open navigation'}).click();
  await page.getByRole('button',{name:'Back to store'}).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-jb-admin-view','true');
  await expect(page.locator('html')).toHaveAttribute('data-jb-app-theme','dark');
  await expect(page.locator('.site-shell')).toHaveCSS('background-color','rgb(27, 16, 22)');
});

test.describe('Desktop categories',()=>{
  test.use({viewport:{width:1280,height:800},userAgent:'Mozilla/5.0 Chrome/131.0 Safari/537.36'});
  test('homepage cards follow settings exactly, even when editor has different cards',async({page})=>{
    await page.route('**/api/**',async route=>{
      const headers={'Access-Control-Allow-Origin':'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type, X-JG-Client','Access-Control-Allow-Methods':'GET, PUT, POST, DELETE, OPTIONS'};
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    const path=new URL(route.request().url()).pathname;
      const body:any=path==='/api/admin/session'||path==='/api/customers/session'?{authenticated:false}:path==='/api/site-content'?{success:true,content:sanitizeSiteContent(DEFAULT_SITE_CONTENT)}:{success:true,connected:true,bouquets:[],products:[],orders:[],reviews:[],highlights:[],settings:{storeName:'Jame Bouquets',productCategories:['New Category','Ribbon Bouquets']},summary:{},ids:[]};
      return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)});
    });
    await page.goto('/');
    await expect(page.locator('#home-collections .category-caption strong')).toHaveText(['New Category','Ribbon Bouquets']);
  });
});
