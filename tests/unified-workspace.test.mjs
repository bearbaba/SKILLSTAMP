import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('canonical and legacy entry points load the same application',()=>{
 for(const page of ['index.html','passport.html']) assert.match(read(page),/src="\/src\/main\.js"/);
 assert.ok(read('src/main.js').includes("location.pathname==='/passport.html'"));
});
test('all five views share navigation and one mounted verifier',()=>{
 const main=read('src/main.js'),passport=read('src/qualification.js');
 for(const page of ['overview','workflow','explorer','transactions','passport']) {
  assert.ok(main.includes('data-page="'+page+'"'));
  assert.ok(main.includes('id="'+page+'"'));
 }
 assert.ok(main.includes("mountPassport($('passport'),"));
 assert.ok(main.includes('id="credentialPane"'));
 assert.ok(main.includes('passportUI.setHolder(value.holder)'));
 assert.ok(main.includes("openCredential(proof.value.id)"));
 assert.ok(passport.includes('openCredential(s.credential_id)'));
 assert.ok(passport.includes('export function mountPassport(root,'));
 assert.ok(!passport.includes("$('app').innerHTML"));
 const ids=s=>[...s.matchAll(/id="([a-zA-Z][\w-]*)"/g)].map(m=>m[1]);
 assert.deepEqual(ids(passport).filter(id=>ids(main).includes(id)),[]);
});
test('passport reads finalized API without signing and clears stale result',()=>{
 const s=read('src/qualification.js');
 assert.ok(s.includes("fetch('/api/qualification?"));
 assert.ok(s.includes("input.addEventListener('input'"));
 assert.ok(s.includes("seq!==active"));
 assert.doesNotMatch(s,/writeContract|eth_requestAccounts|eth_sendTransaction/);
});
test('passport styling does not apply globally',()=>{
 const css=read('src/qualification.css');
 assert.ok(css.includes('.passport-workspace'));
 assert.doesNotMatch(css,/^(body|header|nav|main|input|button|\*)\s*\{/m);
});
