import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SITE_CONTENT} from '../shared/siteEditor';
import {heroPreloadMarkup,injectPublishedHome} from '../shared/heroPreload';
test('preload uses published mobile and desktop images with matching responsive candidates',()=>{
 const content={...DEFAULT_SITE_CONTENT,theme:'winter' as const};
 const html=heroPreloadMarkup(content);
 assert.match(html,/Hero_Mobile.png/);assert.match(html,/Hero_Desktop.png/);assert.match(html,/max-width: 700px/);assert.match(html,/fetchpriority="high"/);
 const changed={...content,themeMobileMedia:{...content.themeMobileMedia,winter:'https://res.cloudinary.com/demo/image/upload/v1/new.webp'}};
 assert.match(heroPreloadMarkup(changed),/new.webp/);assert.doesNotMatch(heroPreloadMarkup(changed),/Hero_Mobile.png/);
 assert.equal(heroPreloadMarkup({...content,sections:{...content.sections,visible:{...content.sections.visible,hero:false}}}),'');
 assert.match(injectPublishedHome('<!-- JB_DYNAMIC_HOME -->',changed),/jb-published-home/);
});
