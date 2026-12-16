(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const key = 'robot-assistant-reminders-v1';
  let apiKey = '', openRouterKey = '', conversation = [], aiBusy = false, conversationVersion = 0, pendingReminder = null, activeAIAbort = null;
  const memoryKey = 'robot-assistant-ai-memory-v1', profileKey = 'robot-assistant-profile-v1', memoryEnabledKey = 'robot-assistant-memory-enabled-v1';
  // One-time fresh-release reset of this browser's old Talo conversation context.
  try {
    if (localStorage.getItem('talo-clean-release-20261216') !== 'done') {
      localStorage.removeItem(memoryKey); localStorage.removeItem(profileKey);
      localStorage.setItem(memoryEnabledKey, 'true');
      localStorage.setItem('talo-clean-release-20261216', 'done');
    }
  } catch (_) {}
  let assistantProfile = '';
  try {
    $('memory-enabled').checked = localStorage.getItem(memoryEnabledKey) !== 'false';
    assistantProfile = localStorage.getItem(profileKey) || '';
    $('assistant-profile').value = assistantProfile;
    const stored = JSON.parse(localStorage.getItem(memoryKey) || '[]');
    if ($('memory-enabled').checked && Array.isArray(stored)) conversation = stored.filter(x => x && ['user','model'].includes(x.role) && typeof x.text === 'string' && x.text.length <= 4000).slice(-12);
  } catch (_) { $('memory-status').textContent = 'Saved memory could not be loaded.'; }
  function updateMemorySummary() { $('memory-summary').textContent = `${$('memory-enabled').checked ? 'AI conversations are saved locally; relevant past exchanges may be shared with your selected provider.' : 'Conversation saving and archive retrieval are off.'} Manage memory in Settings.`; }
  updateMemorySummary();
  function saveMemory() {
    if (!$('memory-enabled').checked) return;
    try { localStorage.setItem(memoryKey, JSON.stringify(conversation.slice(-12))); } catch (_) { $('memory-status').textContent = 'Could not save memory in this browser.'; }
  }
  const assistantName = 'Talo';
  let wakeEnabled = false, asleep = false, recognition = null, recognitionActive = false, isSpeaking = false, speechVersion = 0, wakeAwaiting = 0, followUpAfterSpeech = false, resumeTimer = null;
  const localToken = new URLSearchParams(location.hash.slice(1)).get('token');
  function configured() { const mode = $('primary-provider').value; return Boolean(mode && (mode === 'local' || mode === 'hybrid' || apiKey || openRouterKey || $('use-project-keys').checked)); }
  function updateSetup() {
    const ready = configured();
    $('finish-setup').disabled = !ready;
    $('setup-warning').hidden = ready;
    $('input').disabled = !ready;
    $('chat-form').querySelector('button[type="submit"]').disabled = !ready || aiBusy;
    $('setup-instructions').hidden = ready;
    const modeLabel = {'hybrid':'Automatic: OpenRouter, Gemini, then local', 'gemini':'Gemini first', 'openrouter':'OpenRouter first', 'local':'Local only'}[$('primary-provider').value] || 'Not selected';
    $('selected-mode').textContent = `Selected mode: ${modeLabel}. The reply status shows which provider actually answered.`;
    $('setup-status').textContent = ready ? 'Selection saved for this session. Connection is tested when you send a message.' : 'Choose a mode and enable the project keys or a custom key to continue.';
  }
  function showSettings(show) { $('settings-view').hidden = !show; $('chat-view').hidden = show; if (show) $('settings-title').focus(); }
  $('open-settings').addEventListener('click', () => showSettings(true));
  $('setup-link').addEventListener('click', () => showSettings(true));
  $('back-to-chat').addEventListener('click', () => { updateSetup(); showSettings(false); });
  $('finish-setup').addEventListener('click', () => { updateSetup(); if (configured()) { showSettings(false); if ($('name-required').checked && !conversationMode) $('conversation-toggle').click(); } });
  $('use-project-keys').addEventListener('change', updateSetup);
  $('primary-provider').addEventListener('change', updateSetup);
  try { const savedTheme = localStorage.getItem('talo-theme-v1'); $('theme-select').value = ['dark','light','system'].includes(savedTheme) ? savedTheme : 'system'; $('web-search').checked = localStorage.getItem('talo-web-search-v1') !== 'false'; $('name-required').checked = localStorage.getItem('talo-name-required-v1') !== 'false'; } catch (_) {}
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  function setTheme() { const chosen = $('theme-select').value; document.documentElement.dataset.theme = chosen === 'system' ? (systemTheme.matches ? 'dark' : 'light') : chosen; try { localStorage.setItem('talo-theme-v1', chosen); } catch (_) {} }
  $('theme-select').addEventListener('change', setTheme); setTheme();
  systemTheme.addEventListener?.('change', () => { if ($('theme-select').value === 'system') setTheme(); });
  $('name-required').addEventListener('change', () => { try { localStorage.setItem('talo-name-required-v1', String($('name-required').checked)); } catch (_) {} });
  $('web-search').addEventListener('change', () => { try { localStorage.setItem('talo-web-search-v1', String($('web-search').checked)); } catch (_) {} });
  updateSetup(); showSettings(true);
  let reminders = [];
  try { const saved = JSON.parse(localStorage.getItem(key) || '[]'); if (Array.isArray(saved)) reminders = saved.filter(r => r && typeof r.id === 'string' && typeof r.text === 'string' && Number.isFinite(r.due)); } catch (_) { $('status').textContent = 'Could not load saved reminders'; }
  function save() { try { localStorage.setItem(key, JSON.stringify(reminders)); return true; } catch (_) { $('status').textContent = 'Could not save reminders'; return false; } }
  function allowFollowUp() {
    if (wakeEnabled && followUpAfterSpeech) { wakeAwaiting = Date.now() + 20000; followUpAfterSpeech = false; $('wake-status').textContent = `Listening for your reply. After a pause, say “${assistantName}” again.`; }
  }
  let spokenAudio = null, spokenUrl = null, speechStartedAt = 0;
  function stopAudio() { if (spokenAudio) { spokenAudio.pause(); spokenAudio = null; } if (spokenUrl) { URL.revokeObjectURL(spokenUrl); spokenUrl = null; } if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }
  function speak(text) {
    if (!$('voice').checked) { extendFollowUp(); allowFollowUp(); resumeListening(); scheduleConversation(); return; }
    if (wakeEnabled && recognitionActive && recognition) recognition.stop();
    const version = ++speechVersion; stopAudio(); isSpeaking = true;
    const spokenText = text.replace(/\\([*_])/g, '$1').replace(/[*_`#]/g, '').slice(0, 2000);
    const finish = () => { if (version === speechVersion) { stopAudio(); isSpeaking = false; extendFollowUp(); allowFollowUp(); resumeListening(); scheduleConversation(); } };
    if ($('voice-select').value.startsWith('__local')) {
      const selectedVoice = {'__local__':'lessac', '__local_amy__':'amy', '__local_alan__':'alan'}[$('voice-select').value] || 'lessac';
      fetch('/api/speak', {method:'POST', headers:{'Content-Type':'application/json','X-Assistant-Token':localToken}, body:JSON.stringify({text:spokenText, voice:selectedVoice})})
        .then(async response => { if (!response.ok) { const data = await response.json(); throw new Error(data.error || 'Voice generation failed.'); } return response.blob(); })
        .then(blob => { if (version !== speechVersion) return; spokenUrl = URL.createObjectURL(blob); spokenAudio = new Audio(spokenUrl); spokenAudio.volume = Number($('voice-volume').value) / 100; spokenAudio.onplaying = () => { speechStartedAt = Date.now(); scheduleConversation(); }; spokenAudio.onended = finish; spokenAudio.onerror = () => { message('Audio playback failed. Check your browser audio output.'); finish(); }; return spokenAudio.play(); })
        .catch(error => { if (version === speechVersion) { message(error.name === 'NotAllowedError' ? 'Your browser blocked audio playback. Click Test voice to allow it.' : error.message || 'Could not play the voice.'); finish(); } });
      return;
    }
    if (!('speechSynthesis' in window)) { message('Browser voices are unavailable. Choose Talo local voice.'); finish(); return; }
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.volume = Number($('voice-volume').value) / 100;
    utterance.onstart = () => { speechStartedAt = Date.now(); scheduleConversation(); };
    const selected = window.speechSynthesis.getVoices?.().find(v => v.voiceURI === $('voice-select').value); if (selected) utterance.voice = selected;
    utterance.onend = finish; utterance.onerror = () => { if (version === speechVersion) message('This browser voice could not play. Try Talo local voice.'); finish(); };
    window.speechSynthesis.speak(utterance);
  }
  function message(text, who = 'assistant', aloud = false) { const el = document.createElement('div'); el.className = `message ${who}`; el.textContent = text; $('messages').append(el); $('messages').scrollTop = $('messages').scrollHeight; if (aloud) speak(text); }
  function render() {
    $('reminders').replaceChildren(); $('empty').hidden = reminders.length > 0;
    [...reminders].sort ( (a,b) => a.due - b.due ).forEach(r => {
      const li = document.createElement('li'), info = document.createElement('div'), label = document.createElement('strong'), when = document.createElement('small'), remove = document.createElement('button');
      label.textContent = r.text; when.textContent = new Date(r.due).toLocaleString(); info.append(label, when); remove.textContent = 'Delete'; remove.className = 'secondary'; remove.setAttribute('aria-label', `Delete reminder: ${r.text}`);
      remove.addEventListener('click', () => { reminders = reminders.filter(item => item.id !== r.id); save(); render(); }); li.append(info, remove); $('reminders').append(li);
    });
  }
  function addReminder(text, ms) { const r = {id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, text, due: Date.now() + ms}; reminders.push(r); const saved = save(); render(); return saved; }
  function checkDue() {
    const due = reminders.filter(r => r.due <= Date.now()); if (!due.length) return;
    reminders = reminders.filter(r => r.due > Date.now()); save(); render();
    const text = due.map(r => `Reminder: ${r.text}`).join('. '); message(text, 'assistant', true);
  }
  function parseReminder(text) {
    const numbers = {a:1, an:1, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, eleven:11, twelve:12, fifteen:15, twenty:20, thirty:30, forty:40, fifty:50, sixty:60};
    const duration = '(\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty)\\s+(seconds?|minutes?|hours?)';
    const clean = text.trim().replace(/[?.!,]+$/, '').replace(/^(?:hey[,.]?\s+)?(?:(?:please|can you|could you|would you)\s+)*/i, '');
    const prefix = '(?:remind me(?: to| about)?|set (?:me )?a reminder(?: to| about)?)';
    let m = clean.match(new RegExp('^' + prefix + '\\s+(.+?)\\s+in\\s+' + duration + '(?:\\s+please)?$', 'i'));
    let content, count, unit;
    if (m) [, content, count, unit] = m;
    else {
      m = clean.match(new RegExp('^' + prefix + '\\s+in\\s+' + duration + '\\s+(?:to|about)\\s+(.+?)(?:\\s+please)?$', 'i'));
      if (!m) return null;
      [, count, unit, content] = m;
    }
    count = numbers[count.toLowerCase()] ?? Number(count);
    const ms = count * (/^hour/i.test(unit) ? 3600000 : /^minute/i.test(unit) ? 60000 : 1000);
    return {content:content.trim(), count, unit, ms};
  }
  function parseClockReminder(text) {
    const clean = text.trim().replace(/[?.!,]+$/, '').replace(/^(?:hey[,.]?\s+)?(?:(?:please|can you|could you|would you)\s+)*/i, '');
    const match = clean.match(/^(?:remind me(?: to| about)?|set (?:me )?a reminder(?: to| about)?)\s+(.+?)\s+(today|tomorrow)\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?(?:\s+please)?$/i);
    if (!match) return null;
    let [, content, day, hour, minute, period] = match;
    hour = Number(hour); minute = Number(minute || 0);
    if (minute > 59 || hour > 23 || (period && (hour < 1 || hour > 12))) return {error:'That time does not look valid. Please try again, for example tomorrow at 3 pm.'};
    if (!period && hour <= 12) return {error:'Please include am or pm, for example tomorrow at 3 pm.'};
    if (period) { hour %= 12; if (period.toLowerCase().startsWith('p')) hour += 12; }
    const due = new Date(); due.setSeconds(0, 0); if (day.toLowerCase() === 'tomorrow') due.setDate(due.getDate() + 1); due.setHours(hour, minute, 0, 0);
    if (due.getTime() <= Date.now()) return {error:'That time has already passed. Please choose a future time.'};
    return {content:content.trim(), due:due.getTime()};
  }
  function rememberExchange(user, reply) {
    if (!configured()) return;
    conversation = [...conversation, {role:'user', text:user}, {role:'model', text:reply}].slice(-12);
    saveMemory();
  }
  function localReply(user, reply) { message(reply, 'assistant', true); rememberExchange(user, reply); }
  function isSleepCommand(text) {
    const clean = text.toLowerCase().replace(/[,.!?]+/g, ' ').replace(/\s+/g, ' ').trim();
    return /^(?:(?:okay|ok|hey|talo|please)\s+)*(?:(?:can|could|would|will)\s+you\s+|you\s+(?:(?:can|may)\s+)?)?(?:go (?:back )?to sleep|sleep|put yourself to sleep|hang up|end (?:the |this )?(?:call|conversation)|stop (?:the |this )?conversation)(?:\s+(?:now|please|for now))*$/.test(clean);
  }
  function isConversationDone(text) {
    const clean = text.toLowerCase().replace(/[,.!?]+/g, ' ').replace(/\s+/g, ' ').trim();
    return /^(?:(?:okay|ok|well|thanks|thank you|talo)\s+)*(?:bye|goodbye|bye bye|i(?:'m| am) done(?: with you)?|that(?:'s| is) all|i(?:'m| am) finished)(?:\s+(?:talo|now|thanks|thank you))?$/.test(clean);
  }
  function enterSleep() {
    asleep = true; wakeAwaiting = 0; followUpAfterSpeech = false; pendingReminder = null; conversationVersion++;
    $('wake-status').textContent = wakeEnabled ? `ASLEEP — waiting for “${assistantName}”.` : 'ASLEEP — start name listening to wake by name.';
    message('Conversation ended. Start conversation mode when you want to talk again.', 'assistant');
  }
  function handle(text) {
    if (aiBusy) { message('Talo is still responding. Please wait, then send your message.'); return; }
    message(text, 'user'); const lower = text.toLowerCase().trim();
    if (isSleepCommand(text)) { if (conversationMode) stopConversation(); else { speechVersion++; stopAudio(); isSpeaking = false; } enterSleep(); return; }
    if (pendingReminder && /^(?:cancel|never mind|nevermind)[.! ]*$/i.test(text)) { pendingReminder = null; localReply(text, 'Okay, I cancelled that reminder request.'); return; }
    if (pendingReminder && /^(?:in\s+.+|(?:today|tomorrow)\s+at\s+.+)[.!? ]*$/i.test(text)) {
      const original = text;
      text = `remind me to ${pendingReminder} ${text}`;
      const parsed = parseReminder(text), clock = parseClockReminder(text);
      if (clock?.error) { localReply(original, clock.error); return; }
      if (parsed || clock) {
        const info = parsed || clock; const ms = parsed ? parsed.ms : clock.due - Date.now();
        if (ms <= 0 || ms > 31536000000) { localReply(original, 'Please choose a time between now and one year from now.'); return; }
        const saved = addReminder(info.content, ms); pendingReminder = null;
        localReply(original, saved ? `Okay, I’ll remind you to ${info.content} on ${new Date(Date.now() + ms).toLocaleString()}.` : 'I set that reminder for this session, but could not save it in this browser.'); return;
      }
      localReply(original, 'Try a time such as “in 10 minutes” or “tomorrow at 3 pm”.'); return;
    }
    if (/\b(?:what|show|list|tell me)\b.*\breminders\b|\b(?:my|upcoming) reminders\b/i.test(text)) {
      const upcoming = [...reminders].sort((a,b) => a.due - b.due);
      const reply = upcoming.length ? `You have ${upcoming.length} reminder${upcoming.length === 1 ? '' : 's'}: ` + upcoming.map(r => `${r.text}, ${new Date(r.due).toLocaleString()}`).join('; ') + '.' : 'You have no upcoming reminders.';
      localReply(text, reply); return;
    }
    const clockReminder = parseClockReminder(text);
    if (clockReminder) {
      if (clockReminder.error) { localReply(text, clockReminder.error); return; }
      pendingReminder = null; const saved = addReminder(clockReminder.content, clockReminder.due - Date.now());
      localReply(text, saved ? `Okay, I’ll remind you to ${clockReminder.content} on ${new Date(clockReminder.due).toLocaleString()}.` : 'I set that reminder for this session, but could not save it in this browser.'); return;
    }
    const reminder = parseReminder(text);
    if (reminder) { const {count, unit, ms, content} = reminder;
      if (!Number.isSafeInteger(count) || count < 1 || ms > 31536000000 || !Number.isFinite(Date.now() + ms)) { message('Please choose a time between 1 second and 1 year.', 'assistant', true); return; }
      pendingReminder = null; const saved = addReminder(content, ms); localReply(text, saved ? `Okay, I’ll remind you to ${content} in ${count} ${unit}.` : 'I set that reminder for this session, but could not save it in this browser.'); return;
    }
    const missingTime = text.match(/^(?:(?:can|could|would) you\s+|please\s+)*(?:remind me to|set (?:me )?a reminder to)\s+(.+?)[.!?]*$/i);
    if (missingTime && !/\b(?:in|at|tomorrow|today)\b/i.test(missingTime[1])) { pendingReminder = missingTime[1]; localReply(text, 'When should I remind you? For example, say “in 10 minutes” or “tomorrow at 3 pm”.'); return; }
    if (/\b(remind me|set (?:me )?a reminder)\b/i.test(text)) { localReply(text, 'Try “remind me to drink water in 10 minutes” or “remind me to call tomorrow at 3 pm.” For other dates, use the reminder form below.'); return; }
    if (/\b(time|date|day|days)\b/.test(lower) && /\b(what|which|today|current|tell)\b/.test(lower) && /\b(today|now|current|is it|is today|right now)\b/.test(lower)) localReply(text, `It’s ${new Date().toLocaleString(undefined, {weekday:'long', year:'numeric', month:'long', day:'numeric', hour:'numeric', minute:'2-digit'})}.`);
    else if (configured()) askAI(text);
    else { message('AI is not set up yet. Open settings, choose an AI mode, and enable the project keys.', 'assistant', true); updateSetup(); }
  }
  async function askAI(text) {
    if (aiBusy) { message('I’m still thinking about your previous message. Please wait a moment.'); return; }
    aiBusy = true; const version = conversationVersion; const started = performance.now(); $('status').textContent = 'Talo is thinking…';
    updateSetup();
    const typing = document.createElement('div'); typing.className = 'typing-indicator'; typing.setAttribute('role', 'status'); typing.setAttribute('aria-label', 'Talo is thinking');
    for (let i = 0; i < 3; i++) typing.append(document.createElement('span'));
    $('messages').append(typing); $('messages').scrollTop = $('messages').scrollHeight;
    const pending = [...conversation, {role:'user', text}].slice(-12);
    const abort = new AbortController();
    activeAIAbort = abort;
    const mode = $('primary-provider').value;
    const timeout = setTimeout(() => abort.abort(), mode === 'local' || mode === 'hybrid' ? 150000 : 25000);
    try {
      const response = await fetch('/api/chat', {method:'POST', signal:abort.signal, headers:{'Content-Type':'application/json','X-Assistant-Token':localToken}, body:JSON.stringify({apiKey, openRouterKey, useProjectKeys:$('use-project-keys').checked, saveHistory:$('memory-enabled').checked, webSearch:$('web-search').checked, primary:mode, fast:$('fast-mode').checked, profile:assistantProfile, messages:pending})});
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'The AI service could not reply.');
      if (!data.reply) throw new Error('The AI service returned an empty reply.');
      if (version !== conversationVersion) return;
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      conversation = [...pending, {role:'model', text:data.reply}].slice(-12); saveMemory(); $('status').textContent = `${data.provider === 'local' ? 'Local model' : data.provider === 'openrouter' ? 'OpenRouter free' : 'Gemini'} replied in ${seconds}s`; message(data.reply, 'assistant', true); if (data.lookup) message(`Web search: ${data.lookup}`); if (data.lookupUnavailable) message('Web search was unavailable. This answer was generated without search results.'); if (data.memoryWarning) message(data.memoryWarning);
    } catch (err) { if (version === conversationVersion) message(err.name === 'AbortError' ? 'This request took too long. Please try again or choose another AI provider in Settings.' : err.message || 'Could not reach the AI service. Please try again.', 'assistant', true); }
    finally { if (activeAIAbort === abort) activeAIAbort = null; clearTimeout(timeout); typing.remove(); aiBusy = false; updateSetup(); if ($('status').textContent === 'Talo is thinking…') $('status').textContent = 'Ready'; resumeListening(); scheduleConversation(); }
  }
  $('connect-ai').addEventListener('click', () => {
    if (!localToken || location.hostname !== '127.0.0.1') { $('ai-status').textContent = 'Open the assistant using Start Assistant.bat to enable AI.'; return; }
    const entered = $('api-key').value.trim(); if (!entered) { $('ai-status').textContent = 'Paste your Gemini API key first.'; return; }
    apiKey = entered; $('api-key').value = ''; conversationVersion++; $('ai-status').textContent = 'AI enabled. Ask a question to test the connection.'; $('disconnect-ai').hidden = false;
  });
  $('disconnect-ai').addEventListener('click', () => { apiKey = ''; conversationVersion++; $('api-key').value = ''; $('disconnect-ai').hidden = true; $('ai-status').textContent = 'Gemini is off. Basic commands still work.'; });
  $('connect-openrouter').addEventListener('click', () => {
    if (!localToken || location.hostname !== '127.0.0.1') { $('openrouter-status').textContent = 'Open the assistant using Start Assistant.bat to enable AI.'; return; }
    const entered = $('openrouter-key').value.trim(); if (!entered) { $('openrouter-status').textContent = 'Paste your OpenRouter API key first.'; return; }
    openRouterKey = entered; $('openrouter-key').value = ''; conversationVersion++; $('disconnect-openrouter').hidden = false; $('openrouter-status').textContent = 'OpenRouter free is enabled. Use “Try first” to choose the preferred service.';
  });
  $('disconnect-openrouter').addEventListener('click', () => { openRouterKey = ''; $('openrouter-key').value = ''; conversationVersion++; $('disconnect-openrouter').hidden = true; $('openrouter-status').textContent = 'OpenRouter backup is off.'; });
  for (const id of ['connect-ai', 'disconnect-ai', 'connect-openrouter', 'disconnect-openrouter']) $(id).addEventListener('click', updateSetup);
  $('primary-provider').addEventListener('change', () => { conversationVersion++; if (activeAIAbort) activeAIAbort.abort(); speechVersion++; stopAudio(); isSpeaking = false; $('status').textContent = 'AI mode changed; the next request uses the selected mode.'; });
  $('memory-enabled').addEventListener('change', () => { updateMemorySummary(); try { localStorage.setItem(memoryEnabledKey, String($('memory-enabled').checked)); if ($('memory-enabled').checked) saveMemory(); else localStorage.removeItem(memoryKey); $('memory-status').textContent = $('memory-enabled').checked ? 'AI exchanges will be archived locally.' : 'Archiving stopped. The existing archive remains on disk; current session context remains until cleared.'; } catch (_) { $('memory-status').textContent = 'Could not update browser memory.'; } });
  $('save-profile').addEventListener('click', () => { assistantProfile = $('assistant-profile').value.trim().slice(0, 600); try { localStorage.setItem(profileKey, assistantProfile); $('memory-status').textContent = 'Assistant profile saved in this browser.'; } catch (_) { $('memory-status').textContent = 'Could not save profile; it will only last this session.'; } });
  $('forget-memory').addEventListener('click', () => { conversation = []; assistantProfile = ''; $('assistant-profile').value = ''; conversationVersion++; try { localStorage.removeItem(memoryKey); localStorage.removeItem(profileKey); $('memory-status').textContent = 'Browser context and profile cleared. The local archive remains.'; } catch (_) { $('memory-status').textContent = 'Could not delete browser memory.'; } });
  $('clear-chat').addEventListener('click', () => { conversation = []; saveMemory(); pendingReminder = null; conversationVersion++; speechVersion++; stopAudio(); isSpeaking = false; resumeListening(); $('messages').replaceChildren(); message('New conversation started. The local archive remains available for relevant context.'); });
  $('stop-voice').addEventListener('click', () => { speechVersion++; stopAudio(); isSpeaking = false; resumeListening(); scheduleConversation(); });
  $('sleep-button').addEventListener('click', enterSleep);
  function loadVoices() {
    let saved = ''; try { saved = localStorage.getItem('robot-assistant-voice-v2') || ''; } catch (_) {}
    const choices = window.speechSynthesis?.getVoices() || []; const select = $('voice-select'); select.replaceChildren();
    const fallback = document.createElement('option'); fallback.value = '__local__'; fallback.textContent = 'Talo local voice'; select.append(fallback);
    for (const [value, label] of [['__local_amy__', 'Amy (local, US English)'], ['__local_alan__', 'Alan (local, UK English)']]) { const option = document.createElement('option'); option.value = value; option.textContent = label; select.append(option); }
    for (const voice of choices) { const option = document.createElement('option'); option.value = voice.voiceURI; option.textContent = `${voice.name} (${voice.lang})`; select.append(option); }
    select.value = ['__local__', '__local_amy__', '__local_alan__'].includes(saved) || choices.some(v => v.voiceURI === saved) ? saved : '__local__';
  }
  loadVoices(); if ('speechSynthesis' in window) window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
  $('voice-select').addEventListener('change', () => { try { localStorage.setItem('robot-assistant-voice-v2', $('voice-select').value); } catch (_) {} });
  try { const value = localStorage.getItem('robot-assistant-volume-v1'); if (value !== null && /^\d+$/.test(value)) $('voice-volume').value = Math.max(0, Math.min(100, Number(value))); } catch (_) {}
  function updateVolume() { const volume = Number($('voice-volume').value); $('voice-volume-value').textContent = `${volume}%`; if (spokenAudio) spokenAudio.volume = volume / 100; try { localStorage.setItem('robot-assistant-volume-v1', String(volume)); } catch (_) {} }
  $('voice-volume').addEventListener('input', updateVolume); updateVolume();
  $('chat-form').addEventListener('submit', e => { e.preventDefault(); const text = $('input').value.trim(); if (!text || aiBusy) return; $('input').value = ''; handle(text); });
  $('reminder-form').addEventListener('submit', e => {
    e.preventDefault(); const text = $('reminder-text').value.trim(); const due = new Date($('reminder-when').value).getTime();
    if (!text || !Number.isFinite(due) || due <= Date.now()) { $('reminder-error').textContent = 'Enter a reminder and choose a future date and time.'; return; }
    $('reminder-error').textContent = ''; const saved = addReminder(text, due - Date.now());
    message(saved ? `Reminder set for ${new Date(due).toLocaleString()}.` : 'I set that reminder for this session, but could not save it in this browser.', 'assistant', true);
    $('reminder-text').value = ''; $('reminder-when').value = '';
  });
  $('demo').addEventListener('click', () => handle('remind me to check on your robot in 10 seconds'));
  $('test-voice').addEventListener('click', () => { if (!$('voice').checked) $('voice').checked = true; message('Hello! This is Talo speaking.', 'assistant', true); });
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  function stopWake(reason) {
    wakeEnabled = false; wakeAwaiting = 0; followUpAfterSpeech = false; clearTimeout(resumeTimer); $('wake-toggle').textContent = 'Start name listening'; $('mic').disabled = false;
    $('wake-status').textContent = reason || 'Name listening is off.';
    if (recognitionActive && recognition) { try { recognition.stop(); } catch (_) {} }
  }
  function resumeListening() {
    if (!wakeEnabled || recognitionActive || isSpeaking || aiBusy) return;
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      if (!wakeEnabled || recognitionActive || isSpeaking || aiBusy) return;
      recognition = new Recognition(); recognition.lang = 'en-US'; recognition.interimResults = false; recognitionActive = true;
      recognition.onresult = e => {
        const heard = e.results[0][0].transcript.trim();
        if (!asleep && isSleepCommand(heard)) { try { recognition.stop(); } catch (_) {} handle(heard); return; }
        const escaped = assistantName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const match = heard.match(new RegExp('^(?:hey\\s+)?' + escaped + '(?=$|[\\s,.!?])[,\\s.!?]*(.*)$', 'i'));
        if (asleep && !match) return;
        if (match) asleep = false;
        $('wake-status').textContent = `Heard: “${heard}”`;
        let command = match ? match[1].trim() : '';
        if (!match && wakeAwaiting > Date.now()) command = heard;
        if (!match && !command) return;
        wakeAwaiting = 0; followUpAfterSpeech = true; try { recognition.stop(); } catch (_) {}
        if (!command) message('I’m listening. What would you like?', 'assistant', true);
        else handle(command);
      };
      recognition.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') { const explanation = `Name listening stopped: ${e.error}. Check microphone permission or try the Speak button.`; stopWake(explanation); message(explanation, 'assistant', true); } };
      recognition.onend = () => { recognitionActive = false; recognition = null; if (wakeEnabled) resumeListening(); };
      try { recognition.start(); } catch (_) { recognitionActive = false; recognition = null; stopWake('Could not start name listening. Try the Speak button.'); }
    }, 400);
  }
  $('wake-toggle').addEventListener('click', () => {
    if (wakeEnabled) { stopWake(); return; }
    if (conversationMode) { $('wake-status').textContent = 'Stop conversation mode before starting name listening.'; return; }
    if (!assistantName) { $('wake-status').textContent = 'Choose and save a name first.'; return; }
    if (!Recognition) { $('wake-status').textContent = 'This browser does not support speech recognition. Try Chrome or Edge.'; return; }
    wakeEnabled = true; $('wake-toggle').textContent = 'Stop name listening'; $('mic').disabled = true; $('wake-status').textContent = asleep ? `ASLEEP — waiting for “${assistantName}”.` : `Listening for “${assistantName}”.`; resumeListening();
  });
  let recorder = null, recordingTimer = null, microphoneStarting = false;
  $('mic').addEventListener('click', async () => {
    if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
    if (aiBusy || microphoneStarting) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { message('This browser cannot record audio here. Try Chrome or Edge on this computer.'); return; }
    microphoneStarting = true; $('mic').disabled = true; $('status').textContent = 'Starting microphone…';
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:true});
      const chunks = []; recorder = new MediaRecorder(stream);
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => { message('Recording failed. Please try again.'); };
      recorder.onstop = async () => {
        clearTimeout(recordingTimer); stream.getTracks().forEach(track => track.stop()); recorder = null;
        $('mic').disabled = true; $('mic').textContent = '🎙 Speak'; $('status').textContent = 'Transcribing locally…';
        try {
          const audio = new Blob(chunks, {type:chunks[0]?.type || 'audio/webm'});
          const response = await fetch('/api/transcribe', {method:'POST', headers:{'Content-Type':audio.type, 'X-Assistant-Token':localToken}, body:audio});
          const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Could not transcribe the recording.');
          let text = (data.text || '').trim();
          if (!text) { message('I didn’t catch that. Tap Speak and try again.'); return; }
          if (asleep) { const match = text.match(/^(?:hey\s+)?talo(?=$|[\s,.!?])[,\s.!?]*(.*)$/i); if (!match) { $('status').textContent = 'Sleeping; say Talo first.'; return; } asleep = false; text = match[1].trim(); if (!text) { message('I’m listening. What would you like?', 'assistant', true); return; } }
          handle(text);
        } catch (error) { message(error.message || 'Could not transcribe the recording.'); }
        finally { $('mic').disabled = false; if (!aiBusy && $('status').textContent === 'Transcribing locally…') $('status').textContent = 'Ready'; }
      };
      recorder.start(); $('mic').textContent = '■ Finish speaking'; $('mic').disabled = false; $('status').textContent = 'Listening — click Finish speaking when done.';
      recordingTimer = setTimeout(() => { if (recorder?.state === 'recording') recorder.stop(); }, 30000);
    } catch (error) { stream?.getTracks().forEach(track => track.stop()); $('mic').disabled = false; $('status').textContent = 'Ready'; message(error.name === 'NotAllowedError' ? 'Microphone access was blocked. Allow it in your browser settings.' : 'Could not start the microphone. Check the selected microphone and try again.'); }
    finally { microphoneStarting = false; }
  });
  let conversationMode = false, conversationGeneration = 0, conversationRecorder = null, conversationStream = null, conversationContext = null, conversationTimer = null, conversationProcessing = false, waitingForRequest = false, wakeExpiresAt = 0, followUpUntil = 0, ambientThreshold = null;
  function extendFollowUp() { if (conversationMode && followUpUntil) followUpUntil = Date.now() + 30000; }
  function endFollowUp() { followUpUntil = 0; waitingForRequest = false; wakeExpiresAt = 0; document.querySelector('.face').classList.remove('awake'); $('conversation-status').textContent = 'Conversation ended. Waiting for “Talo” — microphone is on.'; }
  function wakeRequest(text) {
    const match = text.trim().match(/^(?:(?:hey|hi|okay|ok)\s+)?(?:talo|tallow|tallo|tolo|tello|tullo|tullow|talu|tala|tello|telly|taylor|tall\s+oh|tell\s+oh|hello)(?=$|[\s,.!?])[,\s.!?]*(.*)$/i);
    if (match) return match[1].trim();
    // The local English recognizer often hears the name alone as “hello”.
    if (/^(?:hey\s+)?hello(?:\s+hello)?[.!? ]*$/i.test(text.trim())) return '';
    return null;
  }
  function stopConversation() {
    conversationMode = false; conversationGeneration++; ambientThreshold = null; clearTimeout(conversationTimer);
    waitingForRequest = false; wakeExpiresAt = 0; followUpUntil = 0; document.querySelector('.face').classList.remove('awake');
    speechVersion++; stopAudio(); isSpeaking = false; conversationVersion++; if (activeAIAbort) activeAIAbort.abort();
    if (conversationRecorder?.state === 'recording') conversationRecorder.stop();
    conversationStream?.getTracks().forEach(track => track.stop()); conversationStream = null;
    if (conversationContext) { conversationContext.close().catch(() => {}); conversationContext = null; }
    $('conversation-toggle').textContent = 'Start conversation mode'; $('conversation-toggle').parentElement.classList.remove('active');
    $('conversation-status').textContent = 'Conversation mode is off.'; $('mic').disabled = wakeEnabled;
  }
  function scheduleConversation() {
    if (!conversationMode || aiBusy || conversationProcessing || conversationRecorder) return;
    clearTimeout(conversationTimer); conversationTimer = setTimeout(startConversationCapture, 500);
  }
  async function startConversationCapture() {
    if (!conversationMode || aiBusy || conversationProcessing || conversationRecorder) return;
    const generation = conversationGeneration; conversationProcessing = true;
    let stream = null, context = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true, noiseSuppression:true}});
      if (!conversationMode || generation !== conversationGeneration) { stream.getTracks().forEach(track => track.stop()); return; }
      context = new AudioContext(); await context.resume();
      if (!conversationMode || generation !== conversationGeneration) { stream.getTracks().forEach(track => track.stop()); await context.close(); return; }
      conversationStream = stream; conversationContext = context;
      const analyser = context.createAnalyser(); analyser.fftSize = 2048;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize), chunks = [];
      let heard = false, lastSound = 0, speechAboveSince = 0, beganDuringFollowUp = false, ambientSum = 0, ambientSamples = 0; const started = Date.now();
      const current = new MediaRecorder(stream); conversationRecorder = current;
      current.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      current.onstop = async () => {
        clearInterval(monitor); stream.getTracks().forEach(track => track.stop());
        if (conversationStream === stream) conversationStream = null;
        if (conversationContext === context) conversationContext = null;
        await context.close().catch(() => {}); if (conversationRecorder === current) conversationRecorder = null;
        if (!conversationMode || generation !== conversationGeneration) { conversationProcessing = false; scheduleConversation(); return; }
        if (!heard) { conversationProcessing = false; scheduleConversation(); return; }
        $('conversation-status').textContent = 'Transcribing locally…';
        try {
          const audio = new Blob(chunks, {type:chunks[0]?.type || 'audio/webm'});
          const response = await fetch('/api/transcribe', {method:'POST', headers:{'Content-Type':audio.type, 'X-Assistant-Token':localToken}, body:audio});
          const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Could not transcribe audio.');
          if (!conversationMode || generation !== conversationGeneration) return;
          let text = (data.text || '').trim(); conversationProcessing = false;
          $('last-heard').textContent = text ? `Last heard: “${text}”` : 'No speech recognized.';
          if (text && isConversationDone(text) && followUpUntil) { endFollowUp(); message('Okay, I’ll wait until you call me again.', 'assistant', true); return; }
          if (text && $('name-required').checked && !isSleepCommand(text)) {
            const request = wakeRequest(text);
            if (request !== null) { document.querySelector('.face').classList.add('awake'); followUpUntil = Date.now() + 30000; waitingForRequest = !request; wakeExpiresAt = waitingForRequest ? followUpUntil : 0; text = request; if (waitingForRequest) { $('conversation-status').textContent = 'Talo heard its name. Listening for your request.'; message('Yes?', 'assistant', true); scheduleConversation(); return; } }
            else if (Date.now() < followUpUntil || (followUpUntil && beganDuringFollowUp)) { waitingForRequest = false; followUpUntil = Date.now() + 30000; }
            else { $('conversation-status').textContent = 'Waiting for “Talo”.'; scheduleConversation(); return; }
          }
          if (text) { $('conversation-status').textContent = 'Talo is responding; microphone paused.'; if (isSleepCommand(text)) stopConversation(); handle(text); }
          else { $('conversation-status').textContent = 'No speech recognized; listening again.'; scheduleConversation(); }
        } catch (error) { if (conversationMode && generation === conversationGeneration) { stopConversation(); message(error.message || 'Could not transcribe audio.'); } }
        finally { conversationProcessing = false; scheduleConversation(); }
      };
      current.onerror = () => { if (conversationMode) { stopConversation(); message('Microphone recording stopped. Please try again.'); } };
      current.start(); $('conversation-status').textContent = ambientThreshold === null ? 'Checking background noise for 2 seconds; please wait…' : isSpeaking ? 'Talo is speaking; microphone is listening for an interruption.' : followUpUntil ? 'Listening for your reply — microphone is on.' : $('name-required').checked ? 'Waiting for “Talo” — microphone is on.' : 'Listening locally — microphone is on.';
      const monitor = setInterval(() => {
        if (!conversationMode || generation !== conversationGeneration || current.state !== 'recording') { clearInterval(monitor); return; }
        analyser.getFloatTimeDomainData(samples); let sum = 0; for (const sample of samples) sum += sample * sample;
        const now = Date.now(), level = Math.sqrt(sum / samples.length);
        if (ambientThreshold === null) {
          ambientSum += level; ambientSamples++;
          if (now - started < 2000) return;
          ambientThreshold = Math.max(0.008, Math.min(0.035, ambientSum / ambientSamples * 2.5));
          $('conversation-status').textContent = $('name-required').checked ? 'Waiting for “Talo” — microphone is on.' : 'Listening locally — microphone is on.';
          return;
        }
        if (followUpUntil && !isSpeaking && !aiBusy && now > followUpUntil && !(heard && beganDuringFollowUp)) endFollowUp();
        if (isSpeaking) {
          if (now - speechStartedAt > 800 && level > 0.035) { if (!speechAboveSince) speechAboveSince = now; if (now - speechAboveSince >= 450) { speechVersion++; stopAudio(); isSpeaking = false; heard = true; lastSound = now; $('conversation-status').textContent = 'Interrupted — listening locally.'; } }
          else speechAboveSince = 0;
        } else if (level > ambientThreshold) { if (!heard) beganDuringFollowUp = !!followUpUntil && now <= followUpUntil; heard = true; lastSound = now; }
        if ((heard && now - lastSound > 1400) || now - started > 25000) current.stop();
      }, 100);
    } catch (error) {
      stream?.getTracks().forEach(track => track.stop()); if (context && context.state !== 'closed') context.close().catch(() => {});
      if (conversationMode && generation === conversationGeneration) { stopConversation(); message(error.name === 'NotAllowedError' ? 'Microphone access was blocked. Allow it in browser settings.' : 'Could not start conversation mode. Check the microphone and try again.'); }
    } finally { conversationProcessing = false; }
  }
  $('conversation-toggle').addEventListener('click', () => {
    if (conversationMode) { stopConversation(); return; }
    if (!configured()) { showSettings(true); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.AudioContext) { message('Conversation mode is unavailable in this browser. Use Speak instead.'); return; }
    if (recorder || microphoneStarting || wakeEnabled) { message('Stop the current microphone session or name listening before starting conversation mode.'); return; }
    conversationMode = true; conversationGeneration++; asleep = false;
    $('conversation-toggle').textContent = 'Stop conversation mode'; $('conversation-toggle').parentElement.classList.add('active'); $('mic').disabled = true;
    $('conversation-status').textContent = 'Starting microphone…'; scheduleConversation();
  });
  message('Hi, I’m Talo. What would you like to talk about?'); render(); checkDue(); setInterval(checkDue, 1000);
})();
