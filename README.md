# Talo

For the Windows/Wi-Fi presentation setup, start with [LOCAL_DEMO.md](LOCAL_DEMO.md) and run **Start Demo.cmd**. Android 0.3.0 offers Hosted and Local laptop destinations.

## Talo: product and technology overview

The hosted website and mobile companion use `hosted_app.py`, Supabase accounts/history, and cloud answer providers (OpenRouter/Gemini). They do not run a local language model on the hosting service. `server.py` is a separate localhost demo with optional local models and speech assets. The older local-runtime details below apply to that demo.

Talo is an experimental voice-enabled desk assistant and the software prototype for a planned physical robot. The current application runs on a computer and provides chat, optional cloud and local models, speech input/output, reminders and limited conversation memory. Physical motors, sensing, owner identification and Webots integration are future work; the software cannot control the proposed robot yet.

- **HTML, CSS and JavaScript** provide the browser interface, mobile layout, theme and language controls, microphone capture and interaction states. The Georgian interface is a draft and needs native-speaker review; the current offline recognizer is English-only.
- **Python standard-library HTTP server** serves the application on localhost and mediates model and speech requests. A per-run token and origin check restrict the current local API; this is not a multi-user authentication system or an internet deployment configuration.
- **OpenRouter and Gemini** provide optional internet-based conversation. Automatic mode tries OpenRouter, then Gemini, and finally the local model. Availability, privacy terms and quotas depend on the providers. Credentials are not included in this code folder.
- **Ollama and Qwen 2.5 1.5B** provide an offline text model. The smaller SmolLM2 model is also an experiment. Both need separate downloads and neither has been validated on the project's actual Raspberry Pi. Small models can confidently give wrong answers.
- **Vosk and FFmpeg** convert recorded audio to text on the local computer; **Piper** generates local speech. These components were chosen to avoid depending on the browser's unreliable online speech service. Browser-based name listening remains a separate experimental path.
- **SQLite and browser local storage** keep a local exchange archive, selected facts, recent context and settings. Archive retrieval is approximate, storage is not shared across computers, and the database is not encrypted. The optional general web lookup sends the question to a third-party search service and is unreliable when that service blocks automated requests.
- **Wake and conversation mode** uses simple audio-level detection and Vosk transcripts, not a dedicated wake-word model. It accepts possible misrecognitions including “hello”, which can cause false activations; it requires real microphone testing and explicit permission.
- **Tests** in `tests/` check provider routing and offline fallback. They do not replace hardware, microphone, language, security or Raspberry Pi tests.

The 16-week presentation describes a Raspberry Pi, controller, safe motion and sensors as project goals, not completed hardware. See `COMMIT_PREPARATION.md` before integrating this work with the team repository. The existing `.git` directory in this copy is incomplete; do not overwrite the original project's history.

A standalone first step for the capstone robot. On Windows, double-click `Start Assistant.bat`. Keep the black window open while using the assistant. The launcher uses Python 3 if installed, or the bundled Codex Python runtime if available. No account is needed for basic commands.

Type `help`, ask `what time is it?`, or try `remind me to stretch in 5 minutes` or `remind me to call tomorrow at 3 pm`. Ask `what reminders do I have?` to list pending reminders. For other dates, use the reminder form. Use **Test voice** to check spoken replies and **Speak** to try microphone input. **Stop speaking** interrupts the current voice response, and **New conversation** clears conversation context without deleting reminders. Microphone availability and permissions depend on the browser; Chrome or Edge may work. Speech recognition may use an online service. You can always type instead.

To experiment with name activation, click **Start name listening** and say “Talo” followed by a request, or say the name alone and then speak after the reply. After each response, the assistant listens for a follow-up for about 20 seconds; after that, say its name again. The status shows what the browser heard. Click **Stop name listening** to stop the microphone. This browser-based prototype may miss the name, trigger accidentally, stop unexpectedly, or send audio to the browser's speech provider; it is not an offline wake-word system and does not identify or authenticate the speaker. Anyone who says the name can use it. Owner recognition, person detection, and turning toward a person have not been implemented.

To enable conversation, create a Gemini API key at https://aistudio.google.com/app/apikey and paste it into the assistant, not into chat. Click Enable AI. Custom keys stay in the browser tab's memory and are sent to the local server only for requests. Google receives AI messages, the optional profile, and recent context; see its terms and pricing. Free-tier availability and rate limits depend on your account and location. Built-in reminder and time commands are handled locally.

