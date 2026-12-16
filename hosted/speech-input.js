/* Browser speech with an authenticated, non-persistent cloud audio fallback. */
(() => {
  let cloudAvailable = false;
  window.taloCloudSpeech = (available) => { cloudAvailable = available; };
  class CloudCapture {
    constructor(owner) { this.owner = owner; this.running = false; }
    async start() {
      this.running = true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
        if (!this.running || this.ending) {
          stream.getTracks().forEach(track => track.stop());
          this.abort();
          return;
        }
        this.stream = stream;
        const Context = window.AudioContext || window.webkitAudioContext;
        this.context = new Context();
        await this.context.resume();
        if (!this.running || this.ending) { this.abort(); return; }
        this.analyser = this.context.createAnalyser();
        this.context.createMediaStreamSource(stream).connect(this.analyser);
        this.analyser.fftSize = 512;
        this.owner.onsourcechange?.({source:'cloud'});
        this.owner.onstart?.({});
        this.record();
      } catch (error) { this.fail(error.name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture'); }
    }
    record() {
      if (!this.running) return;
      const mime = ['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
      if (!mime) { this.fail('service-not-allowed'); return; }
      this.owner.onphasechange?.({phase:"listening"});
      const recorder = this.recorder = new MediaRecorder(this.stream, {mimeType:mime});
      const chunks = []; let voiced = false, lastVoice = 0, started = Date.now(), noise = 0.001;
      const samples = new Float32Array(this.analyser.fftSize);
      recorder.ondataavailable = e => { if(e.data.size) chunks.push(e.data); };
      recorder.onstop = async () => {
        clearInterval(this.poll);
        if (!this.running) return;
        if (!voiced) { if(this.ending) this.abort(); else this.record(); return; }
        this.owner.onphasechange?.({phase:"transcribing"});
        const blob = new Blob(chunks, {type:mime});
        this.controller = new AbortController();
        const deadline = setTimeout(() => this.controller.abort(), 35000);
        try {
          const response = await fetch('/api/transcribe',{method:'POST',credentials:'same-origin',headers:{'Content-Type':mime},body:blob,signal:this.controller.signal});
          const data = await response.json();
          if (!this.running) return;
          if (!response.ok) { this.fail(response.status === 401 ? 'session-expired' : 'network',data.error); return; }
          if (data.text && (!window.TaloPlayback || window.TaloPlayback.micAllowed())) {
            const result = [{transcript:data.text,confidence:0}]; result.isFinal = true;
            this.owner.onresult?.({results:[result],resultIndex:0});
          }
          if (!this.running) return;
          if (this.owner.continuous && !this.ending) this.record(); else this.abort();
        } catch (error) { if (this.running) this.fail('network'); }
        finally { clearTimeout(deadline); }
      };
      recorder.onerror = () => this.fail('audio-capture');
      recorder.start();
      this.poll = setInterval(() => {
        this.analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum,v) => sum + v*v,0)/samples.length);
        const now = Date.now();
        const threshold = Math.max(0.0035, noise * 2.8);
        if (rms > threshold) { if(!voiced) this.owner.onspeechstart?.({}); voiced = true; lastVoice = now; }
        else if (!voiced) noise = 0.9 * noise + 0.1 * rms;
        if ((voiced && now-lastVoice > 850) || now-started > 10000) {
          clearInterval(this.poll);
          if (recorder.state === 'recording') recorder.stop();
        }
      },100);
    }
    fail(error,message) { if (!this.running) return; this.owner.onerror?.({error,message}); this.abort(); }
    stop() {
      if (!this.running) return;
      this.ending = true;
      if (this.recorder?.state === 'recording') this.recorder.stop();
      this.stream?.getTracks().forEach(t => t.stop());
    }
    abort() {
      if (!this.running) return;
      this.running = false;
      clearInterval(this.poll); this.controller?.abort();
      if (this.recorder?.state === 'recording') this.recorder.stop();
      this.stream?.getTracks().forEach(t => t.stop());
      void this.context?.close();
      this.owner.onend?.({});
    }
  }
  class Recognition {
    constructor() { this.lang='en-US'; this.continuous=false; this.interimResults=true; this.running=false; }
    start() {
      if (this.running) throw new Error('Recognition already started');
      this.running=true;
      const Native = document.getElementById('speech-service')?.value === 'cloud' ? null : (window.SpeechRecognition || window.webkitSpeechRecognition);
      const fallback = () => {
        if (!this.running) return;
        this.inner = new CloudCapture(this);
        void this.inner.start();
      };
      if (!Native) { if (cloudAvailable && navigator.mediaDevices && window.MediaRecorder) fallback(); else {this.onerror?.({error:'service-not-allowed'});this.running=false;this.onend?.({});} return; }
      const native = this.inner = new Native();
      native.lang=this.lang; native.continuous=this.continuous; native.interimResults=this.interimResults;
      for (const event of ['start','result','speechstart']) native['on'+event] = e => { if(this.running && this.inner===native) (event!=='result'||!window.TaloPlayback||window.TaloPlayback.micAllowed())&&this['on'+event]?.(e); };
      native.onend = e => {if(this.running && this.inner===native){this.running=false;this.onend?.(e);}};
      native.onerror = e => {
        if (!this.running || this.inner!==native) return;
        if (!window.__taloNativeInstalled && ['network','service-not-allowed'].includes(e.error) && cloudAvailable && navigator.mediaDevices && window.MediaRecorder) {
          native.onend=null; native.onerror=null; native.abort(); fallback();
        } else this.onerror?.(e);
      };
      native.start();
    }
    stop() { this.inner?.stop(); }
    abort() { this.running=false; this.inner?.abort(); }
  }
  window.TaloRecognition = Recognition;
})();
