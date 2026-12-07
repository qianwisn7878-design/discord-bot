const {
    Events
} = require('discord.js');
const TERMS_CHANNEL_ID =
    '1551594410754580481';
const TERMS_AGREED_ROLE_ID =
    '1552414580926455860';
const TERMS_NOT_AGREED_ROLE_ID =
    '1552411367137349713';
const PRIVACY_AGREED_ROLE_ID =
    '1552414582402711623';
const PRIVACY_NOT_AGREED_ROLE_ID =
    '1552414146732236830';
const ALL_TERMS_AGREED_ROLE_ID =
    '1552414388491911199';
let termsMessageId = null;
let privacyMessageId = null;
const CHECK_EMOJI = '✅';
function isCheckEmoji(reaction) {
    if (
        !reaction ||
        !reaction.emoji
    ) {
        return false;
    }
    return (
        reaction.emoji.name ===
        CHECK_EMOJI
    );
}
function getKoreanTime() {
    return new Intl.DateTimeFormat(
        'ko-KR',
        {
            timeZone: 'Asia/Seoul',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        }
    ).format(
        new Date()
    );
}
async function createTermsMessages(client) {
    try {
        const channel =
            await client.channels.fetch(
                TERMS_CHANNEL_ID
            );
        if (
            !channel ||
            !channel.isTextBased()
        ) {
            console.error(
                '[약관] 약관 채널을 찾을 수 없습니다.'
            );
            return;
        }
        const messages =
            await channel.messages.fetch({
                limit: 50
            });
        const existingTerms=messages.find(
                message =>
                    message.author.id ===
                        client.user.id &&
                    message.content.includes(
                        '[ 필수 ] 이용약관 동의'
                    )
            )||(termsMessageId?await channel.messages.fetch(termsMessageId).catch(error=>{if(error.status!==404&&error.code!==10008)throw error;return null;}):null);
        const existingPrivacy=messages.find(
                message =>
                    message.author.id ===
                        client.user.id &&
                    message.content.includes(
                        '[ 필수 ] 개인정보 수집 및 이용 동의'
                    )
            )||(privacyMessageId?await channel.messages.fetch(privacyMessageId).catch(error=>{if(error.status!==404&&error.code!==10008)throw error;return null;}):null);
        if (existingTerms) {
            termsMessageId =
                existingTerms.id;
        } else {
            const message =
                await channel.send({
                    content:
                        '[ 필수 ] 이용약관 동의\n\n' +
                        '이용약관에 동의하신다면 해당 메세지에 체크 반응을 눌러주세요.'
                });
            await message.react(
                CHECK_EMOJI
            );
            termsMessageId =
                message.id;
        }
        if (existingPrivacy) {
            privacyMessageId =
                existingPrivacy.id;
        } else {
            const message =
                await channel.send({
                    content:
                        '[ 필수 ] 개인정보 수집 및 이용 동의\n\n' +
                        '개인정보 수집 및 이용에 동의하신다면 해당 메세지에 체크 반응을 눌러주세요.'
                });
            await message.react(
                CHECK_EMOJI
            );
            privacyMessageId =
                message.id;
        }
        console.log(
            '[약관] 약관 메시지 확인 완료'
        );
        console.log(
            `[약관] 이용약관 메시지 ID: ${termsMessageId}`
        );
        console.log(
            `[약관] 개인정보 메시지 ID: ${privacyMessageId}`
        );
    } catch (error) {
        console.error(
            '[약관] 메시지 생성 실패:',
            error
        );
    }
}
async function updateAllTermsRole(member) {
    if (member.guild.id === '1492461447568162876') return;
    try {
        const hasTerms =
            member.roles.cache.has(
                TERMS_AGREED_ROLE_ID
            );
        const hasPrivacy =
            member.roles.cache.has(
                PRIVACY_AGREED_ROLE_ID
            );
        const hasAll =
            member.roles.cache.has(
                ALL_TERMS_AGREED_ROLE_ID
            );
        if (
            hasTerms &&
            hasPrivacy
        ) {
            if (!hasAll) {
                await member.roles.add(
                    ALL_TERMS_AGREED_ROLE_ID
                );
                console.log(
                    `[약관] ${member.user.tag} → 모든 약관 동의 역할 지급 완료`
                );
            }
            return;
        }
        if (hasAll) {
            await member.roles.remove(
                ALL_TERMS_AGREED_ROLE_ID
            );
            console.log(
                `[약관] ${member.user.tag} → 모든 약관 동의 역할 제거 완료`
            );
        }
    } catch (error) {
        console.error(
            '[약관] 모든 약관 동의 역할 처리 실패:',
            error
        );
    }
}
async function agreeTerms(member) {
    if (member.guild.id === '1492461447568162876') return;
    try {
        if (member.guild.id === '1492461447568162876' && member.client?.__setPremierConsent) {
            member.client.__setPremierConsent(member.id, 'terms', true, member);
        }
        console.log(
            `[약관] ${member.user.tag} → 이용약관 동의 처리`
        );
        await member.roles.remove(
            TERMS_NOT_AGREED_ROLE_ID
        ).catch(() => {});
        await member.roles.add(
            TERMS_AGREED_ROLE_ID
        );
        console.log(
            `[약관] ${member.user.tag} → 이용약관 동의 역할 지급 완료`
        );
        await updateAllTermsRole(
            member
        );
        if (member.guild.id === '1492461447568162876' && member.client?.__syncPremierMembership) {
            await member.client.__syncPremierMembership(member.id);
        }
        try {
            await member.send({
                content:
                    '이용약관에 동의하셨습니다.\n\n' +
                    `동의 시간: ${getKoreanTime()}`
            });
            console.log(
                `[약관] ${member.user.tag} → 이용약관 동의 DM 전송 완료`
            );
        } catch (error) {
            console.error(
                `[약관] ${member.user.tag} 이용약관 동의 DM 전송 실패:`,
                error.message
            );
        }
    } catch (error) {
        console.error(
            `[약관] ${member.user.tag} 이용약관 동의 처리 실패:`,
            error
        );
    }
}
async function disagreeTerms(member) {
    if (member.guild.id === '1492461447568162876') return;
    try {
        if (member.guild.id === '1492461447568162876' && member.client?.__setPremierConsent) {
            member.client.__setPremierConsent(member.id, 'terms', false, member);
        }
        console.log(
            `[약관] ${member.user.tag} → 이용약관 동의 취소`
        );
        await member.roles.remove(
            TERMS_AGREED_ROLE_ID
        ).catch(() => {});
        await member.roles.add(
            TERMS_NOT_AGREED_ROLE_ID
        );
        console.log(
            `[약관] ${member.user.tag} → 이용약관 미동의 역할 지급 완료`
        );
        await updateAllTermsRole(
            member
        );
        if (member.guild.id === '1492461447568162876' && member.client?.__syncPremierMembership) {
            await member.client.__syncPremierMembership(member.id);
        }
    } catch (error) {
        console.error(
            `[약관] ${member.user.tag} 이용약관 동의 취소 실패:`,
            error
        );
    }
}
async function agreePrivacy(member) {
    try {
        if (member.guild.id === '1492461447568162876' && member.client?.__setPremierConsent) {
            member.client.__setPremierConsent(member.id, 'privacy', true, member);
        }
        console.log(
            `[약관] ${member.user.tag} → 개인정보 수집 및 이용 동의 처리`
        );
        await member.roles.remove(
            PRIVACY_NOT_AGREED_ROLE_ID
        ).catch(() => {});
        await member.roles.add(
            PRIVACY_AGREED_ROLE_ID
        );
        console.log(
            `[약관] ${member.user.tag} → 개인정보 동의 역할 지급 완료`
        );
        await updateAllTermsRole(
            member
        );
        if (member.guild.id === '1492461447568162876' && member.client?.__syncPremierMembership) {
            await member.client.__syncPremierMembership(member.id);
        }
        try {
            await member.send({
                content:
                    '개인정보 수집 및 이용에 동의하셨습니다.\n\n' +
                    `동의 시간: ${getKoreanTime()}`
            });
            console.log(
                `[약관] ${member.user.tag} → 개인정보 동의 DM 전송 완료`
            );
        } catch (error) {
            console.error(
                `[약관] ${member.user.tag} 개인정보 동의 DM 전송 실패:`,
                error.message
            );
        }
    } catch (error) {
        console.error(
            `[약관] ${member.user.tag} 개인정보 동의 처리 실패:`,
            error
        );
    }
}
async function disagreePrivacy(member) {
    try {
        if (member.guild.id === '1492461447568162876' && member.client?.__setPremierConsent) {
            member.client.__setPremierConsent(member.id, 'privacy', false, member);
        }
        console.log(
            `[약관] ${member.user.tag} → 개인정보 동의 취소`
        );
        await member.roles.remove(
            PRIVACY_AGREED_ROLE_ID
        ).catch(() => {});
        await member.roles.add(
            PRIVACY_NOT_AGREED_ROLE_ID
        );
        console.log(
            `[약관] ${member.user.tag} → 개인정보 미동의 역할 지급 완료`
        );
        await updateAllTermsRole(
            member
        );
        if (member.guild.id === '1492461447568162876' && member.client?.__syncPremierMembership) {
            await member.client.__syncPremierMembership(member.id);
        }
    } catch (error) {
        console.error(
            `[약관] ${member.user.tag} 개인정보 동의 취소 실패:`,
            error
        );
    }
}
async function handleReactionAdd(
    reaction,
    user
) {
    try {
        if (user.bot) {
            return;
        }
        if (reaction.partial) {
            await reaction.fetch();
        }
        if (reaction.message.partial) {
            await reaction.message.fetch();
        }
        if (
            reaction.message.channelId !==
            TERMS_CHANNEL_ID
        ) {
            return;
        }
        if (!isCheckEmoji(reaction)) {
            return;
        }
        const member =
            await reaction.message.guild.members
                .fetch(user.id)
                .catch(() => null);
        if (!member) {
            return;
        }
        if (
            reaction.message.id ===
            termsMessageId
        ) {
            await agreeTerms(
                member
            );
            return;
        }
        if (
            reaction.message.id ===
            privacyMessageId
        ) {
            await agreePrivacy(
                member
            );
            return;
        }
    } catch (error) {
        console.error(
            '[약관] 반응 추가 처리 실패:',
            error
        );
    }
}
async function handleReactionRemove(
    reaction,
    user
) {
    try {
        if (user.bot) {
            return;
        }
        if (reaction.partial) {
            await reaction.fetch();
        }
        if (reaction.message.partial) {
            await reaction.message.fetch();
        }
        if (
            reaction.message.channelId !==
            TERMS_CHANNEL_ID
        ) {
            return;
        }
        if (!isCheckEmoji(reaction)) {
            return;
        }
        const member =
            await reaction.message.guild.members
                .fetch(user.id)
                .catch(() => null);
        if (!member) {
            return;
        }
        if (
            reaction.message.id ===
            termsMessageId
        ) {
            await disagreeTerms(
                member
            );
            return;
        }
        if (
            reaction.message.id ===
            privacyMessageId
        ) {
            await disagreePrivacy(
                member
            );
            return;
        }
    } catch (error) {
        console.error(
            '[약관] 반응 제거 처리 실패:',
            error
        );
    }
}
async function startTermsSystem(client) {
    startCommunityTermsSystem(client);
    if(!client.__termsLeaveCleanupInstalled){client.__termsLeaveCleanupInstalled=true;(client.__termsOn||client.on).call(client,Events.GuildMemberRemove,member=>{removeDepartedTermsReactions(client,member).catch(e=>console.error('[약관] 퇴장 반응 정리 실패:',e.message));});}
    await createTermsMessages(
        client
    );
    client.on(
        Events.MessageReactionAdd,
        handleReactionAdd
    );
    client.on(
        Events.MessageReactionRemove,
        handleReactionRemove
    );
    console.log(
        '✅ 약관 동의 시스템 시작'
    );
}
module.exports = {startTermsSystem,createTermsMessages};

