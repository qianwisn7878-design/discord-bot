import {createHmac, timingSafeEqual} from 'node:crypto';
import {createServer} from 'node:http';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

export function startPremierPhoneIntake({secret, port, onSaved, host='0.0.0.0', file=new URL('./legacy/data/userInfo.json', import.meta.url)}){
 if(!secret||!Number.isInteger(port)||port<0||port>65535)throw new Error('전화번호 수신 설정을 확인하세요.');
 const path=file instanceof URL?fileURLToPath(file):file;
 const seen=new Map();
 const respond=(response,status)=>response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(status===200?'{"saved":true}':'{"saved":false}');
 const server=createServer({requestTimeout:6000,headersTimeout:5000},async(request,response)=>{
  if(request.method!=='POST'||request.url!=='/etg/premier-phone')return respond(response,404);
  const timestamp=request.headers['x-etg-phone-time'];
  const nonce=request.headers['x-etg-phone-nonce'];
  const signature=request.headers['x-etg-phone-signature'];
  const fresh=()=>Math.abs(Date.now()-Number(timestamp))<=30000;
  if(typeof timestamp!=='string'||!/^\d{13}$/.test(timestamp)||!fresh()||
    typeof nonce!=='string'||!/^[0-9a-f]{32}$/.test(nonce)||
    typeof signature!=='string'||!/^[0-9a-f]{64}$/.test(signature))return respond(response,401);
  const size=Number(request.headers['content-length']);
  if(!Number.isInteger(size)||size<1||size>512)return respond(response,413);
  try{
   const chunks=[];
   let received=0;
   for await(const chunk of request){
    received+=chunk.length;
    if(received>size){request.destroy();return;}
    chunks.push(chunk);
   }
   const raw=Buffer.concat(chunks);
   const expected=createHmac('sha256',secret).update('etg-premier-phone-v1\n'+timestamp+'\n'+nonce+'\n').update(raw).digest();
   if(!fresh()||!timingSafeEqual(expected,Buffer.from(signature,'hex')))return respond(response,401);
   for(const [key,expires] of seen)if(expires<Date.now())seen.delete(key);
   if(seen.has(nonce))return respond(response,409);
   const {userId,phone}=JSON.parse(raw);
   if(typeof userId!=='string'||!/^\d{17,20}$/.test(userId)||typeof phone!=='string'||!/^010\d{8}$/.test(phone))return respond(response,400);
   const data=JSON.parse(fs.readFileSync(path,'utf8'));
   if(!data||typeof data!=='object'||Array.isArray(data))return respond(response,503);
   data.users??={};
   if(typeof data.users!=='object'||Array.isArray(data.users))return respond(response,503);
   const existing=data.users[userId]??data[userId]??{};
   if(typeof existing!=='object'||Array.isArray(existing))return respond(response,503);
   const formatted=phone.slice(0,3)+'-'+phone.slice(3,7)+'-'+phone.slice(7);
   data.users[userId]={...existing,phone:formatted,연락처:formatted};
   fs.writeFileSync(path+'.website-phone.tmp',JSON.stringify(data),{mode:0o600});
   fs.renameSync(path+'.website-phone.tmp',path);
   seen.set(nonce,Number(timestamp)+30000);
   respond(response,200);
   Promise.resolve().then(()=>onSaved?.(userId)).catch(()=>console.error('[전화번호 수신] 역할 동기화 재시도 대기'));
  }catch{
   if(!response.headersSent)respond(response,503);
  }
 });
 server.on('error',error=>console.error('[전화번호 수신] 시작 실패 · '+(error.code||'서버 오류')));
 return server.listen(port,host);
}
