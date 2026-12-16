(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let user = null,
    busy = false,
    version = 0;
  let transientHistory = [];
  let recognition = null,
    activeRequest = null;
  let SpeechRecognition =
    window.TaloRecognition || window.SpeechRecognition || window.webkitSpeechRecognition;
  const translations = {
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
    speak: "პასუხების გახმოვანება ბრაუზერის ხმებით",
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
    if ("speechSynthesis" in window) speechSynthesis.cancel();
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
    version++;
    stopRecognition();
    busy = false;
    user = null;
    window.taloCloudSpeech?.(false);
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
    const response = await fetch(path, {
      method: data === undefined ? "GET" : "POST",
      credentials: "same-origin",
      signal,
      headers: data === undefined ? {} : { "Content-Type": "application/json" },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const result = await response.json();
    if (response.status === 401 && path !== "/api/login") {
      const expired = Boolean(user);
      loggedOut();
      if (expired) $("login-status").textContent = t("session");
    }
    if (!response.ok) throw new Error(result.error || t("error"));
    return result;
  }
  function message(text, role) {
    const el = document.createElement("div");
    el.className = "message " + role;
    el.textContent = text;
    $("messages").append(el);
    $("messages").scrollTop = $("messages").scrollHeight;
  }
  async function loadAccount() {
    const generation = version;
    const bootstrap = await api("/api/bootstrap");
    const { me, history, profile } = bootstrap;
    if (generation !== version) return;
    user = me;
    window.taloCloudSpeech?.(me.cloudSpeech === true);
    transientHistory = [];
    $("consent").checked = true;
    $("preferred-name").value = profile.display_name || "";
    $("login").hidden = true;
    $("workspace").hidden = false;
    $("account-settings").hidden = false;
    $("connection").textContent = t("signedIn");
    $("messages").replaceChildren();
    for (const row of history.exchanges) {
      message(row.question, "user");
      message(row.answer, "assistant");
    }
    if (!history.exchanges.length) message(t("noHistory"), "assistant");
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
    if (busy || !user) return;
    stopRecognition();
    const text = $("message").value.trim();
    if (!text) return;
    const generation = version;
    busy = true;
    activeRequest = new AbortController();
    $("send").disabled = true;
    stopSpeech();
    message(text, "user");
    $("message").value = "";
    $("chat-status").textContent = t("thinkingStatus");
    try {
      const answer = await api(
        "/api/chat",
        {
          message: text,
          provider: $("provider").value,
          consent: true,
          saveHistory: $("consent").checked,
          messages: transientHistory.slice(-8),
        },
        activeRequest.signal,
      );
      if (generation !== version) return;
      message(answer.reply, "assistant");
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
        new CustomEvent("talo:reply", { detail: { reply: answer.reply } }),
      );
      if (
        $("speak").checked &&
        "speechSynthesis" in window &&
        !window.taloConversationActive
      ) {
        const speech = new SpeechSynthesisUtterance(answer.reply);
        speech.volume = Number($("volume").value);
        speech.voice =
          speechSynthesis
            .getVoices()
            .find((v) => v.voiceURI === $("voice").value) || null;
        speech.lang = $("language").value === "ka" ? "ka-GE" : "en-US";
        speech.onerror = () => {
          $("chat-status").textContent = t("unavailable");
        };
        speechSynthesis.speak(speech);
      }
    } catch (error) {
      if (generation === version) {
        $("chat-status").textContent = error.message;
        $("message").value = text;
      }
    } finally {
      if (generation === version) {
        busy = false;
        activeRequest = null;
        $("send").disabled = false;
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
    if (!SpeechRecognition || !user || busy) return;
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
          : ["not-allowed", "service-not-allowed", "audio-capture"].includes(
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
    ready: () => Boolean(user && Object.values(user.providers).some(Boolean)),
    busy: () => busy,
    stopDictation: stopRecognition,
    send: (text) => {
      $("message").value = text;
      $("chat-form").requestSubmit();
    },
    cancel: () => {
      version++;
      activeRequest?.abort();
      activeRequest = null;
      busy = false;
      stopSpeech();
      $("send").disabled =
        !user || !Object.values(user.providers).some(Boolean);
    },
  });
  window.addEventListener("talo:native-ready", () => {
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
    if (!$("speak").checked) stopSpeech();
  };
  $("volume").oninput = stopSpeech;
  function voices() {
    if (!("speechSynthesis" in window)) {
      $("speak").disabled = true;
      return;
    }
    const selected = $("voice").value;
    $("voice").replaceChildren();
    const fallback = document.createElement("option");
    fallback.value = "";
    fallback.textContent = "Browser default";
    $("voice").append(fallback);
    for (const v of speechSynthesis.getVoices()) {
      const option = document.createElement("option");
      option.value = v.voiceURI;
      option.textContent = `${v.name} (${v.lang})`;
      $("voice").append(option);
    }
    $("voice").value = selected;
  }
  voices();
  if ("speechSynthesis" in window)
    speechSynthesis.addEventListener("voiceschanged", voices);
  $("simulator").onclick = () => {
    $("simulation").hidden = !$("simulation").hidden;
  };
  document.querySelectorAll("[data-state]").forEach(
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
  $("open-settings").onclick = () => $("settings-dialog").showModal();
  $("close-settings").onclick = () => $("settings-dialog").close();
  // Login is always explicit. Never promote an old cookie while the user types.
  loggedOut();
})();
