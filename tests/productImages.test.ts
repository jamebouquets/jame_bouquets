import test from 'node:test';
import assert from 'node:assert/strict';
import { productImageUrl, productImageSrcSet } from '../shared/productImages';
test('product images use size-limited automatic Cloudinary delivery without altering originals', () => {
 const source = 'https://res.cloudinary.com/demo/image/upload/v123/folder/rose.png';
 assert.equal(productImageUrl(source, 480), 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_480/v123/folder/rose.png');
 assert.match(productImageSrcSet(source,[320,640])!, /320w, .*640w/);
 const crop = source.replace('/v123/', '/c_crop,x_10,y_20,w_300,h_400/v123/');
 assert.match(productImageUrl(crop,640), /c_crop,x_10,y_20,w_300,h_400\/f_auto/);
 for (const url of ['https://example.com/rose.png', source+'?token=x', source.replace('/v123/','/s--signature--/v123/'), source.replace('.png','.gif')]) {
   assert.equal(productImageUrl(url,480),url); assert.equal(productImageSrcSet(url,[320,640]),undefined);
 }
});
