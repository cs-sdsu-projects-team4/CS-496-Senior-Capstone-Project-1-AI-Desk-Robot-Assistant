(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let user = null,
    busy = false,
    version = 0;
  const uniqueDraft=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,"0")).join("");
  const draftViews=new Map();let draftId="draft:"+uniqueDraft();
  let transientHistory = [], currentConversation = null, savedConversations = [], lastReply = "", messageOffset = 0;
  let recognition = null,
    activeRequest = null;
  let chatLoad = null;
  let pendingMessage = null;
  let voiceSubmission = false;
  let SpeechRecognition =
    window.TaloRecognition || window.SpeechRecognition || window.webkitSpeechRecognition;
  const translations = {
    providerHelp: "პასუხის სერვისი ირჩევს AI-ს, რომელიც ტექსტურ პასუხს წერს. მეტყველების ამოცნობა და გახმოვანება ცალკე მუშაობს; Gemini-ს შეუძლია ბრაუზერის აუდიოს ტექსტად გარდაქმნა ან გახმოვანება, თუ მოწყობილობაზე ხმები არ არის.",
    requestTimeout: "მოთხოვნის დრო ამოიწურა. სცადე ხელახლა.",
    olderChats: "მეტი საუბრის ჩატვირთვა",
    olderMessages: "ძველი შეტყობინებების ჩატვირთვა",
    testVoice: "ხმის შემოწმება",
    readReply: "პასუხის გახმოვანება",
    newChat: "ახალი საუბარი",
    savedChats: "შენახული საუბრები",
    noSavedChats: "შენახული საუბრები ჯერ არ არის.",
    done: "დასრულება",
    speechService: "მიკროფონის სერვისი",
    speechAuto: "ავტომატური · მოწყობილობა/ბრაუზერი, შემდეგ Gemini",
    speechCloud: "Gemini-ს ღრუბლოვანი მიკროფონი",
    cloudSpeechNotice: "თუ მოწყობილობის სერვისი ვერ მუშაობს ან ღრუბლოვან მიკროფონს აირჩევ, მოკლე აუდიოჩანაწერებს Gemini ამოიცნობს. ტალო აუდიოს არ ინახავს. თითოეული ფრაზის ამოცნობისას ღრუბლოვანი ხმოვანი შეყვანა მცირე ხნით შეჩერდება.",
    preferredName: "სახელი, რომელიც ტალომ უნდა დაიმახსოვროს",
    saveName: "სახელის შენახვა",
    nameHint:
      "სასურველი სახელი შენს ანგარიშში ინახება და AI-ს ეგზავნება მაშინაც, როცა ძველი შეტყობინებები ბოლო კონტექსტში აღარ ჩანს. აქ შეგიძლია მისი შესწორება.",
    savedName: "სასურველი სახელი შეინახა.",
    dictate: "შეტყობინების კარნახი",
    stopDictation: "მიკროფონის შეჩერება",
    dictationHint:
      "მეტყველებას ჯერ მოწყობილობის ან ბრაუზერის სერვისი ამოიცნობს. თუ ის მიუწვდომელია, მოკლე აუდიოჩანაწერებს Gemini ამუშავებს; ტალო აუდიოს არ ინახავს. გაგზავნამდე შეამოწმე ტექსტი.",
    dictationListening: "გისმენ… შეამოწმე ამოცნობილი ტექსტი გაგზავნამდე.",
    dictationUnsupported:
      "ამ ბრაუზერში ხმოვანი შეყვანა მიუწვდომელია. აკრიფე შეტყობინება.",
    dictationNetwork:
      "ბრაუზერის მეტყველების სერვისი მიუწვდომელია. აკრიფე შეტყობინება ან სხვა ბრაუზერი სცადე.",
    dictationDenied:
      "მიკროფონზე წვდომა დაბლოკილია. შეამოწმე ბრაუზერის ნებართვები ან აკრიფე შეტყობინება.",
    dictationEmpty: "მეტყველება ვერ ამოვიცანი. სცადე ხელახლა ან აკრიფე ტექსტი.",
    conversationHint:
      "ერთხელ თქვი „ტალო“, შემდეგ ჩვეულებრივ ესაუბრე. 30 წამიანი პაუზის შემდეგ ტალო თავის სახელს დაელოდება. შესაწყვეტად თქვი „გათიშე“. მოსმენა გრძელდება მხოლოდ მაშინ, როცა ეს გვერდი ჩანს.",
    title: "შენი მაგიდის ასისტენტი",
    system: "სისტემის თემა",
    light: "ნათელი",
    dark: "მუქი",
    welcome: "კეთილი იყოს შენი დაბრუნება",
    signin: "ტალოში შესვლა",
    loginHint: "გამოიყენე პროექტის ანგარიში. საუბრები შენს ანგარიშზე ინახება.",
    email: "ელფოსტა",
    password: "პაროლი",
    invite:
      "წვდომისთვის ან პაროლის აღსადგენად დაუკავშირდი პროექტის ადმინისტრატორს.",
    chat: "ესაუბრე ტალოს",
    logout: "გასვლა",
    settings: "პარამეტრები და კონფიდენციალურობა",
    provider: "AI სერვისი",
    automatic: "ავტომატური · ჯერ OpenRouter, შემდეგ Gemini",
    consent: "ტალოს მეხსიერება · საუბრების ჩემს ანგარიშზე შენახვა",
    memoryLocation:
      "ტალო საუბრებს საკუთარ მონაცემთა ბაზაში ინახავს, Gemini-სა და OpenRouter-ისგან დამოუკიდებლად. სერვისის შეცვლისას შენახული მეხსიერება რჩება. ბოლო კონტექსტი არჩეულ სერვისს ეგზავნება.",
    speak: "აკრეფილ შეტყობინებებზე პასუხების გახმოვანება",
    voice: "ხმა",
    volume: "ხმის სიმაღლე",
    stop: "გახმოვანების შეწყვეტა",
    privacy:
      "ინახება მხოლოდ წარმატებული საუბრები. ჩანს ბოლო 20 მიმოცვლა; უფრო ძველი ჩანაწერებიც შენახული რჩება. AI კონტექსტად ბოლო ხუთ მიმოცვლას იყენებს. სესიის ვადის გასვლისას ხელახლა შედი.",
    message: "შეტყობინება",
    send: "გაგზავნა",
    noRobot: "ფიზიკური რობოტი დაკავშირებული არ არის",
    simulator: "სიმულატორის გახსნა",
    simHint:
      "მხოლოდ სიმულაცია. ეს ღილაკები რეალურ მოწყობილობას ან მიკროფონს არ მართავს.",
    idle: "მოლოდინი",
    listening: "მოსმენა",
    thinking: "ფიქრი",
    speaking: "საუბარი",
    footer:
      "საკურსო პროექტის დემო · ონლაინ AI-ისთვის საჭიროა სერვისის ხელმისაწვდომი კვოტა.",
    connecting: "იტვირთება…",
    signedIn: "ანგარიშში შესული ხარ",
    loading: "საუბრების ჩატვირთვა…",
    thinkingStatus: "ტალო ფიქრობს…",
    noHistory: "გამარჯობა, მე ტალო ვარ. რით დაგეხმარო?",
    saveConsent:
      "საუბრის დაწყებამდე პარამეტრებში დაადასტურე შენახვა და ონლაინ დამუშავება.",
    error: "მოთხოვნა ვერ შესრულდა. სცადე ხელახლა.",
    replied: "პასუხის წყარო: ",
    session: "სესია დასრულდა. ხელახლა შედი.",
    simPrefix: "სიმულაცია: ",
    memory:
      "პასუხი ვერ შეინახა. მომავალ შეტყობინებებს შესაძლოა ის არ ახსოვდეთ.",
    unavailable: "გახმოვანება ამ ბრაუზერში მიუწვდომელია.",
    noProvider:
      "სერვერზე AI სერვისი გამართული არ არის. მიმართე პროექტის ადმინისტრატორს.",
  };
  const original = new WeakMap();
  const english = {
    requestTimeout: "The request timed out. Try again.",
    olderChats: "Load more chats",
    olderMessages: "Load earlier messages",
    noSavedChats: "No saved chats yet.",
    preferredName: "Name Talo should remember",
    saveName: "Save preferred name",
    savedName: "Preferred name saved.",
    dictate: "Speak message",
    stopDictation: "Stop microphone",
    dictationListening: "Listening… Review the recognized text before sending.",
    dictationUnsupported:
      "Speech input is unavailable in this browser. Type your message instead.",
    dictationNetwork:
      "The browser speech service is unavailable. Type your message or try another browser.",
    dictationDenied:
      "Microphone access is blocked. Check browser permissions or type your message.",
    dictationEmpty: "No speech recognized. Try again or type your message.",
    connecting: "Loading…",
    signedIn: "Signed in",
    loading: "Loading conversations…",
    thinkingStatus: "Talo is thinking…",
    noHistory: "Hi, I’m Talo. How can I help?",
    saveConsent:
      "Confirm storage and cloud processing in Settings before chatting.",
    error: "The request failed. Please try again.",
    replied: "Reply from: ",
    session: "Your session expired. Please sign in again.",
    simPrefix: "Simulated: ",
    memory:
      "This answer could not be saved. Future messages may not remember it.",
    unavailable: "Speech playback is unavailable in this browser.",
    noProvider:
      "No AI provider is configured on this server. Contact the project administrator.",
  };
  const t = (key) =>
    $("language").value === "ka"
      ? translations[key] || english[key] || key
      : english[key] || key;
  function translate() {
    document.documentElement.lang = $("language").value;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      if (!original.has(el)) original.set(el, el.textContent);
      el.textContent =
        $("language").value === "ka"
          ? translations[el.dataset.i18n] || original.get(el)
          : original.get(el);
    });
  }
  function applyTheme() {
    document.documentElement.dataset.theme =
      $("theme").value === "system"
        ? matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : $("theme").value;
  }
  try {
    $("theme").value = localStorage.getItem("talo-hosted-theme") || "system";
    $("language").value = localStorage.getItem("talo-hosted-language") || "en";
  } catch (_) {}
  $("theme").onchange = () => {
    applyTheme();
    try {
      localStorage.setItem("talo-hosted-theme", $("theme").value);
    } catch (_) {}
  };
  $("language").onchange = () => {
    translate();
    configureMicrophone();
    try {
      localStorage.setItem("talo-hosted-language", $("language").value);
    } catch (_) {}
  };
  matchMedia("(prefers-color-scheme: dark)").addEventListener(
    "change",
    applyTheme,
  );
  applyTheme();
  translate();
  function stopSpeech() {
    window.TaloPlayback?.stop();
  }
  function stopRecognition() {
    if (recognition) {
      const active = recognition;
      recognition = null;
      active.abort();
    }
    $("dictate").textContent = t("dictate");
  }
  function loggedOut() {
    cancelChatLoad();
    version++;
    stopRecognition();
    busy = false;
    user = null;
    window.taloCloudSpeech?.(false);
    window.TaloPlayback?.configure(false);
    draftViews.clear();draftId="draft:"+uniqueDraft();
    currentConversation = null; savedConversations = []; lastReply = "";
    $("read-reply").disabled=true;
    window.dispatchEvent(new Event("talo:logout"));
    stopSpeech();
    $("settings-dialog").close();
    $("account-settings").hidden = true;
    $("workspace").hidden = true;
    $("login").hidden = false;
    transientHistory = [];
    $("messages").replaceChildren();
    $("message").value = "";
    $("password").value = "";
    $("consent").checked = false;
    $("simulation").hidden = true;
    $("preferred-name").value = "";
    $("profile-status").textContent = "";
    $("dictation-status").textContent = "";
    $("send").disabled = false;
  }
  async function api(path, data, signal) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
    const timeout = setTimeout(abort, path === "/api/chat" ? 145000 : 75000);
    try {
      const response = await fetch(path, {
        method: data === undefined ? "GET" : "POST",
        credentials: "same-origin",
        signal: controller.signal,
        headers: data === undefined ? {} : { "Content-Type": "application/json" },
        body: data === undefined ? undefined : JSON.stringify(data),
      });
      if (response.status === 401 && path !== "/api/login" && !controller.signal.aborted) {
        const expired = Boolean(user);
        loggedOut();
        if (expired) $("login-status").textContent = t("session");
      }
      const result = await response.json().catch(() => null);
      if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");
      if (!response.ok || !result) throw new Error(result?.error || t("error"));
      return result;
    } catch (error) {
      if (controller.signal.aborted && !signal?.aborted) throw new Error(t("requestTimeout"));
      throw error;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", abort);
    }
  }
  function message(text, role) {
    const el = document.createElement("div");
    el.className = "message " + role;
    el.textContent = text;
    $("messages").append(el);
    $("messages").scrollTop = $("messages").scrollHeight;
    return el;
  }
  async function loadAccount() {
    const generation = version;
    const bootstrap = await api("/api/bootstrap");
    const { me, profile } = bootstrap;
    if (generation !== version) return;
    user = me;
    window.taloCloudSpeech?.(me.cloudSpeech === true);
    window.TaloPlayback.configure(me.cloudSpeech === true);
    currentConversation = null; savedConversations = bootstrap.conversations || []; lastReply = "";
    const localOption=$("provider").querySelector('[value="local"]');
    if(me.localDemo && !localOption){const option=document.createElement("option");option.value="local";option.textContent="Local AI · Ollama";$("provider").append(option);}
    else if(!me.localDemo)localOption?.remove();
    if (me.localDemo) {
      $("provider").value = "automatic";
      $("provider").querySelector('[value="automatic"]').textContent =
        $("language").value === "ka"
          ? "ავტომატური · OpenRouter, Gemini, ლოკალური"
          : "Automatic · OpenRouter, Gemini, local";
    }
    if (me.offline && !window.__taloNativeInstalled) $("speech-service").value = "cloud";
    renderChats(); voices();configureMicrophone();
    $("older-messages").hidden=true;
    $("chat-sidebar").open=matchMedia("(min-width:1100px)").matches;
    transientHistory = [];
    $("consent").checked = true;
    $("preferred-name").value = profile.display_name || "";
    $("login").hidden = true;
    $("workspace").hidden = false;
    $("account-settings").hidden = false;
    $("connection").textContent = t("signedIn");
    $("messages").replaceChildren();
    $("provider").querySelector("[value=openrouter]").disabled =
      !me.providers.openrouter;
    $("provider").querySelector("[value=gemini]").disabled =
      !me.providers.gemini;
    $("send").disabled = !Object.values(me.providers).some(Boolean);
    $("chat-status").textContent = $("send").disabled ? t("noProvider") : "";
  }
  $("login-form").onsubmit = async (event) => {
    event.preventDefault();
    $("login-button").disabled = true;
    $("login-status").textContent = t("connecting");
    try {
      await api("/api/login", {
        email: $("email").value.trim(),
        password: $("password").value,
      });
      $("password").value = "";
      await loadAccount();
      $("login-status").textContent = "";
    } catch (error) {
      $("password").value = "";
      $("login-status").textContent = error.message;
    } finally {
      $("login-button").disabled = false;
    }
  };
  $("logout").onclick = async () => {
    try {
      await api("/api/logout", {});
      loggedOut();
    } catch (error) {
      $("chat-status").textContent = error.message;
    }
  };
  $("chat-form").onsubmit = async (event) => {
    event.preventDefault();
    if (busy || chatLoad || !user) return;
    stopRecognition();
    const text = $("message").value.trim();
    if (!text) return;
    const fromConversation = voiceSubmission;
    const generation = version;
    busy = true;
    activeRequest = new AbortController();
    $("send").disabled = true;
    stopSpeech();
    pendingMessage = { element: message(text, "user"), text };
    $("message").value = "";
    $("chat-status").textContent = t("thinkingStatus");
    try {
      const answer = await api(
        "/api/chat",
        {
          message: text,
          conversationId: currentConversation,
          provider: $("provider").value,
          consent: true,
          saveHistory: $("consent").checked,
          messages: transientHistory.slice(-8),
        },
        activeRequest.signal,
      );
      if (generation !== version) return;
      pendingMessage = null;
      message(answer.reply, "assistant");
      lastReply = answer.reply;
      $("read-reply").disabled=false;
      if (answer.archived && answer.conversationId && !currentConversation) {
        draftViews.delete(draftId);
        currentConversation = answer.conversationId;
        savedConversations.unshift({id:currentConversation,title:text.slice(0,80)});
        renderChats();
      }
      transientHistory.push(
        { role: "user", text: text.slice(0, 3500) },
        { role: "model", text: answer.reply.slice(0, 3500) },
      );
      transientHistory = transientHistory.slice(-8);
      if (answer.displayName) $("preferred-name").value = answer.displayName;
      $("chat-status").textContent =
        t("replied") +
        answer.provider +
        (answer.memoryWarning ? " · " + t("memory") : "");
      window.dispatchEvent(
        new CustomEvent("talo:reply", { detail: { reply: answer.reply, fromConversation } }),
      );
      if ($("speak").checked && !fromConversation) void window.TaloPlayback.speak(answer.reply);
    } catch (error) {
      if (generation === version) {
        $("chat-status").textContent = error.message;
        restorePendingMessage();
      }
    } finally {
      if (generation === version) {
        busy = false;
        activeRequest = null;
        $("send").disabled = Boolean(chatLoad);
        window.dispatchEvent(new Event("talo:idle"));
      }
    }
  };
  $("save-name").onclick = async () => {
    const generation = version;
    $("save-name").disabled = true;
    try {
      const result = await api("/api/profile", {
        display_name: $("preferred-name").value,
      });
      if (generation === version) {
        $("preferred-name").value = result.display_name;
        $("profile-status").textContent = t("savedName");
      }
    } catch (error) {
      if (generation === version)
        $("profile-status").textContent = error.message;
    } finally {
      $("save-name").disabled = false;
    }
  };
  $("dictate").onclick = () => {
    window.dispatchEvent(new Event("talo:stop-conversation"));
    if (recognition) {
      if (recognition.transcribing) { stopRecognition(); $("dictation-status").textContent = ""; }
      else recognition.stop();
      return;
    }
    if (!SpeechRecognition || !user || busy || chatLoad) return;
    stopSpeech();
    const active = new SpeechRecognition();
    recognition = active;
    const generation = version,
      prefix = $("message").value.trim();
    let producedText = false;
    active.lang = $("language").value === "ka" ? "ka-GE" : "en-US";
    active.continuous = false;
    active.interimResults = true;
    active.onstart = () => {
      if (recognition === active) {
        $("dictate").textContent = t("stopDictation");
        $("dictation-status").textContent = t("dictationListening");
      }
    };
    active.onresult = (event) => {
      if (generation !== version || recognition !== active || !user) return;
      const words = Array.from(
        event.results,
        (result) => result[0].transcript,
      ).join(" ");
      producedText = Boolean(words.trim());
      $("dictation-status").textContent = $("language").value === "ka" ? "ტექსტი ამოცნობილია · შეამოწმე და დააჭირე გაგზავნას." : "Text recognized · review it, then press Send.";
      $("message").value = [prefix, words]
        .filter(Boolean)
        .join(" ")
        .slice(0, 4000);
    };
    active.onphasechange = (event) => { if (generation === version && recognition === active) { active.transcribing = event.phase === "transcribing"; $("dictate").textContent = active.transcribing ? ($("language").value === "ka" ? "ამოცნობის გაუქმება" : "Cancel transcription") : t("stopDictation"); $("dictation-status").textContent = event.phase === "transcribing" ? ($("language").value === "ka" ? "შენი ნათქვამი ტექსტად გარდაიქმნება…" : "Converting your speech to text…") : t("dictationListening"); } };
    active.onsourcechange = () => { $("dictation-status").textContent = $("language").value === "ka" ? "ღრუბლოვანი მიკროფონი · აუდიოს Gemini ამუშავებს" : "Cloud microphone · Gemini transcribes audio"; };
    active.onerror = (event) => {
      if (generation !== version || recognition !== active) return;
      $("dictation-status").textContent = t(
        event.error === "network"
          ? "dictationNetwork"
          : ["not-allowed"].includes(
                event.error,
              )
            ? "dictationDenied"
            : "dictationEmpty",
      );
    };
    active.onend = () => {
      if (recognition === active) {
        recognition = null;
        $("dictate").textContent = t("dictate");
        if (!producedText && [t("dictationListening"), "Converting your speech to text…", "შენი ნათქვამი ტექსტად გარდაიქმნება…"].includes($("dictation-status").textContent))
          $("dictation-status").textContent = t("dictationEmpty");
      }
    };
    try {
      active.start();
    } catch (_) {
      recognition = null;
      $("dictation-status").textContent = t("dictationUnsupported");
    }
  };
  if (!SpeechRecognition) {
    $("dictate").disabled = true;
    $("dictation-status").textContent = t("dictationUnsupported");
  }
  window.addEventListener("pagehide", () => {
    stopRecognition();
    stopSpeech();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      stopRecognition();
      stopSpeech();
    }
  });
  window.taloVoice = Object.freeze({
    ready: () => Boolean(!chatLoad && user && Object.values(user.providers).some(Boolean)),
    busy: () => busy,
    stopDictation: stopRecognition,
    send: (text) => {
      $("message").value = text;
      voiceSubmission = true;
      try { $("chat-form").requestSubmit(); } finally { voiceSubmission = false; }
    },
    cancel: () => {
      version++;
      activeRequest?.abort();
      activeRequest = null;
      restorePendingMessage();
      busy = false;
      stopSpeech();
      $("send").disabled =
        !user || !Object.values(user.providers).some(Boolean);
    },
  });
  function configureMicrophone() {
    if (user?.localDemo) {
      const option = $("speech-service").querySelector('[value="cloud"]');
      const notice = document.querySelector('[data-i18n="cloudSpeechNotice"]');
      const georgian = $("language").value === "ka";
      if (user.offline) {
        option.textContent = georgian ? "ლეპტოპის ოფლაინ ამოცნობა · ინგლისური" : "Offline laptop recognition · English";
        notice.textContent = georgian
          ? "ლეპტოპზე ინგლისურ მეტყველებას Vosk ამოიცნობს. ტელეფონი საკუთარ მეტყველების სერვისს იყენებს."
          : "The laptop transcribes English speech offline with Vosk. The phone uses its own speech service.";
      } else {
        option.textContent = georgian ? "ლეპტოპის მეტყველების ამოცნობა" : "Laptop speech recognition";
        notice.textContent = georgian
          ? "ლეპტოპი მეტყველებას Gemini-ით ან ინგლისური ოფლაინ Vosk-ით ამოიცნობს."
          : "The laptop uses Gemini if configured, with offline English Vosk as a fallback. The phone uses its own speech service.";
      }
    }
    const native=Boolean(window.__taloNativeInstalled);
    $("speech-service").querySelector('[value="cloud"]').disabled=native;
    if(native){
      $("speech-service").value="auto";
      $("speech-service").querySelector('[value="auto"]').textContent=$("language").value==="ka"?"ტელეფონის მეტყველების სერვისი":"Phone speech service";
    }
  }
  window.addEventListener("talo:native-ready", () => {
    configureMicrophone();
    SpeechRecognition =
      window.TaloRecognition || window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      $("dictate").disabled = false;
      $("dictation-status").textContent = "";
    }
    voices();
  });
  $("stop").onclick = stopSpeech;
  $("message").addEventListener("input", stopSpeech);
  $("speak").onchange = () => {
    if (!$("speak").checked && !window.taloConversationActive) stopSpeech();
  };
  $("volume").oninput = () => {stopSpeech();$("volume-shortcut").textContent=($("language").value==="ka"?"ხმა":"Volume")+" · "+Math.round(Number($("volume").value)*100)+"%";};
  $("volume-shortcut").onclick=()=>{$("settings-dialog").showModal();$("volume").focus();};
  function voices() {
    $("speak").disabled = false;
    const selected = $("voice").value;
    $("voice").replaceChildren();
    const fallback = document.createElement("option");
    fallback.value = "";
    fallback.textContent = "Browser default";
    $("voice").append(fallback);
    for (const v of (window.speechSynthesis?.getVoices() || [])) {
      const option = document.createElement("option");
      option.value = v.voiceURI;
      option.textContent = `${v.name} (${v.lang})`;
      $("voice").append(option);
    }
    if (user?.cloudSpeech) for (const name of ["Kore", "Puck", "Charon"]) {
      const option = document.createElement("option"); option.value = "cloud:" + name; option.textContent = name + " · Gemini voice"; $("voice").append(option);
    }
    if(user?.localVoice){const option=document.createElement("option");option.value="cloud:Ryan";option.textContent="Ryan · offline male voice";$("voice").append(option);}
    $("voice").value = selected || (user?.localVoice && !user?.cloudVoice ? "cloud:Ryan" : user?.cloudSpeech ? "cloud:Charon" : "");
  }
  voices();
  configureMicrophone();
  if ("speechSynthesis" in window)
    speechSynthesis.addEventListener("voiceschanged", voices);
  $("simulator").onclick = () => {
    $("simulation").hidden = !$("simulation").hidden;
  };
  document.querySelectorAll(".sim-controls [data-state]").forEach(
    (button) =>
      (button.onclick = () => {
        $("sim-state").textContent =
          t("simPrefix") +
          ($("language").value === "ka"
            ? translations[button.dataset.i18n]
            : button.dataset.state);
        $("face").classList.toggle(
          "awake",
          button.dataset.state === "Listening",
        );
      }),
  );
  function renderChats() {
    $("chat-list").replaceChildren();
    $("older-chats").hidden = savedConversations.length < 100;
    for (const chat of [...[...draftViews.values()].filter(d=>!d.cid).map(d=>({id:d.id,title:d.title})),...savedConversations]) {
      const button=document.createElement("button");button.type="button";button.className="secondary";button.textContent=chat.title;
      button.setAttribute("aria-current",String(chat.id===(currentConversation||draftId)));
      button.onclick=()=>openChat(chat.id);$("chat-list").append(button);
    }
    if(!savedConversations.length && ![...draftViews.values()].some(d=>!d.cid)){const empty=document.createElement("p");empty.className="hint";empty.textContent=t("noSavedChats");$("chat-list").append(empty);}
  }
  function snapshotView(){
    if(!$("messages").children.length&&!$("message").value)return;
    const id=currentConversation||draftId;
    draftViews.set(id,{id,cid:currentConversation,title:$("messages").firstChild?.textContent?.slice(0,60)||"Draft",rows:[...$("messages").children].map(el=>({text:el.textContent,role:el.classList.contains("user")?"user":"assistant"})),input:$("message").value,history:transientHistory.slice(),lastReply,offset:messageOffset,hasMore:!$("older-messages").hidden});
  }
  function restorePendingMessage() {
    if (!pendingMessage) return;
    pendingMessage.element.remove();
    if (!$("message").value) $("message").value = pendingMessage.text;
    pendingMessage = null;
  }
  function cancelChatLoad() {
    chatLoad?.abort();
    chatLoad = null;
  }
  function resetChatView() {
    window.dispatchEvent(new Event("talo:stop-conversation"));
    window.taloVoice.cancel();
    stopRecognition();
    snapshotView();
    draftId = "draft:" + uniqueDraft();
    currentConversation = null;
    transientHistory = [];
    lastReply = "";
    messageOffset = 0;
    $("older-messages").hidden = true;
    $("read-reply").disabled = true;
    $("messages").replaceChildren();
    $("message").value = "";
    $("chat-status").textContent = "";
  }
  async function openChat(id) {
    cancelChatLoad();
    if (id === (currentConversation || draftId)) {
      $("send").disabled = busy;
      $("chat-status").textContent = busy ? t("thinkingStatus") : "";
      return;
    }
    const cached = draftViews.get(id);
    let data;
    if (!cached) {
      const request = new AbortController();
      chatLoad = request;
      $("send").disabled = true;
      $("chat-status").textContent = t("loading");
      try {
        data = await api("/api/conversations/" + encodeURIComponent(id), undefined, request.signal);
      } catch (error) {
        if (!request.signal.aborted) $("chat-status").textContent = error.message;
        return;
      } finally {
        if (chatLoad === request) {
          chatLoad = null;
          $("send").disabled = busy || !user;
        }
      }
      if (request.signal.aborted) return;
    }
    resetChatView();
    if (cached) {
      currentConversation = cached.cid;
      draftId = id;
      transientHistory = cached.history.slice();
      lastReply = cached.lastReply;
      messageOffset = cached.offset;
      for (const row of cached.rows) message(row.text, row.role);
      $("message").value = cached.input;
      $("older-messages").hidden = !cached.hasMore;
    } else {
      currentConversation = id;
      for (const row of data.exchanges) {
        message(row.question, "user");
        message(row.answer, "assistant");
        lastReply = row.answer;
      }
      messageOffset = data.exchanges.length;
      $("older-messages").hidden = !data.hasMore;
    }
    $("read-reply").disabled = !lastReply;
    renderChats();
    $("chat-sidebar").open = matchMedia("(min-width:1100px)").matches;
  }
  $("new-chat").onclick = () => {
    cancelChatLoad();
    resetChatView();
    renderChats();
  };
  $("older-chats").onclick=async()=>{
    const generation=version;
    try{const data=await api("/api/conversations?offset="+savedConversations.length);if(generation!==version)return;savedConversations.push(...data.conversations);renderChats();$("older-chats").hidden=!data.hasMore;}
    catch(error){$("chat-status").textContent=error.message;}
  };
  $("older-messages").onclick=async()=>{
    const generation=version,id=currentConversation;
    try{const data=await api("/api/conversations/"+encodeURIComponent(id)+"?offset="+messageOffset);if(generation!==version||id!==currentConversation)return;
      const fragment=document.createDocumentFragment();for(const row of data.exchanges)for(const [text,role] of [[row.question,"user"],[row.answer,"assistant"]]){const el=document.createElement("div");el.className="message "+role;el.textContent=text;fragment.append(el);}
      $("messages").prepend(fragment);messageOffset+=data.exchanges.length;$("older-messages").hidden=!data.hasMore;
    }catch(error){$("chat-status").textContent=error.message;}
  };
  $("test-voice").onclick=()=>window.TaloPlayback.speak($("language").value==="ka"?"გამარჯობა, მე ტალო ვარ. ხმა ჩართულია.":"Hello, I am Talo. Voice playback is ready.");
  $("read-reply").onclick=()=>{if(lastReply)void window.TaloPlayback.speak(lastReply);};
  $("stop-reply").onclick=stopSpeech;
  window.addEventListener("talo:playback-start", stopRecognition);
  window.addEventListener("talo:playback-error",event=>{ $("voice-status").textContent=event.detail.message;$("chat-status").textContent=event.detail.message; });
  window.addEventListener("talo:playback-speaking",()=>{$("voice-status").textContent=$("language").value==="ka"?"ხმა ირთვება.":"Audio playback started.";});
  $("open-settings").onclick = () => $("settings-dialog").showModal();
  $("close-settings").onclick = () => $("settings-dialog").close();
  // Login is always explicit. Never promote an old cookie while the user types.
  loggedOut();
  fetch('/api/setup').then(r=>r.ok?r.json():null).then(info=>{if(info?.mode==='local'){document.querySelector('[data-i18n="loginHint"]').textContent=info.loginHint;}}).catch(()=>{});
})();
