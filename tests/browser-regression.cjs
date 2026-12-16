const {chromium}=require(process.env.TALO_PLAYWRIGHT_MODULE || 'playwright-core');
const fs=require('fs');const root=require('path').resolve(__dirname,'../hosted');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/brave',headless:true,args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});let me=0,chat=0,transcribe=0,rejectHistory=false,delayHistory=false;const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.addInitScript(()=>{
 class Native {start(){setTimeout(()=>this.onerror?.({error:'network'}),10)}abort(){}stop(){this.onend?.({})}}
 window.SpeechRecognition=Native;
 Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>({getTracks:()=>[{stop(){window.micStopped=true}}]})}});
 window.AudioContext=class {resume(){return Promise.resolve()}close(){return Promise.resolve()}createMediaStreamSource(){return{connect(){}}}createAnalyser(){const start=Date.now();return{fftSize:512,getFloatTimeDomainData(a){a.fill(Date.now()-start<350?0.006:0)}}}};
 window.MediaRecorder=class {static isTypeSupported(){return true}constructor(){this.state='inactive'}start(){this.state='recording'}stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['a'.repeat(200)])});this.onstop?.()}};
});
await page.route('https://talo.test/**',async route=>{const p=new URL(route.request().url()).pathname;
 if(p.startsWith('/api/')){let data={}; if(p==='/api/bootstrap'){me++;data={me:{providers:{openrouter:true,gemini:true},cloudSpeech:true},history:{exchanges:Array.from({length:8},()=>({question:'Test question',answer:'Test answer'}))},profile:{display_name:''},conversations:[{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',title:'Saved thread'}]}}if(p.startsWith('/api/conversations/')){
 if(delayHistory)await new Promise(resolve=>setTimeout(resolve,400));
 if(rejectHistory)return route.fulfill({status:503,contentType:'text/html',body:'<p>Restarting</p>'});
 data={exchanges:[{question:'Earlier question',answer:'Earlier answer'}],hasMore:true};
 }if(p==='/api/history')data={exchanges:Array.from({length:8},()=>({question:'Test question',answer:'Test answer'}))};if(p==='/api/profile')data={display_name:''};if(p==='/api/transcribe'){transcribe++;data={text:'Talo how are you'}}if(p==='/api/chat'){chat++;data={reply:'I am ready.',provider:'openrouter',archived:true,conversationId:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'}}return route.fulfill({json:data});}
 const f=p==='/'?'index.html':p.split('/').pop();return route.fulfill({body:fs.readFileSync(root+'/'+f),contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html'});
});
await page.goto('https://talo.test/');await page.locator('#email').fill('demo@example.com');await page.waitForTimeout(100);if(me!==0)throw Error('Old session resumed without credentials');if(!await page.locator('#login').isVisible())throw Error('Login hidden while typing');await page.locator('#password').fill('test-password');await page.locator('#login-button').click();await page.locator('#workspace').waitFor({state:'visible'});
if(await page.locator('#speech-service').isVisible())throw Error('Microphone settings leaked onto main page');await page.locator('#open-settings').click();await page.locator('#speech-service').waitFor({state:'visible'});
const dialogLayout=await page.evaluate(()=>{
 const dialog=document.querySelector('#settings-dialog');
 const check=document.querySelector('#consent').getBoundingClientRect();
 const label=document.querySelector('#consent + span').getBoundingClientRect();
 return {width:check.width,overflow:dialog.scrollWidth>dialog.clientWidth+1,labelVisible:label.right<=dialog.getBoundingClientRect().right};
});
if(dialogLayout.width>30||dialogLayout.overflow||!dialogLayout.labelVisible)throw Error('Mobile settings overflow: '+JSON.stringify(dialogLayout));
await page.locator('#close-settings').click();
const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,messages:getComputedStyle(document.querySelector('#messages')).overflowY}));if(layout.overflow||layout.messages!=='visible')throw Error('Mobile scroll trap '+JSON.stringify(layout));
if(await page.locator('#messages').textContent())throw Error('Sign-in did not start blank');await page.evaluate(()=>{window.TaloPlayback.speak=async()=>{window.testSpoken=(window.testSpoken||0)+1;};});
await page.locator('#conversation-toggle').click();await page.waitForFunction(()=>document.querySelector('#messages').textContent.includes('I am ready.'),null,{timeout:10000});if(chat!==1||transcribe!==1)throw Error('Speech did not reach chat');await page.locator('#conversation-toggle').click();if(!await page.evaluate(()=>window.micStopped))throw Error('Microphone did not stop');await page.locator('#dictate').click();await page.waitForFunction(()=>document.querySelector('#dictation-status').textContent.includes('Listening'));await page.waitForTimeout(220);await page.locator('#dictate').click();await page.waitForFunction(()=>document.querySelector('#message').value.includes('Talo how are you'));if(transcribe!==2||chat!==1)throw Error('Manual dictation stop lost audio or submitted automatically');
await page.locator('#message').fill('unsent draft text');await page.locator('#new-chat').click();await page.locator('#chat-sidebar summary').click();await page.locator('#chat-list button').filter({hasText:'how are you'}).first().click();if(await page.locator('#message').inputValue()!=='unsent draft text')throw Error('Switching lost the active chat draft');await page.locator('#new-chat').click();if(await page.locator('#messages').textContent())throw Error('New chat not blank');await page.locator('#chat-sidebar').evaluate(el=>el.open=true);await page.locator('#chat-list button').filter({hasText:'Saved thread'}).click();await page.waitForFunction(()=>document.querySelector('#messages').textContent.includes('Earlier answer'));
if(!await page.locator('#older-messages').isVisible())throw Error('Missing older messages control');
await page.locator('#new-chat').click();
await page.locator('#message').fill('Draft stays on screen');
await page.locator('#chat-sidebar').evaluate(el=>el.open=true);
const saved=page.locator('#chat-list button').filter({hasText:'Saved thread'});
await saved.click();
if(!await page.locator('#older-messages').isVisible())throw Error('Cached chat lost its older messages control');
await page.locator('#new-chat').click();
await page.locator('#message').fill('Retain this draft');
await page.locator('#chat-sidebar').evaluate(el=>el.open=true);
// Re-login clears the cached copy, so requests reach the fake backend.
await page.locator('#logout').click();
await page.locator('#password').fill('test-password');
await page.locator('#login-button').click();
await page.locator('#workspace').waitFor({state:'visible'});
await page.locator('#message').fill('Retain this draft');
await page.locator('#chat-sidebar').evaluate(el=>el.open=true);
delayHistory=true;rejectHistory=true;
await saved.click();
if(await page.locator('#message').inputValue()!=='Retain this draft'||!await page.locator('#send').isDisabled())throw Error('Loading a chat cleared or unlocked the active draft');
await page.waitForFunction(()=>document.querySelector('#chat-status').textContent.includes('request failed'));
if(await page.locator('#message').inputValue()!=='Retain this draft'||await page.locator('#send').isDisabled())throw Error('Failed chat load lost draft or disabled send');
rejectHistory=false;
await saved.click();
await page.locator('#new-chat').click();
await page.waitForTimeout(500);
if(await page.locator('#messages').textContent())throw Error('Superseded chat load replaced the new chat');
if(!await page.evaluate(()=>window.testSpoken>=1))throw Error('Reply voice was not requested');await page.evaluate(()=>{window.__taloNativeInstalled=true;window.dispatchEvent(new Event('talo:native-ready'));});if(!await page.locator('#speech-service option[value=cloud]').isDisabled())throw Error('Android offered broken WebView capture');if(await page.locator('#provider option[value=openrouter]').isDisabled())throw Error('OpenRouter disappeared');if(errors.length)throw Error(errors.join('; '));await page.locator('#logout').click();await page.locator('#email').fill('dav');if(await page.locator('#workspace').isVisible())throw Error('Logged back in after logout');console.log('PASS explicit login, mobile page scroll, browser speech-service failure → cloud transcription → wake → chat, stop releases mic, logout stays out');await browser.close();})().catch(e=>{console.error(e);process.exit(1)});
