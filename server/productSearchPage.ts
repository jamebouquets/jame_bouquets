import {describeProduct,productSearchTitle,productSearchDescription,productBreadcrumbs,productImageAlt,cleanSeoText} from '../shared/productSeo';
const origin='https://jamebouquets.in';
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const json=(v:unknown)=>JSON.stringify(v).replace(/</g,'\\u003c');
const urlFor=(id:unknown)=>origin+'/products/'+encodeURIComponent(String(id));
const safeImage=(v:unknown)=>{try{const u=new URL(String(v));return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
export function productSitemapEntry(item:any){
 const raw=item.updatedAt;const at=typeof raw==='string'||raw instanceof Date?new Date(raw instanceof Date?raw.getTime():raw):null;
 const lastmod=at&&Number.isFinite(at.getTime())&&at.getTime()<=Date.now()?'<lastmod>'+at.toISOString()+'</lastmod>':'';
 const image=safeImage(item.imageUrl);
 return '<url><loc>'+esc(urlFor(item.id))+'</loc>'+lastmod+(image?'<image:image><image:loc>'+esc(image)+'</image:loc></image:image>':'')+'</url>';
}
export function renderProductSeoPage(shell:string,product:any){
 const url=urlFor(product.id),title=productSearchTitle(product),description=productSearchDescription(product),image=safeImage(product.imageUrl);
 const schema=describeProduct(product,url);
 const meta='<link rel="canonical" href="'+esc(url)+'"><meta property="og:url" content="'+esc(url)+'"><script id="storefront-product-data" type="application/ld+json">'+json(schema)+'</script><script id="storefront-breadcrumb-data" type="application/ld+json">'+json(productBreadcrumbs(product))+'</script>';
 const offers=schema.offers;const price=offers&&('lowPrice' in offers?'₹'+offers.lowPrice+' – ₹'+offers.highPrice:'₹'+offers.price);
 const detail='<main style="max-width:720px;margin:auto;padding:24px;font-family:Arial,sans-serif"><nav><a href="/">Jame Bouquets</a> · <a href="/all-products">All products</a></nav><h1>'+esc(product.title)+'</h1>'+(image?'<img style="max-width:100%;height:auto" src="'+esc(image)+'" alt="'+esc(productImageAlt(product))+'">':'')+'<p>'+esc(cleanSeoText(product.description,3000)||description)+'</p>'+(price?'<p>'+esc(price)+'</p>':'')+'<p>'+esc(offers?.availability?.endsWith('/InStock')?'In stock':'Check availability')+'</p><p>Enable JavaScript to select options and order. <a href="/returnpolicy">Refund policy</a></p></main>';
 let html=shell.replace(/<title>[^<]*<\/title>/,()=>'<title>'+esc(title)+'</title>').replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*/g,(_m,p)=>p+esc(description)).replace(/(<meta (?:name|property)="(?:og:title|twitter:title)" content=")[^"]*/g,(_m,p)=>p+esc(title)).replace(/(<meta property="og:type" content=")[^"]*/g,'$1product').replace(/<link rel="canonical"[^>]*>/g,'').replace(/<meta property="og:url"[^>]*>/g,'');
 if(image)html=html.replace(/(<meta (?:name|property)="(?:og:image|twitter:image)" content=")[^"]*/g,(_m,p)=>p+esc(image));
 return html.replace('</head>',()=>meta+'</head>').replace(/<noscript>\s*<style>#jb-boot-splash[\s\S]*?<\/noscript>/, ()=>'<noscript><style>#jb-boot-splash,#jb-boot-fallback{display:none!important}</style>'+detail+'</noscript>');
}
