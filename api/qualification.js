import {createClient} from 'genlayer-stable';
import {studionet} from 'genlayer-stable/chains';
import {TransactionHashVariant} from 'genlayer-stable/types';
import {createHash} from 'node:crypto';
const address='0x235E8a7EEF84D204E58c3617c49530EF9fa9d88C';
const client=createClient({chain:studionet});
const canon=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canon).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';
const hash=v=>createHash('sha256').update(canon(v),'utf8').digest('hex');
const same=(a,b)=>canon(a)===canon(b);
async function read(functionName,args=[]){
 const raw=await client.readContract({address,functionName,args,transactionHashVariant:TransactionHashVariant.LATEST_FINAL});
 return typeof raw==='string'?JSON.parse(raw):raw;
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).json({ok:false,error:'GET only'});
 const pid=Number(req.query?.program),holder=req.query?.holder;
 if(!/^\d{1,8}$/.test(String(req.query?.program))||!Number.isSafeInteger(pid)||pid<1||typeof holder!=='string'||!/^0x[a-fA-F0-9]{40}$/.test(holder))return res.status(400).json({ok:false,error:'Valid program ID and holder required'});
 try{
  const [stats,p,q]=await Promise.all([read('stats'),read('get_program',[pid]),read('get_qualification',[pid,holder])]);
  if(stats.version!=='2.1'||stats.policy!=='EXACT_SOURCE_RECOGNITION_V21'||stats.board.toLowerCase()!=='0xd0cd74bfd7baee48bdc57304f062e8f17a1566a6'||stats.registry.toLowerCase()!=='0x2cb21fae6d3c712f00004806e9e583a89910ce1c')throw Error('Contract binding mismatch');
  const {program_hash,...program}=p;
  if(p.id!==pid||hash(program)!==program_hash)throw Error('Program hash mismatch');
  let verified=false;
  if(q.status==='VALID'||q.status==='INVALIDATED'){
   const {award_hash,...award}=q.award;
   if(hash(award)!==award_hash||award.program_hash!==program_hash||award.holder!==holder.toLowerCase()||award.program_id!==pid||q.current.program_hash!==program_hash||q.current.holder!==holder.toLowerCase()||q.current.program_id!==pid)throw Error('Award binding mismatch');
   verified=q.status==='VALID'&&q.current.eligible===true&&q.current.credits===q.current.required_credits&&same(award.skills,q.current.skills)&&award.credits===q.current.credits;
   if(q.status==='VALID'&&!verified)throw Error('Inconsistent qualification');
  }else if(q.status!=='NOT_AWARDED')throw Error('Unexpected qualification state');
  return res.status(200).json({ok:true,address,chainId:61999,readMode:'LATEST_FINAL',checkedAt:new Date().toISOString(),verified,program:p,qualification:q,stats});
 }catch(e){return res.status(502).json({ok:false,error:'Finalized verification unavailable: '+String(e?.message||e).slice(0,200)})}
}