For a backup, create an OpenRouter API key at https://openrouter.ai/keys, paste it into the OpenRouter field, and enable it. Choose which service to try first using **AI mode**. If it fails, the current request and recent conversation are sent to the other enabled cloud service. OpenRouter can also be used alone. The OpenRouter connection requests only `openrouter/free`. Free availability, rate limits, and data policies still apply. Do not commit keys to the repository.

For local development, **Use project keys stored on this computer** opts into reading `../.private/provider-keys.env` on the server, with `GEMINI_API_KEY=...` and `OPENROUTER_API_KEY=...` on separate lines. The keys stay outside this project folder and are not returned to the browser. A custom key supplied in the UI takes precedence for its provider; the project key can still enable the other provider as fallback. The checkbox resets when the page reloads. Each teammate needs their own local file or custom keys. A private repository is not a secrets vault; rotate keys exposed in chat and never commit them.

Conversation memory is on by default. Successful AI question-and-answer exchanges are stored in `../.private/talo-history.sqlite3` on the server computer, with the answering provider and time. The file is not encrypted and is not part of the project folder. The browser also retains up to six recent exchanges. For new questions, a simple keyword search selects up to three potentially relevant archive excerpts; these, recent context, and the optional profile go to the selected AI provider. Faster mode may send them to both cloud providers. Keyword matching can miss relevant memories or select irrelevant ones; the model does not see the whole archive, and this is not training. Turn saving off in Settings to stop new archiving and retrieval; existing archive data remains. **New conversation** clears the browser context and visible messages, while the archive remains searchable. **Clear browser context and profile** does not delete the archive. Browser storage is per browser; the server archive is per computer and is not automatically shared with teammates. Previous messages not already stored cannot be recovered by this feature.

When memory is enabled, simple explicit phrases such as “my name is Davit” store a single first name in the local archive and include it in later AI requests. A later explicit statement can replace it. This is a simple pattern, not reliable identity recognition: it can miss differently worded names or confuse multiple people using the same computer. The name is shared with the selected provider and remains in the archive when browser context is cleared.

The experimental name-listening feature uses speech recognition provided by the browser and may use an online service. A `network` recognition error means that service could not be reached; it does not necessarily mean microphone permission was denied. The push-to-talk button uses local recognition as described below.

### Local push-to-talk speech

The **Speak** button records in the browser until **Finish speaking** is clicked (or 30 seconds elapse), then sends the audio to this computer's local server for offline transcription with Vosk. The resulting text is sent to the selected AI provider when a cloud mode is enabled. No recording is deliberately saved to disk. The default spoken reply voice uses Piper locally; browser voices remain optional. This is separate from experimental name listening, which still uses the browser's speech service and may require a network connection.

**Conversation mode** is an experimental hands-free option. When the name requirement is checked, continuing from settings starts conversation mode and requests microphone permission. It transcribes short recordings locally and attempts to respond only when a spoken request begins with “Talo”, or when the name is said alone and followed by a request. The face lights up when the name is recognized. Echo cancellation and a short delay reduce false interruptions but speakers, background noise, and microphone level can still trigger or prevent interruptions; headphones may help. Stop it with **Stop conversation mode**; “hang up” or “go to sleep” also stops it. The microphone remains active while waiting for speech and can pick up nearby conversations. This is not speaker identification or a reliable dedicated wake-word system. The small speech model currently recognizes English; Georgian speech recognition has not been set up.

After hearing its name, Talo accepts follow-up requests without repeating the name. It waits about 30 seconds after a reply or request, then returns to waiting for its name. Saying “bye”, “goodbye”, “I'm done”, or “that's all” ends the active conversation and returns to waiting; “hang up” stops conversation mode completely. While waiting, the microphone remains on until the user stops conversation mode. The interface shows the last locally recognized words to help diagnose missed wake-ups. The matcher accepts likely recognition variants including “hello”, which can cause accidental activations. Review in a real environment before relying on it.

When conversation mode starts, it measures background sound for about two seconds and adjusts the sound-detection threshold. Stay quiet during this check; stop and restart conversation mode to recalibrate after moving to a different environment. This is a basic volume threshold, not speaker identification or noise removal. Loud, changing background noise may still cause missed speech or false activations.

The Stop conversation button immediately stops current voice playback and cancels the browser's wait for an AI reply; a provider request already sent may still finish remotely or count against quota. Saying “hang up” or “go to sleep” stops conversation mode too. Name listening is separate and experimental.