const COMMUNITY_TERMS_CONTENT='[ 필수 ] 이용약관 동의\n\n이용약관에 동의하신다면 해당 메세지에 체크 반응을 눌러주세요.';
const COMMUNITY_TERMS={guild:'1554439098490429442',channel:'1556927431502340150',agreed:'1566006162112122942',pending:'1565936804811776180'};
let communityTermsMessageId=null,communityTermsSetup=null;
const communityTermsQueues=new Map();
let communityTermsRefresh=null;
let communityReactionsChanged=null;
async function ensureCommunityTermsMessage(client){
 if(communityTermsSetup)return communityTermsSetup;
 communityTermsSetup=(async()=>{
  const channel=await client.channels.fetch(COMMUNITY_TERMS.channel);
  if(!channel?.isTextBased()||channel.guildId!==COMMUNITY_TERMS.guild)throw Error('커뮤니티 약관 채널을 확인하세요.');
  if(communityTermsMessageId){try{const message=await channel.messages.fetch(communityTermsMessageId);if(message.content!==COMMUNITY_TERMS_CONTENT)await message.edit({content:COMMUNITY_TERMS_CONTENT,allowedMentions:{parse:[]}});await message.react(CHECK_EMOJI);return message;}catch(e){if(e.code!==10008&&e.status!==404)throw e;communityTermsMessageId=null;}}
  let before;
  for(let page=0;page<50;page++){
   const messages=await channel.messages.fetch({limit:100,...(before?{before}:{})});
   const existing=messages.find(m=>m.author.id===client.user.id&&m.content.startsWith('[ 필수 ] 이용약관 동의'));
   if(existing){communityTermsMessageId=existing.id;if(existing.content!==COMMUNITY_TERMS_CONTENT)await existing.edit({content:COMMUNITY_TERMS_CONTENT,allowedMentions:{parse:[]}});await existing.react(CHECK_EMOJI);return existing;}
   if(messages.size<100){
    const message=await channel.send({content:COMMUNITY_TERMS_CONTENT,allowedMentions:{parse:[]}});
    communityTermsMessageId=message.id;await message.react(CHECK_EMOJI);return message;
   }
   before=messages.last().id;
  }
  throw Error('약관 채널 기록 확인 범위를 초과했습니다. 중복 생성을 중단합니다.');
 })();
 try{return await communityTermsSetup;}finally{communityTermsSetup=null;}
}
async function setCommunityConsent(member,agreed){
 const add=agreed?COMMUNITY_TERMS.agreed:COMMUNITY_TERMS.pending,remove=agreed?COMMUNITY_TERMS.pending:COMMUNITY_TERMS.agreed;
 const wasAgreed=member.roles.cache.has(COMMUNITY_TERMS.agreed);
 await member.roles.add(add,'커뮤니티 이용약관 '+(agreed?'동의':'미동의'));
 await member.roles.remove(remove,'커뮤니티 이용약관 상태 변경');
 if(agreed&&!wasAgreed){try{await member.send({content:'EnjoyTheGame 커뮤니티 이용약관에 동의하셨습니다.\n\n동의 시간: '+getKoreanTime()+'\n약관 확인: https://discord.com/channels/'+COMMUNITY_TERMS.guild+'/'+COMMUNITY_TERMS.channel,allowedMentions:{parse:[]}});}catch(e){console.error('[커뮤니티 약관] 확인 DM 전송 실패:',e.message);}}
}
function queueCommunityConsent(key,task){
 const pending=(communityTermsQueues.get(key)||Promise.resolve()).catch(()=>{}).then(task);
 communityTermsQueues.set(key,pending);
 pending.catch(e=>console.error('[커뮤니티 약관]',e.message)).finally(()=>{if(communityTermsQueues.get(key)===pending)communityTermsQueues.delete(key);});
 return pending;
}
async function communityTermsReaction(client,reaction,user,agreed){
 if(user.bot||reaction.message.channelId!==COMMUNITY_TERMS.channel||!isCheckEmoji(reaction))return;
 communityReactionsChanged?.add(user.id);
 return queueCommunityConsent(user.id,async()=>{
  if(reaction.partial)await reaction.fetch();
  if(reaction.message.partial)await reaction.message.fetch();
  const message=reaction.message;
  if(message.guildId!==COMMUNITY_TERMS.guild||message.author?.id!==client.user.id)return;
  if(!communityTermsMessageId)await ensureCommunityTermsMessage(client);
  if(message.id!==communityTermsMessageId)return;
  const member=await message.guild.members.fetch(user.id);
  await setCommunityConsent(member,agreed);
 });
}
function startCommunityTermsSystem(client){
 if(client.__communityTermsInstalled)return;client.__communityTermsInstalled=true;
 (client.__termsOn||client.on).call(client,Events.MessageReactionAdd,(reaction,user)=>{communityTermsReaction(client,reaction,user,true).catch(e=>console.error('[커뮤니티 약관]',e.message));});
 (client.__termsOn||client.on).call(client,Events.MessageReactionRemove,(reaction,user)=>{communityTermsReaction(client,reaction,user,false).catch(e=>console.error('[커뮤니티 약관]',e.message));});
 (client.__termsOn||client.on).call(client,Events.GuildMemberAdd,member=>{if(member.user.bot||member.guild.id!==COMMUNITY_TERMS.guild)return;queueCommunityConsent(member.id,()=>setCommunityConsent(member,false));});
 const refresh=()=>{
  if(communityTermsRefresh)return communityTermsRefresh;
  const changed=new Set();
  communityReactionsChanged=changed;
  communityTermsRefresh=(async()=>{
   const message=await ensureCommunityTermsMessage(client);
   if(message.author.id!==client.user.id)return;
   const route='/channels/'+COMMUNITY_TERMS.channel+'/messages/'+message.id+'/reactions/'+encodeURIComponent(CHECK_EMOJI);
   let after;
   while(true){
    const query=new URLSearchParams({limit:'100'});
    if(after)query.set('after',after);
    const users=await client.rest.get(route,{query});
    for(const user of users){
     if(user.bot||changed.has(user.id))continue;
     await queueCommunityConsent(user.id,async()=>{
      if(changed.has(user.id))return;
      let member;
      try{member=await message.guild.members.fetch({user:user.id,force:true});}
      catch(error){if(error.code===10007)return;throw error;}
      if(changed.has(user.id)||member.roles.cache.has(COMMUNITY_TERMS.agreed)&&!member.roles.cache.has(COMMUNITY_TERMS.pending))return;
      if(!member.roles.cache.has(COMMUNITY_TERMS.agreed))await member.roles.add(COMMUNITY_TERMS.agreed,'커뮤니티 약관 체크 반응 복구');
      if(member.roles.cache.has(COMMUNITY_TERMS.pending))await member.roles.remove(COMMUNITY_TERMS.pending,'커뮤니티 약관 체크 반응 복구');
     }).catch(()=>{});
    }
    if(users.length<100)break;
    const next=users.at(-1).id;
    if(next===after)throw Error('약관 반응 페이지가 반복되었습니다.');
    after=next;
   }
  })().catch(e=>console.error('[커뮤니티 약관] 확인 실패:',e.message)).finally(()=>{
   communityReactionsChanged=null;
   communityTermsRefresh=null;
  });
  return communityTermsRefresh;
 };
 refresh();const timer=setInterval(refresh,300000);timer.unref?.();
}

