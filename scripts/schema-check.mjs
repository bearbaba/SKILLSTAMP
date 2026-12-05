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
const board='0xD0CD74bfD7BaEE48Bdc57304F062e8f17A1566A6';
const registry='0x2cb21FaE6d3c712f00004806e9e583a89910ce1c';
const holder='0xd6b8a3a5eb329410d9504784812b8569afa8c2af';
const hash=s=>createHash('sha256').update(s,'utf8').digest('hex');
const normalize=s=>s.replace(/\r\n/g,'\n').split('\n').map(x=>x.replace(/\s+$/,'')).join('\n').trimEnd();
const read=async(address,functionName,args=[])=>{
 const raw=await client.readContract({address,functionName,args,transactionHashVariant:TransactionHashVariant.LATEST_FINAL});
 return typeof raw==='string'?JSON.parse(raw):raw;
};
try{
 const source=readFileSync('contracts/skill_passport_v21.py','utf8');
 const schema=await client.getContractSchemaForCode(source);
 const methods=['create_program','preview_qualification','claim_qualification','get_qualification','get_program','stats'];
 if(methods.some(m=>!Object.hasOwn(schema?.methods||{},m)))throw Error('V2.1 schema mismatch');
 console.log('V21_UNSIGNED_SCHEMA_PASS',hash(source),JSON.stringify(schema));
 for(const [address,path] of [[board,'contracts/challenge_board.py'],[registry,'contracts/credential_registry.py']]){
  const deployed=await client.getContractCode(address);
  if(typeof deployed!=='string'||normalize(deployed)!==normalize(readFileSync(path,'utf8')))throw Error('V1 source mismatch: '+path);
 }
 const stats=await read(registry,'stats');
 if(String(stats.board).toLowerCase()!==board.toLowerCase())throw Error('V1 registry binding mismatch');
 const snapshots=[];
 for(const id of [1,2,3]){
  const c=await read(registry,'get_credential',[id]);
  const a=await read(board,'get_attempt',[c.attempt_id]);
  const ch=await read(board,'get_challenge',[c.challenge_id]);
  if(c.id!==id||c.holder!==holder||c.status!=='VALID'||c.verdict!=='PASS'||a.applicant!==holder||a.id!==c.attempt_id||a.challenge_id!==c.challenge_id||a.status!=='ASSESSED'||a.verdict!=='PASS'||ch.id!==c.challenge_id||ch.issuer!==c.issuer||c.issuer===holder||c.challenge_version!==a.challenge_version||a.challenge_version!==ch.version||c.rubric_sha256!==a.rubric_sha256||a.rubric_sha256!==ch.rubric_sha256||ch.rubric_sha256!==hash(ch.rubric)||c.evidence_sha256!==a.evidence_sha256||a.evidence_sha256!==hash(a.evidence)||ch.fixture_sha256!==hash(ch.reference_fixture))throw Error('Live credential invariant mismatch #'+id);
  snapshots.push({credential_id:id,challenge_id:c.challenge_id,issuer:c.issuer,holder:c.holder,title:ch.title,rubric_sha256:c.rubric_sha256,evidence_sha256:c.evidence_sha256,fixture_sha256:ch.fixture_sha256});
 }
 if(snapshots[0].challenge_id!==1||snapshots[2].challenge_id!==3||snapshots[0].evidence_sha256!==snapshots[1].evidence_sha256||snapshots[0].evidence_sha256===snapshots[2].evidence_sha256||snapshots[0].rubric_sha256===snapshots[2].rubric_sha256)throw Error('Demo policy assumptions not satisfied');
 console.log('V21_LIVE_INPUTS_VERIFIED',JSON.stringify(snapshots));
 console.log('V21_EXPECTED_PREVIEW_ONLY',JSON.stringify({credits:5,required_credits:5,eligible:true,credential_ids:[1,3]}));
}catch(e){console.error('V21_PREFLIGHT_FAILED',String(e.message||e));process.exitCode=1}

try{
 const address='0x235E8a7EEF84D204E58c3617c49530EF9fa9d88C';
 const source=readFileSync('contracts/skill_passport_v21.py','utf8');
 const deployed=await client.getContractCode(address);
 if(typeof deployed!=='string'||normalize(deployed)!==normalize(source))throw Error('V2.1 deployed source mismatch');
 const schema=await client.getContractSchema(address);
 const methods=['create_program','preview_qualification','claim_qualification','get_qualification','get_program','stats'];
 if(methods.some(m=>!Object.hasOwn(schema?.methods||{},m)))throw Error('V2.1 deployed schema mismatch');
 const stats=await read(address,'stats');
 if(stats.version!=='2.1'||stats.policy!=='EXACT_SOURCE_RECOGNITION_V21'||String(stats.board).toLowerCase()!==board.toLowerCase()||String(stats.registry).toLowerCase()!==registry.toLowerCase())throw Error('V2.1 binding or version mismatch');
 console.log('V21_DEPLOYED_SOURCE_MATCH',address,hash(source));
 console.log('V21_DEPLOYED_LATEST_FINAL',JSON.stringify(stats));
}catch(e){console.error('V21_DEPLOYED_CHECK_FAILED',String(e.message||e));process.exitCode=1}

try{
 const address='0x235E8a7EEF84D204E58c3617c49530EF9fa9d88C';
 const p=await read(address,'get_program',[1]);
 const stats=await read(address,'stats');
 const q=await read(address,'get_qualification',[1,holder]);
 const preview=await read(address,'preview_qualification',[1,holder,'[1,3]']);
 const canon=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canon).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';
 const {award_hash,...award}=q.award;
 const {program_hash,...program}=p;
 if(stats.programs!==1||stats.awards!==1||p.id!==1||p.owner!=='0x4c7cb73ac8f8999af21cfc9ff4cf2333a9508dcb'||program_hash!=='1b14b56dece688445fa00b7a8bb0a7161c8b7357f69dc7028e39d114a2177248'||hash(canon(program))!==program_hash)throw Error('Persisted program mismatch');
 if(q.status!=='VALID'||award_hash!=='f0dbab79d734e9e3bed532abf7751e130d02e703bb655efc5e89a05df514edf5'||hash(canon(award))!==award_hash||award.program_hash!==program_hash||award.holder!==holder||award.program_id!==1||award.credits!==5||canon(award.credential_ids)!=='[1,3]'||q.current.eligible!==true||q.current.credits!==5||q.current.required_credits!==5||canon(q.current)!==canon(preview)||canon(award.skills)!==canon(preview.skills)||preview.skills.some(x=>x.status!=='RECOGNIZED'))throw Error('Persisted qualification mismatch');
 console.log('V21_AWARD_HASH_RECOMPUTED',award_hash);
 console.log('V21_PERSISTED_QUALIFICATION',JSON.stringify(q));
 for(const ids of ['[1,2]','[1,1]']){
   let rejected=false;
   try{await read(address,'preview_qualification',[1,holder,ids])}catch(e){rejected=true;console.log('V21_NEGATIVE_PREVIEW_REJECTED',ids,String(e.message||e).slice(0,300))}
   if(!rejected)throw Error('Negative preview unexpectedly accepted: '+ids);
 }
 const after=await read(address,'stats');
 const afterQ=await read(address,'get_qualification',[1,holder]);
 if(canon(after)!==canon(stats)||canon(afterQ)!==canon(q))throw Error('Persisted state changed during verification');
}catch(e){console.error('V21_AWARD_CHECK_FAILED',String(e.message||e));process.exitCode=1}