In **Automatic: OpenRouter, Gemini, then local**, Talo tries the enabled cloud providers in that order, then the local model if they fail or no cloud key is enabled. Selecting a specific cloud provider tries it first and may fall back to the other cloud provider, never to the local model. Local-only mode never uses cloud AI. The actual answering provider appears in the chat status. Local mode and automatic local fallback can attempt a general web search for the current question using DuckDuckGo's HTML search page; this sends the question to DuckDuckGo and provides a few result snippets, not a full browsing agent. This experimental integration may be blocked or unavailable; if it fails, the interface reports that the response lacks search results. Turn off the lookup checkbox for offline local use. Choose system, light, or dark theme and English or Georgian interface text in Settings. Some dynamic or third-party messages remain in English and translations need native-speaker review.

To set up local speech on a new computer, install FFmpeg, create a Python virtual environment, and install `requirements-speech.txt`. Download and extract the official `vosk-model-small-en-us-0.15` model from https://alphacephei.com/vosk/models into `../.private/vosk-model-small-en-us-0.15`. For local voice output, download Piper voice models and their `.json` files into `../.private/voices/`: `en_US-lessac-low`, `en_US-amy-low`, and `en_GB-alan-low` from https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/en. Run `server.py` using that environment's Python interpreter. Models and the virtual environment are local dependencies and should not be committed. Microphone recording requires browser permission. The existing Windows launcher does not yet configure these optional speech dependencies automatically.

For an AI answer, the status shows the provider and request time, measured after the browser has transcribed the question. It does not include microphone recognition or spoken playback. In sequential cloud mode the server waits up to seven seconds per provider before trying the next enabled provider. The browser stops waiting after 25 seconds for a cloud request (135 seconds for a local request) and shows an error. A timed-out provider request can still finish in the background and may count against the provider's quota. The assistant asks for shorter responses to reduce waiting; actual speed depends on the connection and provider.

The optional **Faster replies** mode sends each question and recent conversation to both enabled providers at once and uses the first successful reply. Both requests can count against free quotas and any paid billing configured on the accounts, even when one answer is discarded. It does not guarantee a fast response. Turn it off to use the chosen primary provider and then fallback only on failure.

Choose a different installed speech voice from the **Voice** menu and use **Test voice** to hear it. Available voices depend on the browser and operating system.

To pause responses while name listening is on, say “go to sleep” or click **Go to sleep**. Confirm the status says **ASLEEP**. The assistant stops responding to ordinary follow-ups and wakes when it hears its name. The browser must continue listening and may transmit audio to its speech provider to recognize the name; this is not an offline wake-word system. Speech recognition can mishear the name or sleep command. To fully stop the microphone, click **Stop name listening**. Typed input remains available.

Reminders are saved in this browser's local storage. Keep the page open for reminders to be delivered. If it was closed when one became due, it will be delivered when the page is reopened. Clearing browser data can delete reminders. Reminders created in the older file-based version will not automatically appear in the new local-server version. Robot and Webots integration are future work.

Files: `index.html` is the interface, `style.css` controls its appearance, `app.js` handles commands, speech, and reminders, and `server.py` handles the AI connection. This project was written from scratch.

## Local model experiment

The AI mode menu offers a local-only Ollama option alongside the existing Gemini and OpenRouter cloud modes. Local mode sends text only to Ollama on `127.0.0.1:11434`, never falls back to a cloud provider, and does not need an API key. Switching modes keeps recent context and may send it to the selected cloud provider on the next request. Browser speech recognition may still use an online service, so local model mode alone does not make voice offline. Faster replies applies only to the cloud modes.

Install Ollama from https://ollama.com/download, start its local service, and download the candidate model with `ollama pull qwen2.5:1.5b`. Start or restart `server.py`, choose **Local model only (Ollama)** and ask a question. Downloads require internet and disk space. Qwen 2.5 1.5B is a candidate for testing on the proposed Pi 4 with 4 GB, not a promise of adequate speed, memory use, or accuracy. On the development computer it answered basic math correctly but gave a wrong location for Swords in Rock. Test the entire stack (model, speech, and operating system) on the actual Pi. The previously installed `smollm2:360m-instruct-q4_0` is a smaller alternative, but its responses were poor in initial tests. To use a different installed model, set `ROBOT_LOCAL_MODEL` before starting the server. Local mode does not fall back to cloud; its timeout is 120 seconds.

