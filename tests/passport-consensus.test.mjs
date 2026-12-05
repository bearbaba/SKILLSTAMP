import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyPassportTx,classifyTx} from '../lib/verification.js';
test('live API recognition failure: finalized leader return with majority disagreement',()=>{
 const tx={status:'FINALIZED',execution:'SUCCESS',consensus:'MAJORITY_DISAGREE'};
 assert.equal(classifyPassportTx(tx),'undetermined');
 assert.equal(classifyTx(tx),'error');
});
test('accepted consensus is distinct from agreed rollback',()=>{
 assert.equal(classifyPassportTx({status:'FINALIZED',execution:'SUCCESS',consensus:'MAJORITY_AGREE'}),'accepted');
 assert.equal(classifyPassportTx({status:'FINALIZED',execution:'ERROR',consensus:'MAJORITY_AGREE'}),'rollback');
});
test('missing consensus never becomes accepted for passport',()=>{
 assert.equal(classifyPassportTx({status:'FINALIZED',execution:'SUCCESS'}),'unverified');
 assert.equal(classifyPassportTx({status:'ACCEPTED',execution:'SUCCESS',consensus:'MAJORITY_AGREE'}),'pending');
});
