import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeStudioPro,makeSection,sectionActive,studioWarnings} from '../shared/studioPro';
import {sanitizeSiteContent,DEFAULT_SITE_CONTENT} from '../shared/siteEditor';
import {sanitizeFlowBox,flowDeclarations,responsiveFlowBox} from '../shared/flowLayout';
test('custom pages are bounded, normalized and retain unique URLs',()=>{
 const a={id:'page-1',slug:'Winter Sale!',title:'Winter sale',enabled:true,sections:[{...makeSection('section-1','hero'),image:'javascript:alert(1)',link:'//evil.example'}]};
 const p=sanitizeStudioPro({pages:[a,{...a,id:'page-2'}]});
 assert.equal(p.pages.length,1);assert.equal(p.pages[0].slug,'winter-sale');
 assert.equal(p.pages[0].sections[0].image,'');assert.equal(p.pages[0].sections[0].link,'/all-products');
 assert.equal(sanitizeSiteContent({...DEFAULT_SITE_CONTENT,studioPro:p}).studioPro?.pages[0].slug,'winter-sale');
});
test('campaign visibility has explicit start and end bounds',()=>{
 const s={...makeSection('section-1','hero'),starts:'2026-12-01T00:00:00.000Z',ends:'2026-12-02T00:00:00.000Z'};
 assert.equal(sectionActive(s,Date.parse(s.starts)-1),false);assert.equal(sectionActive(s,Date.parse(s.starts)),true);assert.equal(sectionActive(s,Date.parse(s.ends)),false);
});
test('preflight flags missing image alt and unavailable internal page links',()=>{
 const p=sanitizeStudioPro({pages:[{id:'page-1',slug:'winter',title:'Winter',enabled:true,sections:[{...makeSection('section-1','image'),image:'https://res.cloudinary.com/demo/image/upload/a.png',link:'/pages/unknown'}]}]});
 assert.equal(studioWarnings(p).length,3);
});
test('mobile visibility overrides desktop and wins over layout display',()=>{
 const box=responsiveFlowBox({desktop:{layout:'row',hidden:false},phone:{hidden:true}},'phone');
 assert.ok(flowDeclarations(box,'box:navbar.inner').endsWith('display:none!important'));
 assert.deepEqual(sanitizeFlowBox({opacity:999,gradient:'url(https://evil.example)',layout:'row',paddingLeft:-4}),{opacity:100,paddingLeft:0,layout:'row'});
});
