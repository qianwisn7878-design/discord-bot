const {Collection,Events}=require('discord.js');
const phone=require('./systems/phoneSystem.cjs'),activity=require('./systems/activityTimeSystem.cjs'),nickname=require('./systems/valorantNicknameSystem.cjs');
const age=require('./systems/ageSystem.cjs'),gender=require('./systems/genderSystem.cjs'),tier=require('./systems/tierSystem.cjs');
module.exports=function installLegacy(client){
 client.legacyCommands=new Collection();
 for(const file of ['command-13.cjs','command-14.cjs']){const command=require('./commands/'+file);client.legacyCommands.set(command.data.name,command);}
 client.once(Events.ClientReady,async()=>{
  for(const [moduleName,method] of [
   ['joinLeaveLogSystem','startJoinLeaveLogSystem'],['chatLogSystem','startChatLogSystem'],['voiceLogSystem','startVoiceLogSystem'],['reactionLogSystem','startReactionLogSystem'],['autoRoleSystem','startAutoRoleSystem'],['roleLogSystem','startRoleLogSystem'],['termsSystem','startTermsSystem'],['photoTimeoutSystem','startPhotoTimeoutSystem']
  ]){if(moduleName==='termsSystem'&&client.__premierWebsiteOnboarding)continue;try{await require('./systems/'+moduleName+'.cjs')[method](client);if(moduleName==='termsSystem')client.__legacyStatus.termsReady=true;}catch(error){client.__legacyStatus.errors.push(moduleName+': '+error.message);}}
  try{await client.__ensureInformationPanels();}catch(error){client.__legacyStatus.errors.push('입력 안내 메시지 복구 실패');}
  try{await require('./systems/googleSheetSyncSystem.cjs').startGoogleSheetSync(client);}catch(error){client.__legacyStatus.errors.push('Google 시트 연결 실패');}
 });
 client.on(Events.InteractionCreate,async interaction=>{
  if(!client.__isLegacyInteraction(interaction)||!await client.__authorizeLegacy(interaction))return;
  const id=interaction.customId||'';
if(interaction.guildId==='1492461447568162876'&&(/^(age_select_|gender_|valorant_nickname_|activity_time_|tier_select_|tier_grade_|tier_back$|position_)/.test(id)||(interaction.isChatInputCommand()&&interaction.commandName==='정보추가'&&['닉네임','나이','성별','발로란트 티어','포지션','활동시간'].includes(interaction.options.getString('항목')))))return interaction.reply({content:'이 정보는 커뮤니티 가입 정보와 홈페이지 설정에서 자동으로 연동됩니다.',flags:64});

  if(client.__premierWebsiteOnboarding&&['phone_write','phone_modal'].includes(id))return interaction.reply({content:'프리미어 팀 가입 정보는 https://enjoythegame.kr/premier-onboarding 에서 입력해 주세요.',flags:64});
  if(interaction.isModalSubmit()){if(id==='phone_modal')return phone.handlePhoneModal(interaction);if(id==='valorant_nickname_modal')return nickname.handleValorantNicknameModal(interaction);if(id==='activity_time_modal_step1')return activity.handleActivityTimeModalStep1(interaction);if(id==='activity_time_modal_step2')return activity.handleActivityTimeModalStep2(interaction);}
  if(interaction.isButton()){
   if(id==='phone_write')return phone.handlePhoneButton(interaction);if(id==='valorant_nickname_write')return nickname.handleValorantNicknameButton(interaction);if(id==='activity_time_write')return activity.handleActivityTimeButton(interaction);if(id==='activity_time_step2_open')return activity.handleActivityTimeStep2Button(interaction);
   if(id.startsWith('age_select_'))return age.handleAgeButton(interaction);
   if(id.startsWith('gender_'))return gender.handleGenderButton(interaction);
   if(id.startsWith('tier_select_'))return tier.handleTierButton(interaction);
   if(id.startsWith('tier_grade_'))return tier.handleTierGradeButton(interaction);
   if(id==='tier_back')return tier.handleTierBackButton(interaction);
  }
  if(interaction.isChatInputCommand())await client.legacyCommands.get(interaction.commandName)?.execute(interaction);
 });
};
