import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GRIEVANCE_NEXT,grievanceDeadlines,grievanceText} from '../shared/grievance';
test('acknowledgement is due in 48 hours and resolution in one calendar month',()=>{assert.deepEqual(grievanceDeadlines('2026-01-31T10:00:00.000Z'),{ackDueAt:'2026-02-02T10:00:00.000Z',resolveDueAt:'2026-02-28T10:00:00.000Z'});});
test('complaints must be acknowledged before closure and can be reopened',()=>{assert.deepEqual(GRIEVANCE_NEXT['Complaint Received'],['Acknowledged']);assert.ok(GRIEVANCE_NEXT.Resolved.includes('Closed'));assert.ok(GRIEVANCE_NEXT.Closed.includes('Under Investigation'));});
test('complaint input is bounded',()=>{assert.equal(grievanceText(null),'');assert.equal(grievanceText(' x '),'x');assert.equal(grievanceText('a'.repeat(4000)).length,3000);});
