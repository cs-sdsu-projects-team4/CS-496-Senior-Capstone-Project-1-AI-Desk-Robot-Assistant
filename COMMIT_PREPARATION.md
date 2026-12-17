# Commit and demo preparation

This directory is the Git working copy. The project owner reviews, commits and pushes changes. Credit the people who actually contributed to each commit; GitHub co-author trailers are not an invitation or a substitute for repository access.

Before sharing the demo, test wake-name recognition, interruption, voice playback and mobile layout on the actual devices and in the intended room. Name recognition and general web search are experimental, and the current local speech recognizer is English-only. Review the Georgian text with a fluent speaker. The local model can make mistakes, and the search service can be unavailable.

Keep API keys, conversation archives, local databases, models, virtual environments, recordings and personal files out of Git. Review the staged changes before committing. The local archive is intentionally separate from the code; clearing browser context does not delete the archive.

## Hosting plan for later

The existing server is a local prototype, not an account-based public service. Do not expose it to the internet as-is: its localhost binding and shared access token do not provide individual accounts, authorization or protection against abuse. A private GitHub repository also does not make a deployed website private.

A reasonable next step is a small hosted web service plus managed authentication and persistent storage, with one explicitly designated administrator and individual accounts for team members. Agree on what conversation history is private or shared before implementing that feature. Store provider keys as server-side secrets, use HTTPS, restrict access and set rate and spending limits. Cloud-hosted local-model or speech services need their own compatible runtime, memory and disk; a model running on the robot is not automatically available to the hosted server. Plan an authenticated robot-to-server connection separately.

Render has a free web-service tier that sleeps after inactivity and loses local files on restart or deployment, so SQLite there is not durable storage. Its free Postgres has a limited lifetime. Supabase can provide authentication and a database, but check its current free-tier limits and email delivery restrictions before choosing it. Hosting will also require binding to the provider's assigned port and network interface after authentication and security are implemented. Free tiers and quotas can change; verify current terms before setup.

References: https://render.com/docs/free, https://render.com/docs/web-services, https://supabase.com/docs/guides/auth/auth-smtp

## Hosted demo and mobile companion changes

The hosted app now has its own Flask/Gunicorn entrypoint, Supabase authentication integration, private history migration, responsive English/Georgian UI, themes, browser spoken replies and a labeled robot simulator. It does not replace the local speech/model runtime. The Expo companion has Android APK and iOS build profiles; both native JavaScript bundles export. Real cloud account/provider integration remains blocked on project provisioning. A debug-signed Android companion APK has been built and installed on the connected phone; its setup screen accepts the future hosted HTTPS address. A manual iOS build workflow is prepared but has not run. See HOSTING.md and mobile/README.md.

Review and stage all new files so deployment entrypoints are not missed:

```bash
cd "$HOME/Documents/Capstone/Talo-commit"
git status --short
git diff --check
git diff
# Review untracked source too before staging; git diff alone does not show it.
git add -A
git diff --cached --check
git diff --cached --stat
git diff --cached
```

After reviewing the staged code, the owner can commit and push. Use the co-author trailers below for teammates who contributed to this change; repository collaborator access already exists independently of these credits.

```bash
git commit -m "Rehearse and stabilize the offline Talo demo" \
  -m "Co-authored-by: Beka Kutsurua <110105024+Beka-Kutsurua@users.noreply.github.com>
Co-authored-by: rafo-77 <156901424+rafo-77@users.noreply.github.com>
Co-authored-by: Abajyan1234 <210424311+Abajyan1234@users.noreply.github.com>
Co-authored-by: nshengelaia <211203136+nshengelaia@users.noreply.github.com>" &&
git push origin main
```

Pushing does not by itself provision Supabase or provide environment secrets. Complete the remaining HOSTING.md steps before presenting a live hosted demo. The assistant has not run the staging, commit or push commands above.

Latest validation: 19 Python tests, embedded PostgreSQL ownership-policy tests, mobile TypeScript/lint, 20 Expo Doctor checks, Android native compilation/install/launch and iOS JavaScript export passed. The manual iOS workflow passed actionlint but has not run on macOS. One real OpenRouter free request returned 180 for 9 × 20. Native HTTPS validation and the keyboard layout were checked on the HONOR. Hosting still awaits database provisioning and the owner's manual push.

Hosting is now live at https://talo-assistant.onrender.com from the owner-pushed 9ab5fed revision. Supabase migrations and private registration are configured. Remaining changes document the real deployment and add an optional Render-origin fallback. A first app account must still be created in the prepared Supabase form; its email/password are distinct from the database credentials.

## Speech restoration update

The uncommitted speech update restores hosted conversation controls with wake-name variants, a 30-second follow-up window, spoken hang-up and immediate playback cancellation. Saved chats default to Talo's account-owned database and remain available across provider switches; turning memory off keeps context only in the current session. The Android 0.2.0 companion adds native recognition/playback and microphone permission. Hosted source updates require an owner push and subsequent Render deployment; building the APK alone does not update the website. Real-device wake accuracy and echo interruption remain to be checked.


## Touch, sign-in and speech-service regression fixes

This update removes nested chat scrolling on touch screens and constrains settings widths. Every new page load clears the previous session cookie and requires explicit credentials; there is no background session restore while typing. The microphone selector offers device/browser recognition with Gemini audio fallback, or direct cloud transcription. The protected transcription endpoint bounds request size/rate and never archives audio. Cloud input pauses during transcription and depends on provider availability. Native 0.2.1 includes the touch layout patch and handles microphone permission dialogs without canceling the pending recognition request.

Browser regression check (install playwright-core separately, or point TALO_PLAYWRIGHT_MODULE at an existing installation): `node tests/browser-regression.cjs`. It uses a separate headless Brave instance and simulated microphone events; it does not access your browser profile or room microphone. A separate real Gemini test successfully transcribed a synthetic test recording. Actual room wake recognition still needs a spoken device test.


