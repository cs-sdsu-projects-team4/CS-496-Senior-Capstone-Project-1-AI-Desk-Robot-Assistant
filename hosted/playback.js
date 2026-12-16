/* One playback owner for native voices, browser voices and cloud audio. */
(() => {
  let epoch=0, controller=null, audio=null, utterance=null, objectUrl=null, cloud=false, playing=false;
  let quietUntil=0, cancelPending=null;
  const $=id=>document.getElementById(id);
  const event=(name,detail={})=>window.dispatchEvent(new CustomEvent('talo:playback-'+name,{detail}));
  function stop() {
    const wasPlaying=playing;epoch++;playing=false;const cancel=cancelPending;cancelPending=null;cancel?.();controller?.abort();controller=null;
    if(audio){audio.pause();audio.src='';audio=null;}
    if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}
    window.speechSynthesis?.cancel();utterance=null;
    if(wasPlaying)quietUntil=Date.now()+1000;event('end',{canceled:true});
  }
  function device(text,voice,volume,lang,generation) {
    return new Promise((resolve,reject)=>{
      const u=utterance=new SpeechSynthesisUtterance(text);
      u.lang=lang;u.volume=volume;
      u.voice=window.speechSynthesis.getVoices().find(v=>v.voiceURI===voice)||null;
      let startTimer,endTimer;
      const finish=error=>{clearTimeout(startTimer);clearTimeout(endTimer);u.onstart=null;u.onend=null;u.onerror=null;if(cancelPending===cancel)cancelPending=null;error?reject(error):resolve();};
      const cancel=()=>finish();cancelPending=cancel;
      startTimer=setTimeout(()=>finish(new Error('The device voice did not start.')),7000);
      endTimer=setTimeout(()=>finish(new Error('Device voice timed out. Try Read reply again.')),Math.min(180000,20000+text.length*100));
      u.onstart=()=>{clearTimeout(startTimer);if(generation===epoch)event('speaking');};
      u.onend=()=>finish();
      u.onerror=e=>finish(new Error(e.error||'Voice playback failed.'));
      window.speechSynthesis.resume?.();window.speechSynthesis.speak(u);
    });
  }
  async function remote(text,voice,volume,generation){
    controller=new AbortController();
    const currentController=controller;
    const deadline=setTimeout(()=>currentController.abort(),35000);
    let response,blob;
    try {
      response=await fetch('/api/speak',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,voice:voice.startsWith('cloud:')?voice.slice(6):'Charon'}),signal:controller.signal});
      if(!response.ok){const error=await response.json();throw new Error(error.error||'Cloud voice is unavailable.');}
      blob=await response.blob();
    } finally {clearTimeout(deadline);}
    if(generation!==epoch)return;
    objectUrl=URL.createObjectURL(blob);audio=new Audio(objectUrl);audio.volume=volume;
    const current=audio;
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>finish(new Error('Audio playback timed out.')),Math.min(180000,20000+text.length*100));
      const finish=error=>{clearTimeout(timer);current.onended=null;current.onerror=null;current.onplaying=null;if(cancelPending===cancel)cancelPending=null;error?reject(error):resolve();};
      const cancel=()=>finish();cancelPending=cancel;
      current.onended=()=>finish();current.onerror=()=>finish(new Error('Audio could not be played.'));
      current.onplaying=()=>{if(generation===epoch)event('speaking');};
      current.play().catch(()=>finish(new Error('Tap Read reply or Test voice to allow audio playback.')));
    });
    if(generation!==epoch)return;
    if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}audio=null;
  }
  async function speak(text){
    stop();const generation=epoch;
    if(!text?.trim())return;
    const voice=$('voice')?.value||'',volume=Number($('volume')?.value??0.8),lang=document.documentElement.lang==='ka'?'ka-GE':'en-US';
    playing=true;event('start');
    try {
      // Bound clips for quicker first audio and effective cancellation.
      const chunks=text.replace(/[*#`]/g,'').match(/[\s\S]{1,1000}(?:\s|$)|[\s\S]{1,1000}/g)||[];
      for(const chunk of chunks){
        if(generation!==epoch)return;
        const deviceAvailable=window.__taloNativeInstalled||window.speechSynthesis?.getVoices().length;
        if(!voice.startsWith('cloud:')&&deviceAvailable){
          try{await device(chunk,voice,volume,lang,generation);continue;}
          catch(error){if(generation!==epoch)return;if(!cloud)throw error;window.speechSynthesis?.cancel();}
        }
        if(!cloud)throw new Error('No device voices are installed and cloud voice is unavailable.');
        await remote(chunk,voice,volume,generation);
      }
    }catch(error){if(generation===epoch)event('error',{message:error.name==='AbortError'?'Voice service timed out. Try again or choose an offline voice.':error.message});}
    finally{if(generation===epoch){if(audio){audio.pause();audio.src='';audio=null;}if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}playing=false;quietUntil=Date.now()+1000;event('end',{canceled:false});}}
  }
  window.TaloPlayback={stop,speak,active:()=>playing,micAllowed:()=>!playing&&Date.now()>=quietUntil,configure:available=>{cloud=available;}};
})();
