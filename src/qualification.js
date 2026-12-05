import './qualification.css';
const demo='0xD6b8A3A5eB329410D9504784812b8569afA8C2aF';
const explorer='https://explorer-studio.genlayer.com';
export function mountPassport(root,{openCredential,useWallet}={}){
const $=id=>root.querySelector('#'+id);
root.innerHTML=`<div class="passport-heading"><div><span class="eyebrow">PROGRAM RECOGNITION</span><h2>Skill Passport</h2><p>Check which earned credentials satisfy a sealed competency framework, and inspect the original evidence records.</p></div><span class="passport-tag">READ ONLY · LATEST_FINAL</span></div><section class="query"><form id="form"><label>Program ID<input id="pid" type="number" min="1" max="99999999" value="1" required></label><label>Holder wallet<input id="holder" value="${demo}" required pattern="0x[a-fA-F0-9]{40}"></label><button id="verify">Verify on-chain ↗</button></form><div class="passport-tools"><button type="button" id="useHolderWallet">Use connected wallet</button><button type="button" id="loadPassportDemo">Load verified example</button></div><div id="status" role="status">Select Verify on-chain to read finalized state.</div></section><section class="result" id="result" hidden><article class="certificate"><p class="eyebrow">QUALIFICATION / FINALIZED RECORD</p><div class="seal">S✳</div><h2 id="title"></h2><p id="awardstate" class="state"></p><div class="metric"><b id="credits"></b><span>RECOGNIZED CREDITS</span></div><div class="track"><div id="bar"></div></div><dl><dt>Holder</dt><dd id="holderout"></dd><dt>Qualification hash</dt><dd id="hash"></dd></dl></article><article class="detail"><p class="eyebrow">SOURCE / EVIDENCE CHAIN</p><h2>Recognized competencies</h2><div id="skills"></div><dl><dt>Program hash</dt><dd id="programhash"></dd><dt>Read mode</dt><dd id="readmode"></dd><dt>Checked at</dt><dd id="checked"></dd></dl><div class="links"><a id="contract" target="_blank" rel="noopener">Contract ↗</a><a href="https://github.com/bearbaba/SKILLSTAMP/actions/runs/47497112972" target="_blank" rel="noopener">Independent CI ↗</a><a id="demotx" href="${explorer}/tx/0xa9868f8ed1d52a2ca08428dfaf2979568b2140e581b7177bbfb818f35822bc25" target="_blank" rel="noopener" hidden>Demo claim transaction ↗</a></div></article></section><footer>Testnet protocol prototype. Credentials attest to supplied evidence, not accredited education or real-world identity. A source read failure is not proof of revocation.</footer>`;
const set=(id,v)=>$(id).textContent=String(v??'—');
let active=0;
function setHolder(holder){$('holder').value=holder;$('holder').dispatchEvent(new Event('input'));}
$('useHolderWallet').onclick=()=>{const holder=useWallet?.();if(holder)setHolder(holder);else set('status','Connect a wallet in the header or enter a holder address.');};
$('loadPassportDemo').onclick=()=>{$('pid').value='1';setHolder(demo);};
for(const input of [$('pid'),$('holder')])input.addEventListener('input',()=>{
 active++;$('result').hidden=true;$('verify').disabled=false;set('status','Inputs changed. Verify again to read the finalized record.');
});
$('form').onsubmit=async e=>{
 e.preventDefault();const seq=++active;const pid=$('pid').value,holder=$('holder').value;
 $('result').hidden=true;$('verify').disabled=true;set('status','Reading LATEST_FINAL and recomputing hashes…');
 try{
  const r=await fetch('/api/qualification?'+new URLSearchParams({program:pid,holder}),{cache:'no-store'});
  const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Verification failed');if(seq!==active)return;
  const q=d.qualification,p=d.program,c=q.current;
  set('title',p.title);set('awardstate',q.status==='VALID'&&d.verified?'VALID · HASH VERIFIED':q.status);
  $('awardstate').className='state '+(d.verified?'valid':'');
  set('credits',c?c.credits+'/'+c.required_credits:'—');$('bar').style.width=c&&c.required_credits>0?Math.max(0,Math.min(100,c.credits/c.required_credits*100))+'%':'0%';
  set('holderout',holder);set('hash',q.award?.award_hash);set('programhash',p.program_hash);set('readmode',d.readMode);set('checked',d.checkedAt);
  $('skills').replaceChildren();
  for(const s of (c?.skills||p.skills)){
   const el=document.createElement('div');el.className='skill';const title=document.createElement('b');title.textContent=s.skill_id||s.id;
   const detail=document.createElement('span');detail.textContent=s.status?s.status+' · '+s.credits+' credits · Credential #'+s.credential_id:'Required · '+s.credits+' credits';
   el.append(title,detail);
   if(Number.isSafeInteger(s.credential_id)&&s.credential_id>0&&openCredential){const button=document.createElement('button');button.type='button';button.className='source-credential';button.textContent='Inspect credential #'+s.credential_id+' ↗';button.onclick=()=>openCredential(s.credential_id);el.append(button);}
   $('skills').append(el);
  }
  $('contract').href=explorer+'/address/'+d.address;
  $('demotx').hidden=!(q.award?.award_hash==='f0dbab79d734e9e3bed532abf7751e130d02e703bb655efc5e89a05df514edf5');
  $('result').hidden=false;set('status',d.verified?'Verified directly from finalized chain state · program and award hashes match.':'Finalized chain state read · '+q.status);
 }catch(err){if(seq===active)set('status',String(err.message||err));}finally{if(seq===active)$('verify').disabled=false;}
};
return {setHolder};
}
