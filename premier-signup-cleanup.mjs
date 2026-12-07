const GUILD='1492461447568162876';
const oldDocuments=new Set(['1563934946454667306','1563934964054106279']);
const panels=[
 ['1551594410754580481',message=>/^\s*\[\s*필수\s*\]\s*(이용약관 동의|개인정보 수집 및 이용 동의)/.test(message.content)],
 ['1510258999529046116',message=>message.embeds.some(embed=>embed.title==='전화번호 등록')||message.components.some(row=>row.components.some(button=>button.customId==='phone_write'))]
];
export async function removePremierSignupMessages(client,done){
 const errors=[];
 for(const [id,matches] of panels){
  if(done.has(id))continue;
  try{
   const channel=await client.channels.fetch(id);
   if(channel?.guildId!==GUILD||!channel.isTextBased())throw Error('프리미어 팀 채널을 확인하세요.');
   if(id==='1551594410754580481'){
    for(const messageId of oldDocuments){
     try{await channel.messages.delete(messageId);}catch(error){if(error.code!==10008)throw error;}
    }
   }
   let before;
   for(let page=0;page<50;page++){
    const messages=await channel.messages.fetch({limit:100,...(before?{before}:{})});
    before=messages.last()?.id;
    for(const message of messages.values()){
     if(message.author.id!==client.user.id||!matches(message))continue;
     try{await message.delete();}catch(error){if(error.code!==10008)throw error;}
    }
    if(messages.size<100){done.add(id);break;}
   }
   if(!done.has(id))throw Error('메시지 탐색 범위를 초과했습니다.');
  }catch(error){errors.push(id+' · '+error.message);}
 }
 if(errors.length)throw Error(errors.join(' / '));
}
