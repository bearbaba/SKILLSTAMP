import {createClient} from 'genlayer-stable';
import {studionet} from 'genlayer-stable/chains';
import {TransactionHashVariant} from 'genlayer-stable/types';
const client=createClient({chain:studionet});
const ADDRESS=/^0x[0-9a-f]{40}$/i;
const BOARD='0xd0cd74bfd7baee48bdc57304f062e8f17a1566a6';
const REGISTRY='0x2cb21fae6d3c712f00004806e9e583a89910ce1c';
const methods={stats:[],get_program:['id'],get_receipt:['id'],get_progress:['id','address'],get_qualification:['id','address']};
const clean=v=>JSON.parse(JSON.stringify(v,(_,x)=>typeof x==='bigint'?x.toString():x));
const parse=v=>typeof v==='string'?JSON.parse(v):v;
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).json({ok:false,error:'GET only'});
 const address=process.env.SKILLSTAMP_PASSPORT_ADDRESS||'';
 const configured=ADDRESS.test(address)&&![BOARD,REGISTRY,'0x'+'0'.repeat(40)].includes(address.toLowerCase());
 if(!configured)return res.status(200).json({ok:true,configured:false,chainId:61999});
 try{
  const read=(functionName,args)=>client.readContract({address,functionName,args,transactionHashVariant:TransactionHashVariant.LATEST_FINAL});
  const stats=parse(await read('stats',[]));
  if(String(stats?.board).toLowerCase()!==BOARD||String(stats?.registry).toLowerCase()!==REGISTRY)
    return res.status(503).json({ok:false,error:'Passport V1 binding mismatch'});
  if(req.query?.op==='config')return res.status(200).json({ok:true,configured:true,chainId:61999,address,stats:clean(stats)});
  const method=req.query?.method;
  if(typeof method!=='string'||!Object.hasOwn(methods,method))return res.status(400).json({ok:false,error:'Read method not allowed'});
  const args=methods[method].map((kind,i)=>{
   const v=req.query?.['a'+i];
   if(typeof v!=='string')throw Error('Argument missing');
   if(kind==='address'){if(!ADDRESS.test(v))throw Error('Invalid wallet');return v;}
   if(!/^[1-9][0-9]{0,7}$/.test(v))throw Error('Invalid ID');
   return Number(v);
  });
  return res.status(200).json({ok:true,configured:true,value:clean(parse(await read(method,args))),finality:'LATEST_FINAL'});
 }catch(e){return res.status(502).json({ok:false,error:'Passport read unavailable: '+String(e?.message||e).slice(0,150)})}
}
