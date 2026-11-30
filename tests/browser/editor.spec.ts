import { test, expect, type Page } from '@playwright/test';
import { DEFAULT_SITE_CONTENT, sanitizeSiteContent } from '../../shared/siteEditor';
import type { SiteContent } from '../../shared/siteEditor';

/**
 * Browser contract: use real Vite + React + DOM, but do NOT touch the
 * production API, owner credentials, payments, Cloudinary, or customer data.
 */
async function openMockedStudio(page: Page, path = '/admin/editor', products: any[] = []) {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  const state: { draft: SiteContent; published: SiteContent; revision: number; writes: number; publishes: number } = {
    draft: sanitizeSiteContent(DEFAULT_SITE_CONTENT),
    published: sanitizeSiteContent(DEFAULT_SITE_CONTENT),
    revision: 0, writes: 0, publishes: 0,
  };
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type, X-JG-Client',
    'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
  };
  await page.route('https://res.cloudinary.com/**', async route => {
    // Deterministic wide image delivered in-memory; no real Cloudinary access.
    const image = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#274b70"/><circle cx="850" cy="350" r="190" fill="#e3ae79"/></svg>',
    );
    return route.fulfill({ status:200, contentType:'image/svg+xml',body:image });
  });
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    if (method === 'OPTIONS') {
      return route.fulfill({status:204,headers});
    }
    let payload: any = {success:true,connected:true,bouquets:[],products:[],orders:[],customers:[],
      reviews:[],highlights:[],coupons:[],summary:{},settings:{}};
    if (path === '/api/mongodb/status') payload = {
      configured:true,connected:true,database:'jerrysgarden',message:'connected',
      counts:{customers:0,bouquets:0,orders:0,products:0},
    };
    if (path === '/api/admin/session') payload = {authenticated:true,email:'test-owner@example.invalid'};
    if (path === '/api/customers/session') payload = {authenticated:false};
    if (path === '/api/admin/site-content' && method === 'GET') payload = {
      success:true, draft: state.draft, published: state.published,
      revision:state.revision,publishedRevision:state.revision,publishedAt:null,history:[],
    };
    if (path === '/api/admin/site-content/draft' && method === 'PUT') {
      const body = route.request().postDataJSON() as {content:SiteContent,revision:number};
      if (body.revision !== state.revision) return route.fulfill({
        status:409,headers,contentType:'application/json',
        body:JSON.stringify({success:false,error:'Revision conflict'}),
      });
      state.draft = sanitizeSiteContent(body.content);
      state.revision++;
      state.writes++;
      payload={success:true,draft:state.draft,revision:state.revision};
    }
    if (path === '/api/admin/site-content/publish' && method === 'POST') {
      state.published=sanitizeSiteContent(state.draft);
      state.revision++;
      state.publishes++;
      payload={success:true,published:state.published,revision:state.revision,publishedAt:new Date().toISOString()};
    }
    if (path === '/api/site-content') payload={success:true,content:state.published};
    if (path === '/api/admin/media/cleanup') payload={success:true,status:'skipped'};
    if (path === '/api/upload-image') payload = {
      success:true, reused:true, width:1200, height:700,
      url:'https://res.cloudinary.com/ajq29txd/image/upload/v1794900853/editor_test_photo.png',
      public_id:'jame_bouquets_themes/editor_test_photo',
    };
    if (path === '/api/admin/settings' || path === '/api/settings')
      payload={success:true,connected:true,settings:{storeName:'Jame Bouquets',logoUrl:'',phone:'',whatsapp:''}};
    if (path === '/api/admin/products' || path === '/api/bouquets' || path === '/api/products')
      payload={success:true,connected:true,bouquets:products,products};
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(payload)});
  });
  await page.goto(path);
  if (path.startsWith('/admin/editor')) {
    await expect(page.getByText('Jame Bouquets Studio').first()).toBeVisible();
    await expect(page.getByRole('button',{name:'Theme Manager',exact:true})).toBeVisible();
    await expect(page.getByRole('button',{name:'Publish',exact:true})).toBeEnabled({timeout:20000});
  } else if(path.includes('owner=dashboard')) {
    await expect(page.getByRole('heading',{name:'Owner dashboard'})).toBeVisible();
  }
  return {errors,state};
}


