import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeFlowLayouts,responsiveFlowBox,flowStyles} from '../shared/flowLayout';
test('flow layouts reject arbitrary selectors and CSS values',()=>{
 const data=sanitizeFlowLayouts({winter:{'box:navbar.brand':{desktop:{width:200,padding:-2,background:'url(https://invalid.example)',gap:8}},'box:x"]{}':{desktop:{width:40}}}});
 assert.deepEqual(data,{winter:{'box:navbar.brand':{desktop:{width:100,padding:0,gap:8}}}});
});
test('phone inherits desktop layout with adaptive spacing and independent overrides',()=>{
 assert.deepEqual(responsiveFlowBox({desktop:{width:40,padding:20,minHeight:100},phone:{padding:4}},'phone'),{width:40,padding:4,minHeight:65});
});
test('product card resizing reflows catalogue columns, without changing other themes',()=>{
 const css=flowStyles({winter:{'box:product.card':{desktop:{width:50}}}},'winter');
 assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/data-flow-box="product.card"/);
 assert.doesNotMatch(flowStyles({winter:{'box:product.card':{desktop:{width:50}}}},'default'),/product.card/);
});
