import {test,expect} from '@playwright/test';
import {DEFAULT_SITE_CONTENT,sanitizeSiteContent} from '../../shared/siteEditor';

const headers={'Access-Control-Allow-Origin':'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type, X-JG-Client','Access-Control-Allow-Methods':'GET, PUT, POST, DELETE, OPTIONS'};
const user={id:'google-test',name:'Google Customer',email:'customer@gmail.com',phone:'',createdAt:'2026-12-09'};
async function mockApi(page:import('@playwright/test').Page,created:boolean){
  const submissions:any[]=[];
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    let body:any={success:true,connected:true,bouquets:[],products:[],orders:[],reviews:[],highlights:[],coupons:[],summary:{},settings:{storeName:'Jame Bouquets'},ids:[]};
    if(path==='/api/admin/session'||path==='/api/customers/session')body={authenticated:false};
    if(path==='/api/site-content')body={success:true,content:sanitizeSiteContent(DEFAULT_SITE_CONTENT)};
    if(path==='/api/customers/google-config')body={clientId:'123456789012-test.apps.googleusercontent.com'};
    if(path==='/api/customers/google'){submissions.push(route.request().postDataJSON());body={success:true,user,created};}
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)});
  });
  return submissions;
}
test.describe('Android Google account flow',()=>{
  test.use({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 JameBouquetsAndroid/1.3.3'});
  test('native Google completes signup without password or phone fields',async({page})=>{
    const submissions=await mockApi(page,true);
    await page.addInitScript(()=>{const bridge:any={onmessage:null,postMessage(){bridge.onmessage?.({data:JSON.stringify({credential:'mock-google-id-token'})});}};(window as any).JameGoogle=bridge;});
    await page.goto('/signup');
    await page.getByRole('button',{name:'Continue with Google',exact:true}).click();
    await expect(page).toHaveURL(/\/$/);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({credential:'mock-google-id-token',oneClick:true,marketingConsent:false,consent:{adult:true,termsAccepted:true,privacyAccepted:true}});
  });
  test('native Google logs in an existing account with one action',async({page})=>{
    const submissions=await mockApi(page,false);
    await page.addInitScript(()=>{const bridge:any={onmessage:null,postMessage(){bridge.onmessage?.({data:JSON.stringify({credential:'mock-google-id-token'})});}};(window as any).JameGoogle=bridge;});
    await page.goto('/login');
    await page.getByRole('button',{name:'Continue with Google',exact:true}).click();
    await expect(page).toHaveURL(/\/$/);
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({credential:'mock-google-id-token',oneClick:true,intent:'login'});
  });
  test('older Android WebView does not launch unsupported Google web flow',async({page})=>{
    await mockApi(page,false);
    await page.goto('/login');
    await expect(page.getByRole('button',{name:'Continue with Google',exact:true})).toBeDisabled();
    await expect(page.getByText(/Update the Jame Bouquets app/)).toBeVisible();
  });
});
test('website Google callback signs in directly',async({page})=>{
  const submissions=await mockApi(page,false);
  await page.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'application/javascript',body:"window.google={accounts:{id:{initialize(o){this.cb=o.callback},renderButton(el){const b=document.createElement('button');b.type='button';b.textContent='Continue with Google';b.onclick=()=>this.cb({credential:'mock-web-id-token'});el.append(b)}}}}"}));
  await page.goto('/signup');
  await page.getByRole('button',{name:'Continue with Google',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Jame Bouquets account'})).toHaveCount(0);
  expect(submissions).toHaveLength(1);
  expect(submissions[0]).toMatchObject({credential:'mock-web-id-token',oneClick:true,intent:'signup'});
});
