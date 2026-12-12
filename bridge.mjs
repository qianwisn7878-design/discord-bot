import {createHmac,randomUUID} from 'node:crypto';
export function loadBotConfig(env=process.env){const names=['DISCORD_BOT_TOKEN','DISCORD_CLIENT_ID','ETG_SITE_URL','ETG_SITE_ACCESS_TOKEN','ETG_BRIDGE_SECRET'];for(const name of names)if(!env[name]?.trim())throw Error('.env 파일의 '+name+' 설정이 없습니다. 홈페이지에서 봇 설정 파일을 다시 내려받으세요.');const config=Object.fromEntries(names.map(name=>[name,env[name].trim()]));const site=new URL(config.ETG_SITE_URL);if(site.protocol!=='https:'||site.username||site.password)throw Error('ETG_SITE_URL은 HTTPS 홈페이지 주소여야 합니다.');config.ETG_SITE_URL=site.origin;return config;}
export function createBridge(config,fetchImpl=fetch){let websiteMs;
 let nextRequestAt=0, blockedUntil=0;
 const rateLimitError=()=>Object.assign(Error('홈페이지 요청 제한 · 잠시 후 다시 시도합니다.'),{status:429});
 async function waitForRequestSlot(){
  const now=Date.now();
  if(now<blockedUntil)throw rateLimitError();
  const scheduled=Math.max(now,nextRequestAt);
  if(scheduled-now>10000)throw Object.assign(Error('홈페이지 동기화 요청 대기열이 가득 찼습니다.'),{status:503});
  nextRequestAt=scheduled+250;
  if(scheduled>now)await new Promise(resolve=>setTimeout(resolve,scheduled-now));
  if(Date.now()<blockedUntil)throw rateLimitError();
 }
 return async function bridge(path,body){if(!['/api/discord-bot/role-sync','/api/discord-bot/inhouse-tier','/api/discord-bot/application-review','/api/discord-bot/community-registration','/api/discord-bot/relay/exchange','/api/discord-bot/relay/poll','/api/discord-bot/relay/result','/api/discord-bot/rosters-refresh','/api/discord-bot/legacy-state','/api/discord-bot/statistics','/api/discord-bot/state','/api/discord-bot/heartbeat','/api/discord-bot/interaction','/api/discord-bot/veto','/api/discord-bot/action'].includes(path))throw Error('허용되지 않은 연동 경로');await waitForRequestSlot();const heartbeat=path==='/api/discord-bot/heartbeat';if(heartbeat&&body)body={...body,websiteMs};const method=body?'POST':'GET',raw=body?JSON.stringify(body):'',timestamp=String(Date.now()),nonce=randomUUID();const signature=createHmac('sha256',config.ETG_BRIDGE_SECRET).update(timestamp+'\n'+nonce+'\n'+method+'\n'+path+'\n'+raw).digest('hex');let response;const started=performance.now();try{response=await fetchImpl(config.ETG_SITE_URL+path,{method,redirect:'error',headers:{'Content-Type':'application/json','OAI-Sites-Authorization':'Bearer '+config.ETG_SITE_ACCESS_TOKEN,'X-ETG-Timestamp':timestamp,'X-ETG-Nonce':nonce,'X-ETG-Signature':signature},...(body?{body:raw}:{}),signal:AbortSignal.timeout(path==='/api/discord-bot/action'&&body?.path==='/api/premier/scrims'&&['start','begin-match','join-voice','import-set','next-set','finish'].includes(body?.data?.action)?120000:40000)});}catch{throw Error('홈페이지 연결이 지연되고 있습니다. 네트워크와 홈페이지 주소를 확인하세요.');}if(response.status===429){
   const now=Date.now();
   const retryAfter=response.headers?.get('Retry-After');
   const seconds=retryAfter==null?NaN:Number(retryAfter);
   const retryAt=Number.isFinite(seconds)?now+seconds*1000:Date.parse(retryAfter??'');
   blockedUntil=Math.max(blockedUntil,Number.isFinite(retryAt)?Math.max(now+1000,retryAt):now+60000);
   throw rateLimitError();
  }
  let data;try{data=await response.json()}catch{throw Error('홈페이지가 연동 응답을 보내지 않았습니다. 봇 설정 파일을 다시 내려받아 적용하세요.');}if(!response.ok)throw Object.assign(Error((data.error||'홈페이지 요청 실패 · HTTP '+response.status)+(data.settingsUrl?'\n정보 연동: '+data.settingsUrl:'')),{status:response.status});if(heartbeat)websiteMs=Math.round(performance.now()-started);return data;};}
export function eventComponents(event,site){const disabled=event.status!=='모집 중';return [{type:1,components:[{type:2,style:1,label:event.participants.length>=event.capacity?'예약 신청':'참가 신청',custom_id:'etg:join:'+event.id,disabled},{type:2,style:4,label:'참가·예약 취소',custom_id:'etg:leave:'+event.id,disabled},{type:2,style:5,label:'정보 연동하기',url:site+'/home#settings'},{type:2,style:5,label:'홈페이지에서 보기',url:site+'/home?scrim='+encodeURIComponent(event.id)+'#scrims'}]}];}
export function eventEmbed(event){return {title:event.title.slice(0,256),color:0xb3e96a,description:(event.description||'ETG 발로란트 내전').slice(0,1000),fields:[{name:'일정',value:'<t:'+Math.floor(Date.parse(event.startsAt)/1000)+':F>'},{name:'진행',value:'BO'+event.bestOf+' · '+event.status},{name:'참가 '+event.participants.length+'/'+event.capacity+'명',value:event.participants.map((player,index)=>(index+1)+'. '+player.name+' · 내전 '+player.tier+'티어').join('\n').slice(0,1000)||'아직 참가자가 없습니다.'},{name:'예약',value:(event.reservations?.length||0)+'명'}]};}