async function removeDepartedTermsReactions(client,member){
 if(!['1492461447568162876',COMMUNITY_TERMS.guild].includes(member.guild.id))return;
 const community=member.guild.id===COMMUNITY_TERMS.guild;
 const channel=await client.channels.fetch(community?COMMUNITY_TERMS.channel:TERMS_CHANNEL_ID);
 if(!channel?.isTextBased()||channel.guildId!==member.guild.id)return;
 const ids=new Set((community?[communityTermsMessageId]:[termsMessageId,privacyMessageId]).filter(Boolean));
 const messages=await channel.messages.fetch({limit:100});
 for(const message of messages.values())if(message.author.id===client.user.id&&
 (message.content.startsWith('[ 필수 ] 이용약관 동의')||!community&&message.content.startsWith('[ 필수 ] 개인정보 수집 및 이용 동의')))ids.add(message.id);
 const failures=[];
 for(const id of ids){
  try{await client.rest.delete('/channels/'+channel.id+'/messages/'+id+'/reactions/'+encodeURIComponent(CHECK_EMOJI)+'/'+member.id);}
  catch(e){if(e.code!==10008&&e.code!==10014&&e.code!==10003&&e.status!==404)failures.push(e.message);}
 }
 if(failures.length)throw Error(failures.join('; '));
}

