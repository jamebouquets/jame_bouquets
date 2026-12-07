import test from 'node:test';
import assert from 'node:assert/strict';
import {withinRefundReportingWindow,canRequestRefund} from '../shared/accountOrderRules';
test('ordinary claim window changes presentation without removing eligibility for late claims',()=>{const now=Date.parse('2026-12-07T12:00:00Z');const order={status:'Delivered',deliveredAt:'2026-12-05T12:00:00Z',payment:{paymentStatus:'Verified'}};assert.equal(withinRefundReportingWindow(order,now),true);assert.equal(withinRefundReportingWindow(order,now+1),false);assert.equal(canRequestRefund(order),true);assert.equal(withinRefundReportingWindow({...order,deliveredAt:undefined},now),false);});
