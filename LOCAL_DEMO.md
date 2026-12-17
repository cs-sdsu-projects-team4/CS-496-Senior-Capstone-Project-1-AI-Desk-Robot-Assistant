# Talo presentation demo

## Windows laptop

Clone/download the repository, open its folder, and double-click **Start Demo.cmd** (or run `& ".\Start Demo.cmd"` in PowerShell). Requires Windows with winget (App Installer). The first setup needs internet and downloads Python 3.12, Ollama, Qwen2.5 1.5B (~1 GB), FFmpeg, Piper/Ryan voice and the English Vosk speech model. Later launches reuse the downloaded dependencies. Talo preloads Ollama after launch and keeps the model loaded for 15 minutes after use. Setup stops on errors rather than pretending success. Setup and repeat launch have been exercised on one Windows laptop; a fully clean install on other machines remains unverified.

Allow Python through Windows Firewall for **Private networks** when prompted. Keep the terminal open. It prints a pairing code and addresses:

The launcher runs the current files in this folder, so code updates are used on the next launch. It does not download repository changes for you. If port 8766 is already in use, close the other Talo window before starting another copy.

- Laptop: http://localhost:8766
- Android on the same Wi-Fi: http://YOUR-LAPTOP-PRIVATE-IP:8766

Use any demo email and the printed pairing code as the password. There is no Supabase/cloud-account dependency for local login or history. Different email labels have separate local histories. New logins begin blank; saved conversations remain in the sidebar. In Settings, select **Local AI · Ollama** to test the local model. Automatic tries configured cloud providers first, then Ollama. Cloud keys are optional: put them in an ignored `.env` file using the names OPENROUTER_API_KEY and GEMINI_API_KEY. Never commit that file.

Run the rehearsal and then start the presentation server from the repository in PowerShell:

```powershell
& ".\Start Demo.cmd" -Check
& ".\Start Demo.cmd" -Offline
```

The first command runs pairing, offline playback, English transcription, a local model question and chat reopening using generated audio and a temporary database. The second starts the demo with cloud providers disabled. In the laptop browser press **Start conversation** and ask “Talo, what is nine times nine?” The expected reply is 81, spoken by Ryan. If the room microphone misses the question, type it in the same chat. For the phone portion, use the printed Wi-Fi address and show the same local assistant from Android. If the venue Wi-Fi isolates devices, the laptop browser still works at localhost.

For a more deliberate voice demonstration, say “Hey Talo,” wait for the acknowledgement or active-listening status, and then ask your question. The phone's speech service can miss or mishear the name; check the **Heard** text and try again. Recognition may need the phone's online speech service even when the laptop model is offline.

## Android

Companion 0.3.0 opens a destination chooser: Hosted website or a local laptop URL. For LAN mode, enter the private address printed by the server and connect. Private Wi-Fi HTTP is accepted by the companion; arbitrary public HTTP addresses are rejected. Use a trusted private network, and do not forward the port to the internet. Native phone speech works independently of browser secure-context restrictions, but the phone's speech service may itself require internet. A normal phone browser on HTTP can type/chat; its microphone may be blocked. Laptop localhost supports browser microphone capture.

## Voices and interruptions

Online clients default to **Charon**, the same male Gemini voice, with volume available through the visible Volume button. Local demo also offers **Ryan**, a downloaded male offline voice served by the laptop, identical on the laptop and connected Android. Ryan is English-only and differs from Charon; exact offline/cloud voice identity is not promised. For fully offline testing select Ryan explicitly. Gemini voice and transcription require provider quota.

The microphone pauses during speech and briefly afterward to prevent the assistant hearing its own replies. Use **Stop speaking** to interrupt; hands-free barge-in is disabled for this presentation build. Background TV is not speaker-identified: turn conversation mode off when not addressing Talo.

Typed replies are silent by default. In Settings, enable **Speak replies to typed messages** to hear them automatically, or use **Read reply** for a single response. Conversation mode starts only when its button is pressed and speaks its replies independently of that checkbox.

## Linux development

Create a virtual environment, install `requirements-demo.txt`, install FFmpeg and Ollama, and download the same model/voice/Vosk assets. Run `python local_demo.py`. Runtime assets/history are ignored under `.runtime/`. The older `server.py` remains a separate localhost-only prototype.

Ryan attribution: rhasspy/piper-voices `en_US-ryan-low`, RyanSpeech dataset, CC BY-NC-SA 4.0. Model card is downloaded beside the voice. This setup is for the noncommercial capstone demo.

## Boundaries

First-time installation requires internet. Fully offline answers and playback work after assets are downloaded; English offline transcription uses Vosk/FFmpeg on the laptop. Georgian offline speech is not supplied. The local model can make mistakes and can take several seconds, especially on first load. The robot connection remains simulated. Local server state is independent of hosted state.
