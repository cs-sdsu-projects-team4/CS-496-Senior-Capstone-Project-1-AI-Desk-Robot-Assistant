import { useCallback, useEffect, useRef, type RefObject } from "react";
import { AppState } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import {
  ExpoSpeechRecognitionModule,
  ExpoWebSpeechRecognition,
} from "expo-speech-recognition";
import * as Speech from "expo-speech";

// Deliberately narrow bridge: speech input/output only; no files, shell or device control.
export const nativeVoiceScript = `(() => {
 if(window.__taloNativeInstalled) return true;
 window.__taloNativeInstalled=true;
 const repairLayout=()=>{if(document.getElementById('talo-touch-layout'))return;const style=document.createElement('style');style.id='talo-touch-layout';style.textContent='.settings,.settings>*{min-width:0}.settings input,.settings select{width:100%}#messages{height:auto!important;max-height:none!important;overflow:visible!important;min-height:180px}textarea{resize:none}';document.head?.appendChild(style);};
 if(document.head)repairLayout();else document.addEventListener('DOMContentLoaded',repairLayout,{once:true});
 const usePhoneMicrophone=()=>{const select=document.getElementById('speech-service');if(select){const cloud=select.querySelector('[value="cloud"]');if(cloud)cloud.disabled=true;select.value='auto';const device=select.querySelector('[value="auto"]');if(device)device.textContent=document.documentElement.lang==='ka'?'ტელეფონის მეტყველების სერვისი':'Phone speech service';}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',usePhoneMicrophone,{once:true});else usePhoneMicrophone();
 const captures=new Map(), utterances=new Map(), listeners=new Set(); let next=0;
 const post=data=>window.ReactNativeWebView.postMessage(JSON.stringify({channel:'talo-voice-v1',...data}));
 class Recognition {
  constructor(){this.lang='en-US';this.continuous=false;this.interimResults=true;this.id=null;}
  start(){if(this.id!==null)throw new Error('Recognition already started');this.id=++next;captures.set(this.id,this);post({kind:'start',id:this.id,lang:this.lang,continuous:this.continuous});}
  stop(){if(this.id!==null)post({kind:'stop',id:this.id});}
  abort(){if(this.id===null)return;const id=this.id;captures.delete(id);this.id=null;post({kind:'abort',id});this.onend?.({});}
 }
 class Utterance {constructor(text=''){this.text=text;this.lang='en-US';this.volume=1;this.voice=null;}}
 const synth={speaking:false,_voices:[],getVoices(){return this._voices;},speak(u){const id=++next;utterances.set(id,u);post({kind:'speak',id,text:u.text,lang:u.lang,voice:u.voice?.voiceURI,volume:u.volume});},cancel(){this.speaking=false;utterances.clear();post({kind:'cancel'});},addEventListener(type,fn){if(type==='voiceschanged')listeners.add(fn);},removeEventListener(type,fn){if(type==='voiceschanged')listeners.delete(fn);}};
 window.__taloNativeReceive=event=>{
  if(event.kind==='background'){synth.cancel();for(const c of [...captures.values()])c.abort();window.dispatchEvent(new Event('talo:native-background'));return;}
  if(event.kind==='voices'){synth._voices=event.voices;for(const fn of listeners)fn();return;}
  if(event.kind==='speech'){const u=utterances.get(event.id);if(!u)return;if(event.type==='start')synth.speaking=true;if(['end','error'].includes(event.type)){synth.speaking=false;utterances.delete(event.id);}u['on'+event.type]?.(event);return;}
  const target=captures.get(event.id);if(!target)return;
  if(event.type==='result'){event.results=event.results.map(result=>{const array=result.alternatives;array.isFinal=result.isFinal;return array;});event.resultIndex=0;}
  if(event.type==='end'){captures.delete(event.id);target.id=null;}
  target['on'+event.type]?.(event);
 };
 window.SpeechRecognition=Recognition;window.webkitSpeechRecognition=Recognition;
 window.SpeechSynthesisUtterance=Utterance;
 Object.defineProperty(window,'speechSynthesis',{configurable:true,value:synth});
 window.dispatchEvent(new Event('talo:native-ready'));post({kind:'voices'});return true;
})(); true;`;

