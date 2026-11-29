import {readFile} from 'node:fs/promises';
import path from 'node:path';
import type {Request,Response} from 'express';
import {sanitizeSiteContent} from '../shared/siteEditor';
import {injectPublishedHome} from '../shared/heroPreload';
const backend='https://jerrys-garden.onrender.com';
let template:Promise<string>|undefined;
function loadTemplate(){
 return template??=(async()=>{
  try{return await readFile(path.join(process.cwd(),'dist','index.html'),'utf8');}
  catch{
   const response=await fetch('https://jamebouquets.in/index.html',{signal:AbortSignal.timeout(2000)});
   if(!response.ok)throw Error('Static homepage unavailable');
   const html=await response.text();if(!html.includes('JB_DYNAMIC_HOME'))throw Error('Invalid homepage template');return html;
  }
 })().catch(e=>{template=undefined;throw e;});
}
export default async function handler(req:Request,res:Response){
 if(req.method!=='GET'&&req.method!=='HEAD')return res.status(405).end();
 try{
  const query=Object.keys(req.query||{});
  const isApp=/JameBouquetsAndroid\//.test(req.headers['user-agent']||'');
  // Studio, owner entry and Android keep their existing shell behaviour.
  const skip=query.includes('owner')||query.includes('studio-preview')||isApp;
  const [html,data]=await Promise.all([loadTemplate(),skip?Promise.resolve(null):fetch(backend+'/api/site-content',{signal:AbortSignal.timeout(1300)}).then(async r=>r.ok?await r.json():null).catch(()=>null)]);
  const published=data?.success&&data?.content?sanitizeSiteContent(data.content):null;
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
  // Only the anonymous published website snapshot is cached. Never cache owner/preview/app variants.
  res.setHeader('Vary','User-Agent');
  res.setHeader('Vercel-CDN-Cache-Control',published&&!skip?'public, s-maxage=20, stale-while-revalidate=30':'no-store');
  return res.status(200).send(published?injectPublishedHome(html,published):html);
 }catch{
  res.setHeader('Cache-Control','no-store');
  return res.redirect(302,'/index.html');
 }
}