## Hosted account-based demo

The existing `server.py` remains the local application. New `hosted_app.py` exposes a separate Flask backend through `wsgi.py` and Gunicorn, with its own mobile-friendly interface in `hosted/`. Hosted mode verifies each protected request against Supabase Auth, uses an HttpOnly/Secure/SameSite cookie and requires the exact configured origin on POST requests. Provider credentials come from server environment variables; they are never returned to browsers. Automatic cloud routing tries OpenRouter and then Gemini. Hosted mode does not silently call a nonexistent local Ollama server.

`migrations/001_hosted_history.sql` and `migrations/002_hosted_profile.sql` create the conversation and preferred-name tables with ownership policies. Database requests use the signed-in user's token and a publishable key, not a service-role key. The backend also filters records by the verified owner. The last 20 exchanges are displayed and the last five are sent as context; older rows remain stored. A failed save is reported explicitly. Accounts share no conversation history by default. Hosted mode has no administrator screen or physical-device pairing yet. Session expiry requires signing in again; automatic refresh and password reset UI remain future work. Users must be created/invited through Supabase, with public registration disabled for the team demo.

Deploy with `render.yaml` after configuring Supabase and manually committing/pushing these files. `autoDeploy` is disabled to keep publishing under the owner's control. Render supplies the default exact origin through `RENDER_EXTERNAL_URL`; optionally override it using `PUBLIC_ORIGIN` for a custom domain. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and at least one of `OPENROUTER_API_KEY` or `GEMINI_API_KEY`. The hosted dependency versions are pinned in `requirements-hosted.txt`.

The current in-memory demo limiter allows up to 30 chat attempts per user/hour and 150 total/hour per worker process. It resets on restart, so it is not a hard billing cap; maintain one Gunicorn worker as configured and set provider-side spending restrictions. Login attempts are limited by connection address. Add a durable rate limiter before broader public use.

Hosted voice uses browser text-to-speech and optional reviewed browser dictation; support and speech-service availability vary by device. Local Vosk/Piper speech recording, wake-word listening and Ollama are not installed in the free cloud service. The hosted robot simulator explicitly shows simulated states and does not operate hardware. The `mobile/` Expo companion and build profiles are initial Android/iOS groundwork; see its README for setup and signing limits.

Full backend validation after installing hosted dependencies:

```bash
python -m pip install -r requirements-hosted.txt
python -B -m unittest discover -s tests -v
```

The hosted tests mock external Auth, database and AI services. Real Supabase policies must also be exercised with two actual accounts after project provisioning. Browser UI tests with simulated responses are not proof that a live provider or deployed database is configured.

Hosted memory also keeps a separate preferred-name profile. Explicit “my name is …”, “call me …” and “მე მქვია …” statements can update it after a successful response; the name is included independently of the recent chat window. Settings provides an editable preferred-name field. This is a user-stated preference, not voice or identity verification. Clearing the field does not erase past conversation transcripts.

Hosted **Speak message** uses optional browser speech recognition. Its audio processing may use the browser vendor's online speech service; it is not the local Vosk recognizer. It fills the message box for review instead of automatically submitting recognized text. Unsupported browsers and service/permission failures have explicit messages. Logout aborts recognition and rejects late transcript events.

Database policy checks can run without Docker or a cloud project:

```bash
npm ci --prefix tests/database
npm test --prefix tests/database
```

These tests apply the actual SQL migrations to an ephemeral PGlite PostgreSQL engine and exercise authenticated/anonymous roles, cross-account reads and writes, profile upserts and deletion restrictions. The test auth.uid fixture models verified identities; it does not replace live Supabase JWT integration testing.


### Hosted microphone and mobile touch update

Mobile chat uses the page scroll rather than a nested message scroller. Each new page load requires explicit credentials, so an old account cookie cannot restore the workspace while someone types an email.

Microphone service can be automatic (device/browser first) or Gemini cloud transcription. If browser recognition reports its service unavailable, automatic mode can use the authenticated `/api/transcribe` endpoint. Short recordings are processed in memory and sent to Gemini; this endpoint does not archive audio. Transcribed requests use the selected chat provider and existing account memory. Cloud input needs internet and Gemini quota, and pauses during transcription; it is not full-duplex streaming. Recognition quality and speaker interruption should be tested in the demo room.

Android companion 0.2.1 also fixes settings width and applies the touch layout correction to the hosted page. `tests/browser-regression.cjs` simulates browser recognition failure, cloud fallback, wake activation, chat submission, microphone stop, explicit login and mobile layout in an isolated headless browser. It does not record the room microphone.


