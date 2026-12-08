import {test,expect} from '@playwright/test';
import {DEFAULT_SITE_CONTENT,sanitizeSiteContent} from '../../shared/siteEditor';

test.use({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 JameBouquetsAndroid/1.3'});
test('Android home toggle, account navigation and persisted day/night surfaces',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const customer={id:'test-account',name:'Test Customer',email:'test@example.invalid',createdAt:'2026-01-01',address:'',savedDeliveryAddresses:[]};
  const product={id:'test-rose',title:'Test Rose',price:300,featured:true,category:'Ribbon Bouquets',imageUrl:'',description:'Handmade flower',ribbonColors:['Red'],ribbonMaterial:'Ribbon',flowerCount:3,inStock:true,stockLeft:10,createdAt:'2026-11-01'};
  const headers={'Access-Control-Allow-Origin':'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type, X-JG-Client','Access-Control-Allow-Methods':'GET, PUT, POST, DELETE, OPTIONS'};
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    let body:any={success:true,connected:true,bouquets:[product],products:[product],orders:[],reviews:[],highlights:[],coupons:[],summary:{},settings:{storeName:'Jame Bouquets'},tiers:[],ids:[]};
    if(path==='/api/admin/session')body={authenticated:false};
    if(path==='/api/customers/session')body={authenticated:true,user:customer};
    if(path==='/api/site-content')body={success:true,content:sanitizeSiteContent(DEFAULT_SITE_CONTENT)};
    if(path==='/api/customers/vip-badge')body={rank:'Brass',iconUrl:'',completed:0};
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)});
  });
  await page.route('https://res.cloudinary.com/**',route=>route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#762a46"/></svg>'}));
  await page.goto('/');
  const toggle=page.getByRole('switch',{name:'Dark night mode'});
  await expect(toggle).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-jb-app-theme','light');
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-jb-app-theme','dark');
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
  for(const path of ['/all-products','/products/test-rose','/custom-orders','/track-order','/login']){
    await page.goto(path);
    await expect(page.locator('.site-shell')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-jb-app-theme','dark');
    await expect(page.locator('.site-shell')).toHaveCSS('background-color','rgb(27, 16, 22)');
  }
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