export function useNativeVoice(
  origin: string | null,
  web: RefObject<WebView<object> | null>,
) {
  const active = useRef<ExpoWebSpeechRecognition | null>(null);
  const captureId = useRef<number | null>(null);
  const epoch = useRef(0);
  const speechEpoch = useRef(0);
  const requestingPermission = useRef(false);
  const foreground = useRef(AppState.currentState === "active");
  const emit = useCallback(
    (data: unknown) => {
      web.current?.injectJavaScript(
        `window.__taloNativeReceive?.(${JSON.stringify(data)});true;`,
      );
    },
    [web],
  );
  const resetCapture = useCallback(() => {
    epoch.current++;
    captureId.current = null;
    if (active.current) {
      const old = active.current;
      active.current = null;
      old.onstart = null;
      old.onresult = null;
      old.onerror = null;
      old.onend = null;
      old.abort();
    }
  }, []);
  const reset = useCallback(() => {
    resetCapture();
    speechEpoch.current++;
    void Speech.stop();
  }, [resetCapture]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      foreground.current = state === "active";
      if (!foreground.current && !requestingPermission.current) {
        emit({ kind: "background" });
        reset();
      }
    });
    return () => {
      subscription.remove();
      reset();
    };
  }, [emit, reset]);
  useEffect(() => {
    reset();
  }, [origin, reset]);
  const onMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      let message: Record<string, unknown>;
      try {
        if (
          !origin ||
          new URL(event.nativeEvent.url).origin !== origin ||
          event.nativeEvent.data.length > 12000
        )
          return;
        message = JSON.parse(event.nativeEvent.data);
        if (!message || message.channel !== "talo-voice-v1") return;
      } catch {
        return;
      }
      const id = message.id;
      if (message.kind === "cancel") {
        speechEpoch.current++;
        await Speech.stop();
        return;
      }
      if (message.kind === "voices") {
        const voices = await Speech.getAvailableVoicesAsync().catch(() => []);
        emit({
          kind: "voices",
          voices: voices.map((v) => ({
            name: v.name,
            lang: v.language,
            voiceURI: v.identifier,
            localService: true,
            default: false,
          })),
        });
        return;
      }
      if (message.kind === "abort" || message.kind === "stop") {
        if (captureId.current !== id) return;
        if (message.kind === "abort" || !active.current) {
          resetCapture();
          emit({ id, type: "end" });
        } else active.current?.stop();
        return;
      }
      if (
        typeof id !== "number" ||
        !Number.isSafeInteger(id) ||
        id < 1 ||
        !foreground.current
      )
        return;
      const lang = message.lang === "ka-GE" ? "ka-GE" : "en-US";
      if (message.kind === "start") {
        resetCapture();
        const generation = epoch.current;
        captureId.current = id;
        try {
          let permission = await ExpoSpeechRecognitionModule.getPermissionsAsync();
          if (!permission.granted) {
            requestingPermission.current = true;
            try { permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync(); }
            finally { requestingPermission.current = false; }
          }
          if (generation !== epoch.current) return;
          if (!foreground.current) {
            emit({ id, type: "error", error: "aborted" });
            emit({ id, type: "end" });
            captureId.current = null;
            return;
          }
          if (!permission.granted) {
            emit({ id, type: "error", error: "not-allowed" });
            emit({ id, type: "end" });
            captureId.current = null;
            return;
          }
          if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
            emit({ id, type: "error", error: "service-not-allowed" });
            emit({ id, type: "end" });
            captureId.current = null;
            return;
          }
          const recognition = new ExpoWebSpeechRecognition();
          active.current = recognition;
          recognition.lang = lang;
          recognition.continuous = message.continuous === true;
          recognition.interimResults = true;
          recognition.contextualStrings = ["Talo", "Tallo", "ტალო"];
          recognition.recordingOptions = { persist: false };
          recognition.onstart = () => {
            if (generation === epoch.current) emit({ id, type: "start" });
          };
          recognition.onspeechstart = () => {
            if (generation === epoch.current) emit({ id, type: "speechstart" });
          };
          recognition.onresult = (result) => {
            if (generation !== epoch.current) return;
            emit({
              id,
              type: "result",
              results: Array.from(
                result.results as SpeechRecognitionResultList,
                (r) => ({
                  isFinal: r.isFinal,
                  alternatives: Array.from(r, (a) => ({
                    transcript: a.transcript,
                    confidence: a.confidence,
                  })),
                }),
              ),
            });
          };
          recognition.onerror = (error) => {
            if (generation === epoch.current)
              emit({ id, type: "error", error: error.error });
          };
          recognition.onend = () => {
            if (generation !== epoch.current) return;
            active.current = null;
            captureId.current = null;
            recognition.onstart = null;
            recognition.onspeechstart = null;
            recognition.onresult = null;
            recognition.onerror = null;
            recognition.onend = null;
            emit({ id, type: "end" });
          };
          recognition.start();
        } catch {
          if (generation === epoch.current) {
            emit({ id, type: "error", error: "service-not-allowed" });
            emit({ id, type: "end" });
            reset();
          }
        }
      } else if (
        message.kind === "speak" &&
        typeof message.text === "string" &&
        message.text.length <= 40000
      ) {
        const generation = ++speechEpoch.current;
        await Speech.stop();
        if (generation !== speechEpoch.current || !foreground.current) return;
        Speech.speak(message.text.slice(0, Speech.maxSpeechInputLength), {
          language: lang,
          voice: typeof message.voice === "string" ? message.voice : undefined,
          volume:
            typeof message.volume === "number"
              ? Math.max(0, Math.min(1, message.volume))
              : 1,
          onStart: () => emit({ kind: "speech", id, type: "start" }),
          onDone: () => emit({ kind: "speech", id, type: "end" }),
          onStopped: () => emit({ kind: "speech", id, type: "end" }),
          onError: () => emit({ kind: "speech", id, type: "error" }),
        });
      }
    },
    [origin, emit, reset, resetCapture],
  );
  return { onMessage, reset };
}
