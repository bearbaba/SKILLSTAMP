import {readFileSync} from 'node:fs';
import {createClient} from 'genlayer-stable';
import {studionet} from 'genlayer-stable/chains';
const client=createClient({chain:studionet});
const contracts=[["ChallengeBoard","contracts/challenge_board.py",["create_challenge","submit_evidence","assess_attempt","close_challenge","credential_permission","get_challenge","get_attempt","attempt_for","stats"]],["CredentialRegistry","contracts/credential_registry.py",["issue_credential","revoke_credential","get_credential","credential_for","stats"]]];
for(const [name,path,methods] of contracts){
 try{
  const code=readFileSync(path,'utf8');
  if(!code.startsWith('# { "Depends": "py-genlayer:'))throw Error('Invalid runner pin');
  const schema=await client.getContractSchemaForCode(code);
  if(!schema||!schema.methods)throw Error('Schema unavailable');
  const missing=methods.filter(m=>!Object.hasOwn(schema.methods,m));
  if(missing.length)throw Error('Missing methods: '+missing.join(', '));
  console.log('UNSIGNED_SCHEMA_PASS',name,JSON.stringify({constructor:schema.ctor,methods:Object.keys(schema.methods)}));
 }catch(e){console.error('UNSIGNED_SCHEMA_FAIL',name,String(e.message||e));process.exitCode=1}
}

import {TransactionHashVariant} from 'genlayer-stable/types';
import {createHash} from 'node:crypto';
const passport='0x1Aa8EAc8FcA7b2566Cd513A22Ae05a7950EdCe43';
const board='0xD0CD74bfD7BaEE48Bdc57304F062e8f17A1566A6';
const registry='0x2cb21FaE6d3c712f00004806e9e583a89910ce1c';
const normalize=s=>s.replace(/\r\n/g,'\n').split('\n').map(x=>x.replace(/\s+$/,'')).join('\n').trimEnd();
const parse=x=>typeof x==='string'?JSON.parse(x):x;
const read=(address,functionName,args=[])=>client.readContract({address,functionName,args,transactionHashVariant:TransactionHashVariant.LATEST_FINAL}).then(parse);
try{
 const source=readFileSync('contracts/skill_passport.py','utf8');
 const actual=await client.getContractCode(passport);
 if(typeof actual!=='string'||normalize(source)!==normalize(actual))throw Error('Passport deployed source mismatch');
 const schema=await client.getContractSchema(passport);
 const expected=['create_program','assess_credit','award_qualification','get_program','get_receipt','get_progress','get_qualification','stats'];
 if(expected.some(x=>!Object.hasOwn(schema.methods||{},x)))throw Error('Passport schema mismatch');
 const p=await read(passport,'stats');
 const r=await read(registry,'stats');
 const b=await read(board,'stats');
 if(String(p.board).toLowerCase()!==board.toLowerCase()||String(p.registry).toLowerCase()!==registry.toLowerCase()||String(r.board).toLowerCase()!==board.toLowerCase())throw Error('V1 binding mismatch');
 const credential=await read(registry,'get_credential',[1]);
 const attempt=await read(board,'get_attempt',[credential.attempt_id]);
 if(credential.holder!==attempt.applicant||credential.evidence_sha256!==attempt.evidence_sha256)throw Error('Existing V1 credential linkage mismatch');
 console.log('PASSPORT_SOURCE_MATCH',passport,createHash('sha256').update(source).digest('hex'));
 console.log('PASSPORT_SCHEMA',JSON.stringify(Object.keys(schema.methods)));
 console.log('PASSPORT_LATEST_FINAL',JSON.stringify(p),'V1_REGISTRY',JSON.stringify(r),'V1_BOARD',JSON.stringify(b));
 console.log('V1_CREDENTIAL_LINK',JSON.stringify({id:credential.id,holder:credential.holder,issuer:credential.issuer,status:credential.status,evidence_sha256:credential.evidence_sha256}));
}catch(e){console.error('PASSPORT_LIVE_CHECK_FAILED',String(e.message||e));process.exitCode=1}