Latest hosted cleanup: all configuration is behind Settings; provider options remain cloud-only. A bootstrap endpoint reduces account startup to one authenticated application request with concurrent history/profile reads. Warm production health was measured at approximately 0.12 seconds; one direct synthetic text request took about 2.1 seconds through OpenRouter and 4.0 through Gemini. These are single warm measurements, not latency guarantees or measurements of the full speech flow. Render free cold starts and cloud transcription remain separate sources of delay. No hosting plan upgrade or platform migration has been performed.

Voice-flow follow-up: cloud Stop now finishes a recording for transcription instead of discarding it; Cancel aborts an in-progress transcription. Dictation confirms recognized text without submitting it. Conversation mode shows transcription as a separate phase, and quiet synthetic audio is covered by the browser regression. These hosted source changes still require the owner push and deployment.


## Saved chats and speech playback release

New sign-ins start blank; history is navigable by account-owned threads with pagination. Existing exchanges were preserved by migration 003, which is already applied in Talo Supabase (zero unassigned exchanges verified). A compatibility trigger keeps the currently deployed server working before the source deployment. Do not rerun the migration.

Android 0.2.2 forces native speech routing and permits inline audio. The phone native capture and TTS start/end checks passed. Its WebView capture failure was reproduced as NotReadableError, distinct from permission denial. The desktop browser reported zero installed voices. The new shared playback controller uses device/native voices or authenticated Gemini WAV fallback and reports failures. Microphone capture pauses during playback by default; optional voice interruption remains experimental. No speaker identification is implemented.

Validation: 26 hosted Python tests, account/thread ownership PostgreSQL tests, isolated browser conversation/history tests, browser WAV playback/Stop/error tests, mobile TypeScript/lint and 20 Expo Doctor checks passed. Real Gemini voice generation returned valid WAV audio. Hosted code still needs the owner's commit/push and deployment. The assistant has not committed or pushed.


## Windows / LAN presentation release

Adds `Start Demo.cmd`, `Setup-Demo.ps1`, `local_demo.py`, `requirements-demo.txt` and `LOCAL_DEMO.md`. Shared UI supports local Ollama, SQLite accounts paired by a terminal code, private chat threads, offline Ryan playback and English Vosk transcription. Android 0.3.0 selects hosted or private-LAN HTTP destinations. A generated-manifest plugin permits cleartext LAN traffic while WebView navigation rejects public HTTP. Test on trusted private Wi-Fi only.

Real Linux checks: Qwen2.5 1.5B answered a math question (~5 seconds cold), Ryan synthesized WAV audio, and offline Vosk transcribed a synthetic recording (it misheard the name Talo as hello, so wake recognition is not guaranteed). Starting conversation mode waits for the wake name before opening its active window. Windows setup is prepared but has not run on Windows. Details and limitations are in LOCAL_DEMO.md. No commits or pushes were made by the assistant.


Follow-up robustness checks: eight local API tests, 26 hosted backend tests, browser chat/draft/history regression and browser playback/cancellation/timeout/echo regression pass. Additional fixes cover Unicode pairing failures, malformed request bodies, invalid IDs/offsets, local name persistence and memory-off behavior, saved-chat pagination restoration, cloud voice deadlines and pending-playback cancellation. Windows startup checks Python availability and waits for Ollama. Windows execution is still unverified on actual Windows.

The follow-up demo pass also verified chat switching while the archive request is slow, fails, or is canceled. Android showed the corrected Settings layout, received a real Ollama answer over Wi-Fi, and started playback with Ryan. The browser completed the same local answer and WAV playback flow. Windows dependency resolution succeeded for 64-bit Python 3.12. Running Start Demo.cmd on Windows remains the outstanding platform check.

The offline rehearsal completed through the CLI and through a browser using a prerecorded microphone input. Both reached the real Vosk, Ollama and Ryan playback paths. The new Windows launcher switches run the same rehearsal (-Check) or start the cloud-disabled demo (-Offline). The PowerShell script parsed successfully with Microsoft's PowerShell parser on Linux. Windows installation and live phone speech in the presentation room remain unverified.

## Windows follow-up

On one Windows laptop, a fresh project folder created its Python environment and downloaded the speech assets; the offline rehearsal and repeat launch passed using already-installed Python, Ollama and the local model. Android 0.3.0 connected over Wi-Fi, accepted a spoken wake phrase and follow-up, returned to standby and ignored speech without the name, and stopped on a spoken hang-up. One wake attempt was missed; recognition remains dependent on the room and phone speech service. Ryan playback started on the phone. The room and a completely clean Windows machine still need a final rehearsal.

Typed replies are silent by default; the user can enable them in Settings. Conversation mode remains opt-in and speaks its own replies. A duplicate Windows launch now reports the occupied port instead of showing a misleading pairing code. An empty cloud reply now falls through to the next provider.

A fresh ARM64 Android 0.3.0 release-mode APK was built on Windows, verified with the existing debug signing certificate and installed as an update without uninstalling. The installed APK hash matched the built file. The rebuilt app connected to the Windows laptop and recognized a standalone “Hey Talo” as “hey Taylor”; some longer synthetic-voice attempts missed the name. The APK loads the shared web interface from the chosen server, which must be updated separately.

Android 0.3.1 forwards the phone speech service's speech-start event, allowing follow-ups begun within the active window to finish after its deadline. Its APK was built and signature-verified on Windows and installed as an update. Type checking and lint pass. On the phone, a wake phrase and a longer follow-up produced replies; one other wake attempt was missed. The exact 30-second boundary was tested by the voice-state unit test but was not precisely measured on the phone.
