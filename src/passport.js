import './passport.css';
import {createClient} from 'genlayer-stable';
import {studionet} from 'genlayer-stable/chains';
import {classifyPassportTx} from '../lib/verification.js';

const $=id=>document.getElementById(id);
const addr=/^0x[0-9a-f]{40}$/i, hashRE=/^0x[0-9a-f]{64}$/i;
const KEY='skillstamp-passport-v2-pending';
let config=null, busy=false;
$('passport-app').innerHTML=`<header><a href="/">SKILLSTAMP / V1</a><span class="eyebrow">SKILL PASSPORT · STUDIONET 61999</span><button id="connect" class="secondary">Connect wallet</button></header>
<main><div class="eyebrow">V2 / CREDIT TRANSFER</div><h1>Make skills travel.</h1><p class="intro">Recognize existing evidence-bound credentials against a new qualification framework. No credit is awarded just because a previous assessment passed.</p>
<div class="status" id="status" role="status">Checking deployment…</div>
<div class="layout"><section><div class="eyebrow">01 / PROGRAM OWNER</div><h2>Define a qualification</h2><form id="program">
<label>Title<input id="title" required maxlength="100" placeholder="Blockchain developer qualification"></label>
<label>Trusted issuer wallets (JSON array)<textarea id="issuers" required placeholder='["0x…","0x…"]'></textarea></label>
<label>Mandatory skills (JSON array)<textarea id="framework" required></textarea></label>
<button type="button" id="example" class="secondary">Load example framework</button> <button data-write disabled>Create program</button></form></section>
<section><div class="eyebrow">02 / CREDENTIAL HOLDER</div><h2>Request recognition</h2><form id="recognize"><label>Program ID<input id="pid" type="number" min="1" step="1" required></label><label>Skill ID<input id="skill" required placeholder="EVENTS"></label><label>Existing V1 credential ID<input id="cid" type="number" min="1" step="1" required></label><button data-write disabled>Assess credit</button></form><p><small>Only the holder can request recognition. MATCHED is the only verdict that grants credits.</small></p></section>
<section><div class="eyebrow">03 / PUBLIC VERIFICATION</div><h2>Qualification progress</h2><form id="inspect"><label>Program ID<input id="inspectid" type="number" min="1" step="1" required></label><label>Holder wallet<input id="holder" required placeholder="0x…"></label><button id="inspectbtn" disabled>Read finalized state</button></form><p class="summary" id="total">—</p><div class="progress-track"><div class="progress-fill" id="bar"></div></div><div class="skills" id="skills"></div><p id="qualification" class="muted">No result loaded.</p></section>
<section><div class="eyebrow">04 / PROGRAM OWNER</div><h2>Award qualification</h2><form id="award"><label>Program ID<input id="awardid" required type="number" min="1" step="1"></label><label>Holder wallet<input id="awardholder" required placeholder="0x…"></label><button data-write disabled>Issue qualification</button></form><p><small>Every required competency must have a current valid credit. Revocation of an underlying credential invalidates a previously awarded qualification on readback.</small></p></section>
<section class="full"><div class="eyebrow">05 / EVIDENCE</div><h2>Inspect a program or assessment receipt</h2><form id="record"><label>Record type<select id="rtype"><option value="get_program">Program</option><option value="get_receipt">Recognition receipt</option></select></label><label>ID<input id="rid" type="number" min="1" required></label><button id="recordbtn" disabled>Read finalized record</button></form><pre id="raw">No record loaded.</pre></section>
<section class="full"><div class="eyebrow">06 / TRANSACTION</div><h2>Execution status</h2><p id="txstatus">No transaction submitted.</p><a id="txlink" hidden target="_blank" rel="noopener"></a><div class="actions"><button class="secondary" id="recheck">Recheck saved transaction</button></div><p><small>FINALIZED + SUCCESS may describe leader execution even when consensus disagrees. Confirm MAJORITY_AGREE and inspect the exact persisted record separately. Uncertain broadcasts remain locked in this browser.</small></p></section></div>
<footer>Independent testnet prototype. Credentials and qualifications attest to scoped supplied evidence, not identity, real-world licensure or accredited education. V1 is preserved.</footer></main>`;
function status(s){$('status').textContent=s}
function saved(){return JSON.parse(localStorage.getItem(KEY)||'null')}
function save(x){localStorage.setItem(KEY,JSON.stringify(x))}
function update(){const pending=saved();document.querySelectorAll('[data-write]').forEach(b=>b.disabled=busy||!config?.configured||!!pending);$('inspectbtn').disabled=$('recordbtn').disabled=!config?.configured}
function positive(s){const n=Number(s);if(!Number.isSafeInteger(n)||n<1||n>99999999)throw Error('Positive ID required');return n}
function wallet(s){s=s.trim();if(!addr.test(s))throw Error('Valid wallet address required');return s}
async function api(method,args=[]){const u=new URL('/api/passport',location.origin);if(method==='config')u.searchParams.set('op','config');else u.searchParams.set('method',method);args.forEach((v,i)=>u.searchParams.set('a'+i,String(v)));const r=await fetch(u,{cache:'no-store'});const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'Read failed');return j}
async function accounts(){if(!window.ethereum)throw Error('An EIP-1193 wallet is required');const a=await window.ethereum.request({method:'eth_requestAccounts'});return wallet(a[0]||'')}
$('connect').onclick=async()=>{try{const a=await accounts();$('connect').textContent=a.slice(0,6)+'…'+a.slice(-4);$('holder').value=a}catch(e){status(e.message)}};
$('example').onclick=()=>{$('framework').value=JSON.stringify([{id:'EVENTS',criterion:'Demonstrate deterministic event indexing and duplicate suppression.',credits:3},{id:'API',criterion:'Demonstrate authenticated integration and explicit API error handling.',credits:2}],null,2)};
async function check(){const p=saved();if(!p){$('txstatus').textContent='No unresolved saved transaction.';return}if(!p.hash){$('txstatus').textContent='Broadcast outcome uncertain. Do not retry until wallet and chain records are reconciled. Write lock retained.';return}
 $('txlink').hidden=false;$('txlink').href='https://explorer-studio.genlayer.com/tx/'+p.hash;$('txlink').textContent=p.hash;
 const res=await fetch('/api/tx?hash='+encodeURIComponent(p.hash),{cache:'no-store'});const j=await res.json();if(!res.ok||!j.ok)throw Error(j.error||'Transaction read failed');
 const state=classifyPassportTx(j);const messages={accepted:'Consensus accepted; verify persisted record separately.',rollback:'Consensus accepted a rollback; no successful write.',undetermined:'Validators disagreed; do not treat leader output as a persisted result. Verify finalized state before taking further action.',unverified:'Finalized but consensus is unverified. Check Explorer and persisted state.',pending:'Awaiting definitive result.'};
 $('txstatus').textContent=j.status+' / '+j.execution+' / '+(j.consensus||'UNKNOWN')+' — '+messages[state];
 if(['accepted','rollback','undetermined'].includes(state)){localStorage.removeItem(KEY);update()}
}
$('recheck').onclick=()=>check().catch(e=>status(e.message));
async function write(method,args){if(busy||saved()||!config?.configured)throw Error('Writes unavailable or previous transaction unresolved');busy=true;update();try{
 const actor=await accounts(), chain=await window.ethereum.request({method:'eth_chainId'});if(parseInt(chain,16)!==61999)throw Error('Select GenLayer Studionet 61999 before signing.');
 const fresh=await api('config');if(!fresh.configured||fresh.address.toLowerCase()!==config.address.toLowerCase())throw Error('Deployment changed; reload and verify.');
 const selected=await window.ethereum.request({method:'eth_accounts'});if(selected[0]?.toLowerCase()!==actor.toLowerCase())throw Error('Active wallet changed.');
 const client=createClient({chain:studionet,account:actor,provider:window.ethereum});
 save({method,args,actor,contract:config.address,hash:null});$('txstatus').textContent='Awaiting wallet signature. Do not retry while outcome is uncertain.';
 try{const hash=await client.writeContract({address:config.address,functionName:method,args,value:0n});if(!hashRE.test(hash||''))throw Error('No valid transaction hash');save({method,args,actor,contract:config.address,hash});await check()}catch(e){if(e?.code===4001){localStorage.removeItem(KEY)}throw e}
 }finally{busy=false;update()}}
