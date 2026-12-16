(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const state = new window.TaloVoiceState();
  let recognition = null,
    generation = 0,
    restart = null,
    timer = null,
    beganActive = false,
    speechBegan = 0,
    queued = "",
    replyText = "",
    speaking = false,
    speechId = 0;
  const labels = {
    en: {
      start: "Start conversation",
      stop: "Stop conversation",
      starting: "Starting microphone…",
      transcribing: "Converting your speech to text…",
      waiting: "Waiting for “Talo” · microphone on",
      active: "Listening · say your next message",
      thinking: "Thinking · you can say “hang up” to stop",
      speaking: "Speaking · microphone paused to prevent echo",
      preparing: "Preparing spoken reply…",
      barge: "Speaking · talk to interrupt (experimental)",
      capture: "Microphone could not start or is busy. Close other recording apps and retry.",
      session: "Your sign-in expired. Sign in again; microphone permission is separate.",
      heard: "Heard: ",
      queued: "Your latest message is queued.",
      unsupported:
        "Speech recognition is unavailable in this browser. Try the updated Android app or type.",
      permission:
        "Microphone access was blocked. Allow it in app/browser settings.",
      network:
        "The speech service could not connect. Conversation mode stopped; try again or type.",
      error:
        "Device speech recognition is unavailable. Microphone permission may already be granted; check the phone speech service or try browser cloud transcription.",
      setup: "Sign in and configure an AI provider in Settings first.",
      yes: "Yes?",
      none: "Conversation is off.",
      stopped: "Conversation stopped · microphone off",
    },
    ka: {
      start: "საუბრის დაწყება",
      stop: "საუბრის შეწყვეტა",
      starting: "მიკროფონი ირთვება…",
      transcribing: "შენი ნათქვამი ტექსტად გარდაიქმნება…",
      waiting: "ველოდები „ტალოს“ · მიკროფონი ჩართულია",
      active: "გისმენ · თქვი შემდეგი შეტყობინება",
      thinking: "ვფიქრობ · შესაწყვეტად თქვი „გათიშე“",
      speaking: "ვლაპარაკობ · ექოს ასაცილებლად მიკროფონი შეჩერებულია",
      preparing: "ხმოვანი პასუხი მზადდება…",
      barge: "ვლაპარაკობ · შესაწყვეტად დაიწყე საუბარი (საცდელი ფუნქცია)",
      capture: "მიკროფონი ვერ ჩაირთო ან დაკავებულია. დახურე სხვა ჩამწერი აპები და სცადე ხელახლა.",
      session: "სესია დასრულდა. ხელახლა შედი; მიკროფონის ნებართვა ცალკე პარამეტრია.",
      heard: "გავიგე: ",
      queued: "შენი ბოლო შეტყობინება რიგშია.",
      unsupported:
        "ამ ბრაუზერში მეტყველების ამოცნობა მიუწვდომელია. სცადე განახლებული Android აპი ან აკრიფე ტექსტი.",
      permission:
        "მიკროფონზე წვდომა დაბლოკილია. ჩართე აპის ან ბრაუზერის პარამეტრებში.",
      network:
        "მეტყველების სერვისთან დაკავშირება ვერ მოხერხდა. საუბარი შეწყდა; სცადე ხელახლა ან აკრიფე ტექსტი.",
      error:
        "მეტყველების ამოცნობა შეწყდა. შეამოწმე მეტყველების სერვისი და სცადე თავიდან.",
      setup: "ჯერ შედი ანგარიშში და პარამეტრებში აირჩიე AI პროვაიდერი.",
      yes: "გისმენ.",
      none: "საუბრის რეჟიმი გამორთულია.",
      stopped: "საუბარი შეწყდა · მიკროფონი გამორთულია",
    },
  };
  const t = (key) =>
    labels[document.documentElement.lang === "ka" ? "ka" : "en"][key];
  const norm = (s) =>
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N} ]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
  function status(key) {
    $("conversation-status").textContent = t(key);
    $("conversation-panel").dataset.state = !state.enabled
      ? "off"
      : speaking
        ? "speaking"
        : state.active()
          ? "active"
          : "waiting";
  }
  function stopAudio() {
    speechId++;
    speaking = false;
    window.TaloPlayback.stop();
  }
  function finishTurn() {
    stopAudio();
    queued = "";
    window.taloVoice?.cancel();
  }
  function stop(key = "stopped") {
    generation++;
    state.stop();
    clearTimeout(restart);
    clearInterval(timer);
    queued = "";
    if (recognition) {
      const old = recognition;
      recognition = null;
      old.abort();
    }
    finishTurn();
    window.taloConversationActive = false;
    $("conversation-toggle").textContent = t("start");
    status(key);
  }
  function speak(text) {
    stopAudio();
    if (!$("speak").checked) {
      state.extend();
      status("active");
      return;
    }
    replyText = text;
    void window.TaloPlayback.speak(text);
  }

  function dispatch(text) {
    if (window.taloVoice.busy()) {
      queued = text;
      status("queued");
      return;
    }
    window.taloVoice.send(text);
    status("thinking");
  }
  function handle(text) {
    $("last-heard").textContent = t("heard") + text;
    const decision = state.receive(text, Date.now(), beganActive);
    beganActive = false;
    speechBegan = 0;
    if (decision.type === "hangup") {
      stop();
      return;
    }
    if (decision.type === "finish") {
      finishTurn();
      state.finish();
      status("waiting");
      return;
    }
    if (decision.type === "interrupt") {
      finishTurn();
      state.extend();
      status("active");
      return;
    }
    if (decision.type === "wake") {
      speak(t("yes"));
      return;
    }
    if (decision.type === "message") {
      stopAudio();
      dispatch(decision.text);
    }
  }
  function capture() {
    if (!state.enabled || recognition || (window.TaloPlayback.active() && !$("voice-interrupt").checked)) return;
    const Recognition =
      window.TaloRecognition || window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      stop("unsupported");
      return;
    }
    const epoch = generation,
      current = new Recognition();
    recognition = current;
    current.lang = document.documentElement.lang === "ka" ? "ka-GE" : "en-US";
    current.continuous = true;
    current.interimResults = true;
    let finalText = "",
      finalAt = 0;
    current.onsourcechange = () => { $("last-heard").textContent = document.documentElement.lang === "ka" ? "ღრუბლოვანი მიკროფონი · აუდიოს Gemini ამუშავებს" : "Cloud microphone · Gemini transcribes audio; pause after speaking"; };
    current.onspeechstart = () => { if (epoch === generation && state.enabled && !speechBegan) { beganActive = state.active(); speechBegan = Date.now(); } };
    current.onphasechange = (event) => { if (epoch === generation && state.enabled) status(event.phase === "transcribing" ? "transcribing" : state.active() ? "active" : "waiting"); };
    current.onstart = () => {
      if (epoch === generation)
        status(speaking ? "speaking" : state.active() ? "active" : "waiting");
    };
    current.onresult = (event) => {
      if (epoch !== generation || !state.enabled || recognition !== current)
        return;
      for (let i = event.resultIndex || 0; i < event.results.length; i++) {
        const result = event.results[i],
          text = result[0]?.transcript?.trim();
        if (!text) continue;
        $("last-heard").textContent = t("heard") + text;
        const normalized = norm(text);
        if (speaking && normalized && norm(replyText).includes(normalized))
          continue;
        if (!speechBegan) {
          beganActive = state.active();
          speechBegan = Date.now();
        }
        if (
          speaking &&
          (state.active() || /^(?:talo|tallo|taylor|ტალო)/i.test(text))
        ) {
          stopAudio();
          state.extend();
          status("active");
        }
        if (result.isFinal) {
          if (text === finalText && Date.now() - finalAt < 800) continue;
          finalText = text;
          finalAt = Date.now();
          handle(text);
        }
      }
    };
    current.onerror = (event) => {
      if (epoch !== generation) return;
      if (["no-speech", "aborted"].includes(event.error)) return;
      stop(event.error === "not-allowed" ? "permission" : event.error === "audio-capture" ? "capture" : event.error === "session-expired" ? "session" : event.error === "network" ? "network" : "error");
    };
    current.onend = () => {
      if (recognition === current) recognition = null;
      if (epoch === generation && state.enabled)
        restart = setTimeout(capture, 300);
    };
    try {
      current.start();
    } catch (_) {
      recognition = null;
      stop("error");
    }
  }
  $("conversation-toggle").onclick = () => {
    if (state.enabled) {
      stop();
      return;
    }
    if (!window.taloVoice?.ready()) {
      status("setup");
      $("settings-dialog").showModal();
      $("consent").focus();
      return;
    }
    window.taloVoice.stopDictation();
    $("voice-interrupt").checked=false;
    state.start();
    state.extend();
    generation++;
    window.taloConversationActive = true;
    $("speak").checked = true;
    $("conversation-toggle").textContent = t("stop");
    status("starting");
    capture();
    timer = setInterval(() => {
      if (!state.enabled) return;
      if (
        state.until &&
        !state.active() &&
        !speaking &&
        !window.taloVoice.busy() &&
        (!speechBegan || Date.now() - speechBegan > 45000)
      ) {
        state.finish();
        beganActive = false;
        speechBegan = 0;
        status("waiting");
      }
    }, 250);
  };
  window.addEventListener("talo:playback-start", () => {
    if(!state.enabled)return;
    speaking=true;clearTimeout(restart);
    if(recognition && !$("voice-interrupt").checked){const old=recognition;recognition=null;old.abort();}
    status("preparing");
  });
  window.addEventListener("talo:playback-speaking", () => {if(state.enabled)status($("voice-interrupt").checked ? "barge" : "speaking");});
  window.addEventListener("talo:playback-end", () => {
    if(!state.enabled||!speaking)return;
    speaking=false;state.extend();status("active");
    clearTimeout(restart);restart=setTimeout(capture,1100);
  });
  window.addEventListener("talo:reply", (event) => {
    if (state.enabled) {
      state.extend();
      if (!queued) speak(event.detail.reply);
    }
  });
  window.addEventListener("talo:idle", () => {
    if (state.enabled && queued) {
      const text = queued;
      queued = "";
      dispatch(text);
    }
  });
  $("speech-service").addEventListener("change", () => stop());
  window.addEventListener("talo:stop-conversation", () => { if (state.enabled) stop(); });
  window.addEventListener("talo:logout", () => stop());
  window.addEventListener("talo:native-background", () => stop());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.enabled) stop();
  });
  window.addEventListener("pagehide", () => stop());
  $("stop").addEventListener("click", () => {
    stopAudio();
    if (state.enabled) {
      state.extend();
      status("active");
    }
  });
  $("language").addEventListener("change", () => {
    if (state.enabled) stop();
    else {
      $("conversation-toggle").textContent = t("start");
      status("none");
    }
  });
  status("none");
})();
