import './qualification.css';
const $=id=>document.getElementById(id);
const demo='0xD6b8A3A5eB329410D9504784812b8569afA8C2aF';
const explorer='https://explorer-studio.genlayer.com';
$('app').innerHTML=`<header><a class="brand" href="/">S<span>✳</span> SKILLSTAMP <small>V2</small></a><nav><a href="/">Assessment studio</a><a href="https://github.com/bearbaba/SKILLSTAMP">Source ↗</a></nav><span class="network">STUDIONET · 61999</span></header><main><section class="intro"><div><p class="eyebrow">SKILL PASSPORT / PUBLIC VERIFIER</p><h1>Skills become<br><em>qualifications.</em></h1><p class="lede">Verify a qualification against the original AI-assessed credentials, sealed recognition policy and finalized GenLayer state.</p></div><div class="aside"><span>PROTOCOL / V2</span><b>01 Assess → 02 Recognize → 03 Verify</b><p>Live verification. No wallet or transaction required.</p></div></section><section class="query"><form id="form"><label>Program ID<input id="pid" type="number" min="1" max="99999999" value="1" required></label><label>Holder wallet<input id="holder" value="${demo}" required pattern="0x[a-fA-F0-9]{40}"></label><button id="verify">Verify on-chain ↗</button></form><div id="status" role="status">Select Verify on-chain to read finalized state.</div></section><section class="result" id="result" hidden><article class="certificate"><p class="eyebrow">QUALIFICATION / FINALIZED RECORD</p><div class="seal">S✳</div><h2 id="title"></h2><p id="awardstate" class="state"></p><div class="metric"><b id="credits"></b><span>RECOGNIZED CREDITS</span></div><div class="track"><div id="bar"></div></div><dl><dt>Holder</dt><dd id="holderout"></dd><dt>Qualification hash</dt><dd id="hash"></dd></dl></article><article class="detail"><p class="eyebrow">SOURCE / EVIDENCE CHAIN</p><h2>Recognized competencies</h2><div id="skills"></div><dl><dt>Program hash</dt><dd id="programhash"></dd><dt>Read mode</dt><dd id="readmode"></dd><dt>Checked at</dt><dd id="checked"></dd></dl><div class="links"><a id="contract" target="_blank" rel="noopener">Contract ↗</a><a href="https://github.com/bearbaba/SKILLSTAMP/actions/runs/47497112972" target="_blank" rel="noopener">Independent CI ↗</a><a id="demotx" href="${explorer}/tx/0xa9868f8ed1d52a2ca08428dfaf2979568b2140e581b7177bbfb818f35822bc25" target="_blank" rel="noopener" hidden>Demo claim transaction ↗</a></div></article></section><footer>Testnet protocol prototype. Credentials attest to supplied evidence, not accredited education or real-world identity. A source read failure is not proof of revocation.</footer></main>`;
const set=(id,v)=>$(id).textContent=String(v??'—');
let active=0;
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
   el.append(title,detail);$('skills').append(el);
  }
  $('contract').href=explorer+'/address/'+d.address;
  $('demotx').hidden=!(q.award?.award_hash==='f0dbab79d734e9e3bed532abf7751e130d02e703bb655efc5e89a05df514edf5');
  $('result').hidden=false;set('status',d.verified?'Verified directly from finalized chain state · program and award hashes match.':'Finalized chain state read · '+q.status);
 }catch(err){if(seq===active)set('status',String(err.message||err));}finally{if(seq===active)$('verify').disabled=false;}
};