const bind=(id,fn)=>$(id).onsubmit=e=>{e.preventDefault();Promise.resolve().then(fn).catch(err=>status(String(err.message||err)))};
bind('program',()=>{const s=JSON.parse($('framework').value), i=JSON.parse($('issuers').value);if(!Array.isArray(s)||!Array.isArray(i))throw Error('Expected JSON arrays');i.forEach(wallet);return write('create_program',[$('title').value.trim(),JSON.stringify(s),JSON.stringify(i)])});
bind('recognize',()=>write('assess_credit',[positive($('pid').value),$('skill').value.trim(),positive($('cid').value)]));
bind('award',()=>write('award_qualification',[positive($('awardid').value),wallet($('awardholder').value)]));
bind('record',async()=>{$('raw').textContent=JSON.stringify((await api($('rtype').value,[positive($('rid').value)])).value,null,2)});
bind('inspect',async()=>{const a=[positive($('inspectid').value),wallet($('holder').value)];$('total').textContent='—';$('bar').style.width='0';$('skills').replaceChildren();$('qualification').textContent='Reading finalized state…';const [p,q]=await Promise.all([api('get_progress',a),api('get_qualification',a)]);const v=p.value;$('total').textContent=v.credits+' / '+v.required_credits+' credits';$('bar').style.width=Math.max(0,Math.min(100,100*v.credits/v.required_credits))+'%';for(const s of v.skills){const row=document.createElement('div');row.className='skill';const b=document.createElement('b'), t=document.createElement('span');b.textContent=s.skill_id;t.textContent=s.status+' · '+s.credits;row.append(b,t);$('skills').append(row)}$('qualification').textContent='Qualification: '+q.value.status+' · '+(v.eligible?'Eligible':'Not eligible')});
async function init(){try{config=await api('config');status(config.configured?'Pinned V1 bindings verified · '+config.address:'V2 NOT CONFIGURED — writes disabled until the deployed passport address is verified.');update();if(saved())await check()}catch(e){status('Read unavailable: '+e.message);config=null;update()}}
void init();