const preview=(page:Page)=>page.frameLocator('iframe[title="Read-only storefront design preview"]');
test('Real storefront preview opens, changes theme, saves banner and publishes',async({page})=>{
  const {errors,state}=await openMockedStudio(page);
  await page.getByRole('button',{name:'Theme Manager',exact:true}).click();
  await page.getByRole('button',{name:'Winter / Christmas / New Year',exact:true}).click();
  await page.getByRole('button',{name:'Website Editor',exact:true}).click();
  await page.getByRole('button',{name:'Announcement banner',exact:true}).click();
  await page.getByLabel('Enabled',{exact:true}).check();
  await page.getByLabel('Background',{exact:true}).fill('#cc2233');
  await expect(preview(page).locator('.jb-theme-banner')).toHaveCSS('background-color','rgb(204, 34, 51)');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect.poll(()=>state.draft.themeBanners.winter.background.toLowerCase()).toBe('#cc2233');
  page.once('dialog',d=>d.accept());
  await page.getByRole('button',{name:'Publish',exact:true}).click();
  await expect(page.getByText('Published and verified.')).toBeVisible();
  expect(state.published.theme).toBe('winter');
  expect(state.published.themeBanners.winter.background.toLowerCase()).toBe('#cc2233');
  expect(errors).toEqual([]);
});
test('All prebuilt themes and responsive devices render',async({page})=>{
  const {errors}=await openMockedStudio(page);
  await page.getByRole('button',{name:'Theme Manager',exact:true}).click();
  for(const [label,id] of [['Valentines','valentines'],['Durga Puja','puja'],['Winter / Christmas / New Year','winter'],['Eid Celebration','eid'],['Default','default']]){
    await page.getByRole('button',{name:label,exact:true}).click();
    await expect(preview(page).locator('.site-shell')).toHaveAttribute('data-site-theme',id);
  }
  for(const [device,width] of [['desktop','1440px'],['tablet','768px'],['phone','390px']]){
    await page.getByRole('button',{name:device,exact:true}).click();
    await expect(page.locator('iframe')).toHaveCSS('width',width);
  }
  expect(errors).toEqual([]);
});
test('Create and remove a custom theme without losing its prebuilt source',async({page})=>{
  const {state}=await openMockedStudio(page);
  await page.getByRole('button',{name:'Theme Manager',exact:true}).click();
  await page.getByRole('button',{name:'Eid Celebration',exact:true}).click();
  await page.getByLabel('New theme name').fill('Luxury Eid');
  await page.getByRole('button',{name:'Create from current design'}).click();
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect.poll(()=>state.draft.studioThemes.custom.length).toBe(1);
  expect(state.draft.studioThemes.custom[0].name).toBe('Luxury Eid');
  await page.getByRole('button',{name:'Default',exact:true}).click();
  await page.getByRole('button',{name:'Luxury Eid',exact:true}).click();
  await expect(preview(page).locator('.site-shell')).toHaveAttribute('data-site-theme','eid');
  page.once('dialog',d=>d.accept());
  await page.getByRole('button',{name:'Delete Luxury Eid'}).click();
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect.poll(()=>state.draft.studioThemes.custom.length).toBe(0);
  await expect(page.getByRole('button',{name:'Eid Celebration',exact:true})).toBeVisible();
});
test('Click real hero accent and edit registered text without navigation',async({page})=>{
  const {errors,state}=await openMockedStudio(page);
  await page.getByRole('button',{name:'phone',exact:true}).click();
  await preview(page).locator('[data-editor-slot="hero.accentLine"]').first().click();
  await expect(page.getByRole('dialog',{name:'Floating text editor'})).toBeVisible();
  await page.getByRole('textbox',{name:'Edit selected text'}).fill('Flowers forever');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect.poll(()=>state.draft.hero.accentLine).toBe('Flowers forever');
  expect(errors).toEqual([]);
});
test('Dashboard provides two distinct studio entry points',async({page})=>{
  const {errors}=await openMockedStudio(page,'/?owner=dashboard');
  await expect(page.getByRole('button',{name:'Website Editor',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Theme Manager',exact:true}).click();
  await expect(page.getByText('Theme library',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Default',exact:true})).toBeVisible();
  expect(errors).toEqual([]);
});

test('Free-layout boxes and floating typography save to the real storefront draft',async({page})=>{
  const {errors,state}=await openMockedStudio(page);
  await page.getByRole('button',{name:'phone',exact:true}).click();
  await page.getByRole('button',{name:'Text',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Floating text editor'})).toBeVisible();
  await page.getByRole('textbox',{name:'Edit selected text'}).fill('Made with care');
  await page.getByRole('spinbutton',{name:'Font size'}).fill('26');
  await page.getByRole('spinbutton',{name:'Font size'}).press('Enter');
  await page.getByRole('button',{name:'Underline',exact:true}).click();
  await page.getByRole('button',{name:'Close text toolbar'}).click();
  await expect(preview(page).locator('[data-studio-object-kind="text"]')).toContainText('Made with care');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect.poll(()=>state.draft.blocks.find(b=>b.kind==='canvas')?.canvas?.objects[0].text).toBe('Made with care');
  const box=state.draft.blocks.find(b=>b.kind==='canvas')?.canvas?.objects[0];
  expect(box?.presentation.size).toBe(26);
  expect(box?.presentation.underline).toBe(true);
  expect(errors).toEqual([]);
});

test('desktop font size automatically adapts in tablet and mobile preview',async({page})=>{
  const {state}=await openMockedStudio(page);
  const heading=preview(page).locator('[data-editor-slot="hero.heading"]').first();
  await heading.click();
  await page.getByRole('spinbutton',{name:'Font size',exact:true}).fill('100');
  await page.getByRole('spinbutton',{name:'Font size',exact:true}).press('Enter');
  await page.getByRole('button',{name:'Close text toolbar'}).click();
  await expect(heading).toHaveCSS('font-size','100px');
  await page.getByRole('button',{name:'tablet',exact:true}).click();
  await expect(heading).toHaveCSS('font-size','71px');
  await page.getByRole('button',{name:'phone',exact:true}).click();
  await expect(heading).toHaveCSS('font-size','45px');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect.poll(()=>state.draft.textPresentations.default['hero.heading'].size).toBe(100);
});

test('selected words retain multiple formats and Ctrl+Z/redo work in text and canvas',async({page})=>{
  await openMockedStudio(page);
  const heading=preview(page).locator('[data-editor-slot="hero.heading"]').first();
  await heading.click();
  const input=page.getByRole('textbox',{name:'Edit selected text'});
  await input.fill('Flowers made with love');
  await input.evaluate((el:HTMLTextAreaElement)=>{el.focus();el.setSelectionRange(8,12);el.dispatchEvent(new Event('select',{bubbles:true}));});
  await expect(page.getByText('Selected:',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Bold',exact:true}).click();
  await page.getByRole('button',{name:'Underline',exact:true}).click();
  await expect(input).toHaveValue('Flowers made with love');
  await expect(heading.locator('span').filter({hasText:/^made$/}).first()).toHaveCSS('text-decoration-line','underline');
  await input.press('Control+z');
  await expect(heading.locator('span').filter({hasText:/^made$/}).first()).not.toHaveCSS('text-decoration-line','underline');
  await input.press('Control+Shift+z');
  await expect(heading.locator('span').filter({hasText:/^made$/}).first()).toHaveCSS('text-decoration-line','underline');
  await page.getByRole('button',{name:'Close text toolbar'}).click();
  await heading.click();
  await page.getByRole('button',{name:'Close text toolbar'}).click();
  await heading.evaluate(el=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true,cancelable:true})));
  await expect(heading.locator('span').filter({hasText:/^made$/}).first()).not.toHaveCSS('text-decoration-line','underline');
});

test('homepage shows featured items only and all products route shows complete sortable catalogue',async({page})=>{
 const make=(id:string,title:string,price:number,featured:boolean)=>({id,title,price,featured,category:'Ribbon Bouquets',imageUrl:'',description:'Handmade flower',ribbonColors:['Red'],ribbonMaterial:'Ribbon',flowerCount:3,inStock:true,stockLeft:10,createdAt:'2026-11-01'});
 await openMockedStudio(page,'/',[make('featured','Featured Rose',300,true),make('ordinary','Regular Tulip',100,false)]);
 await expect(page.locator('#shop-section')).toContainText('Featured Rose');
 await expect(page.locator('#shop-section')).not.toContainText('Regular Tulip');
 await page.locator('#shop-section').getByRole('link',{name:'View more'}).click();
 await expect(page).toHaveURL(/\/all-products$/);
 await expect(page.locator('#shop-section')).toContainText('Regular Tulip');
 await expect(page.locator('#shop-section')).toContainText('Featured Rose');
 await page.getByLabel('Sort by',{exact:true}).selectOption('price-low');
 await expect(page.locator('.jb-catalog-grid').locator('> *').first()).toContainText('Regular Tulip');
});
test('navbar text box can be added and linked to a catalogue page',async({page})=>{
 const {state}=await openMockedStudio(page);
 await page.getByRole('button',{name:'Navigation bar',exact:true}).click();
 await page.getByRole('button',{name:'Add text box',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Floating text editor'})).toBeVisible();
 await page.getByRole('textbox',{name:'Edit selected text'}).fill('Browse gifts');
 await page.getByRole('textbox',{name:'Text box redirect'}).fill('/all-products');
 await page.getByRole('textbox',{name:'Text box redirect'}).press('Enter');
 await page.getByRole('button',{name:'Close text toolbar'}).click();
 await page.getByRole('button',{name:'Save',exact:true}).click();
 await expect.poll(()=>state.draft.navigationBoxes[0]?.text).toBe('Browse gifts');
 expect(state.draft.navigationBoxes[0].link).toBe('/all-products');
});

test('cart icon opens and closes the shopping drawer in studio preview',async({page})=>{
 const {errors}=await openMockedStudio(page);
 await preview(page).getByRole('button',{name:'View shopping cart'}).click({button:'right'});
 await expect(preview(page).getByRole('dialog',{name:'Shopping cart'})).toBeVisible();
 await preview(page).getByRole('button',{name:'Close shopping cart'}).click({button:'right'});
 await expect(preview(page).getByRole('dialog',{name:'Shopping cart'})).toHaveCount(0);
 expect(errors).toEqual([]);
});
test('custom cart icon upload is saved, published and remains clickable',async({page})=>{
 const {state}=await openMockedStudio(page);
 await page.getByRole('button',{name:'Navigation bar',exact:true}).click();
 await page.getByLabel('Upload cart icon',{exact:true}).setInputFiles({name:'cart.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDmcAAAAASUVORK5CYII=','base64')});
 await expect(preview(page).locator('#cart-btn img[data-custom-cart-icon]')).toBeVisible();
 await page.getByRole('button',{name:'Save',exact:true}).click();
 await expect.poll(()=>state.draft.cartIconUrl).toContain('res.cloudinary.com');
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Publish',exact:true}).click();
 await expect(page.getByText('Published and verified.')).toBeVisible();
 await page.goto('/all-products');
 await expect(page.locator('#cart-btn img[data-custom-cart-icon]')).toBeVisible();
 await page.getByRole('button',{name:'View shopping cart'}).click();
 await expect(page.getByRole('dialog',{name:'Shopping cart'})).toBeVisible();
 await page.getByRole('button',{name:'Close shopping cart'}).click();
 await expect(page.getByRole('dialog',{name:'Shopping cart'})).toHaveCount(0);
});

test('winter banner upload and crop keep the whole studio visible without opening DevTools',async({page})=>{
  await page.setViewportSize({width:1648,height:900});
  const {errors,state}=await openMockedStudio(page);
  await page.getByRole('button',{name:'Theme Manager',exact:true}).click();
  await page.getByRole('button',{name:'Winter / Christmas / New Year',exact:true}).click();
  await page.getByRole('button',{name:'Website Editor',exact:true}).click();
  await page.getByRole('button',{name:'Announcement banner',exact:true}).click();
  await page.getByLabel('Enabled',{exact:true}).check();
  await page.getByRole('heading',{name:'Banner photo',exact:true}).locator('..').locator('input[type=file]').setInputFiles({name:'winter.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDmcAAAAASUVORK5CYII=','base64')});
  await expect(page.getByRole('dialog',{name:'Crop Banner photo'})).toBeVisible();
  await page.getByRole('button',{name:'Save crop to draft'}).click();
  await expect(page.getByRole('dialog',{name:'Crop Banner photo'})).toHaveCount(0);
  await expect(preview(page).locator('.jb-theme-banner img')).toBeVisible();
  for(const width of [1648,830,1648]){
    await page.setViewportSize({width,height:900});
    await expect(page.getByRole('button',{name:'Publish',exact:true})).toBeInViewport();
    await expect(page.locator('.jb-studio-workspace')).toBeInViewport();
    await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);
  }
  await page.getByRole('button',{name:'Refresh preview',exact:true}).click();
  await expect(page.getByRole('button',{name:'Publish',exact:true})).toBeEnabled();
  await expect(preview(page).locator('.jb-theme-banner img')).toBeVisible();
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect.poll(()=>state.draft.themeBanners.winter.imageUrl).toContain('c_crop');
  expect(errors).toEqual([]);
});

test('left-click edits sign-in; right-click opens safe auth preview',async({page})=>{
 const {state,errors}=await openMockedStudio(page);
 const sign=preview(page).locator('#sign-in-btn [data-studio-copy="navButton.4"]');
 await sign.click();
 await expect(page.getByRole('dialog',{name:'Floating text editor'})).toBeVisible();
 await expect(page.getByRole('textbox',{name:'Edit selected text'})).toHaveValue(/Sign In/i);
 await page.getByRole('button',{name:'Close text toolbar'}).click();
 await sign.click({button:'right'});
 await expect(page.getByLabel('Preview page')).toHaveValue('auth');
 await expect(preview(page).getByText('Sign In to Your Account')).toBeVisible();
 await preview(page).getByText('Sign Up (OTP Verification)').click({button:'right'});
 await expect(preview(page).getByText('Create Customer Account')).toBeVisible();
 expect(state.writes).toBe(0);expect(errors).toEqual([]);
});
test('registered responsive boxes persist device-specific layout overrides',async({page})=>{
 const {state,errors}=await openMockedStudio(page);
 const brand=preview(page).locator('[data-flow-box="navbar.brand"]');
 await brand.click({position:{x:3,y:3}});
 await expect(page.getByText('Selected responsive box',{exact:true})).toBeVisible();
 await page.getByLabel('Width (%)',{exact:true}).fill('30');
 await page.getByLabel('Padding',{exact:true}).fill('12');
 await page.getByRole('button',{name:'Save',exact:true}).click();
 await expect.poll(()=>state.draft.flowLayouts?.default?.['box:navbar.brand']?.desktop?.width).toBe(30);
 await page.getByRole('button',{name:'phone',exact:true}).click();
 await expect(page.getByLabel('Padding',{exact:true})).toHaveValue('8');
 await page.getByLabel('Padding',{exact:true}).fill('4');
 await page.getByRole('button',{name:'Save',exact:true}).click();
 await expect.poll(()=>state.draft.flowLayouts?.default?.['box:navbar.brand']?.phone?.padding).toBe(4);
 expect(errors).toEqual([]);
});