### Hosted and local demo boundaries

The public website and mobile companion use the hosted cloud-only API: OpenRouter, Gemini, or automatic cloud fallback. They do not load or execute Ollama/local models on Render. A separate `server.py` demo binds only to `127.0.0.1:8765` and can use local models and locally installed speech assets. From the repository, launch it with `../.private/talo-venv/bin/python server.py`; it prints and opens its token-bearing localhost link. Do not publish that token or expose this prototype as a public server.

Hosted settings now open in a dedicated dialog, including microphone service, provider, voice, volume, memory and display preferences. Account startup uses `/api/bootstrap` to verify the session once and fetch history/profile concurrently, instead of three sequential authenticated requests. Responses include a `Server-Timing` app duration for performance diagnosis. This reduces application overhead but cannot remove a hosting cold start, provider queueing or cloud transcription latency.

Cloud dictation distinguishes recording from transcription. Stopping recording finishes transcription; canceling during transcription aborts it. Recognized text stays in the composer until Send. Conversation mode submits recognized, activated requests automatically. Quiet-voice detection uses an adaptive threshold, and the UI reports transcription separately from AI processing.


### Saved chat threads and voice playback

Each sign-in opens a blank conversation. Saved chats appear in the sidebar (a collapsible list on mobile); New chat starts another blank thread. The conversation list and older messages have pagination. Existing unthreaded history is preserved as Earlier conversations. Preferred-name memory remains account-wide, and relevant archived memory can still be included when memory is enabled. Selecting a different answer provider keeps the current thread.

Migration `003_conversations.sql` adds private conversation ownership, a composite owner/thread foreign key, and a compatibility trigger for already-deployed clients. It was applied to the Talo Supabase project; do not rerun it as a new migration. Embedded PostgreSQL tests verify account isolation and reject exchanges attached to another user's chat.

`hosted/playback.js` owns all voice playback and cancellation. It uses native/device voices first and falls back to the authenticated `/api/speak` endpoint when voices are absent or fail. Cloud speech generation uses the verified available Gemini model `gemini-3.8-flash-lite-tts`, overridable with server-side `TALO_TTS_MODEL`. Clips are limited in length and request rate and returned as WAV audio without being archived. This is separate from the answer provider: OpenRouter can write the reply while a device voice or Gemini speaks it. Cloud voice requires Gemini quota. Test voice and Read reply provide explicit playback actions and visible errors.

Speech playback pauses recognition by default to avoid capturing Talo's own voice. Stop speaking interrupts immediately. Experimental voice interruption can be enabled in Settings; use headphones to reduce feedback. The app does not identify speakers or reliably distinguish background TV from the user.

Android 0.2.2 selects native phone speech instead of embedded WebView recording. On the HONOR, native capture/playback start/end checks passed, while browser capture returned NotReadableError (Could not start audio source) despite granted Android permission. The website now distinguishes capture/service/session errors from denied permission. Browser regression tests cover blank sign-in, reopening history, transcription, OpenRouter availability, and Android microphone routing. A separate playback regression exercises actual browser WAV loading/playback and cancellation with no installed device voices.


### Presentation stabilization

The shared interface preserves active chat drafts when browsing saved chats and provides a visible Volume shortcut. Online voice defaults to the male Charon voice. Local demo offers downloaded Ryan for offline English playback; the same laptop-generated audio plays on every connected client. Strict microphone suspension during playback plus a short echo guard prevents self-transcription; barge-in is disabled in this build. Starting conversation mode explicitly opens a 30-second listening window before returning to wake-name standby.

Hosted exchanges, chat threads, and remembered-name profiles were cleared at the owner's request; accounts and provider credentials were preserved. The older local prototype history/facts were also cleared. New demo state uses the ignored `.runtime` directory. Development chat and project materials were not erased.


Presentation follow-up fixes: local request validation rejects malformed JSON, invalid thread IDs and out-of-range pagination without crashing. Name memory is saved only for successful, memory-enabled local exchanges and is excluded when memory is off. Explicit `.env` values override the development machine's private defaults. Cached chats preserve their earlier-message pagination control. Voice fetch/clip timeouts release playback and cancellation now settles pending playback promises. Windows setup waits for Ollama readiness and recognizes existing Python 3.12 launcher installations. Windows execution still needs a real Windows validation.
