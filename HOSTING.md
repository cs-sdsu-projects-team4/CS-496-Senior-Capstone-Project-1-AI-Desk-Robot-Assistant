# Talo hosting and release status

## Current status

The hosted application is implemented locally but is **not deployed**. The assistant has not staged, committed or pushed any code. The free Supabase organization **Talo Capstone** exists. Its new-project form is prepared with project name **Talo**, awaiting the owner's database password. Render's new-service form is prepared for the correct capstone repository, Python 3, Frankfurt and **$0/month Free** compute, with the build/start commands and `/healthz`. These are unsaved forms, not running hosting resources.

The connected HONOR has the final ARM64 Android companion installed and launch-tested. Its APK signature and minimal-permission manifest are verified. It currently opens website setup because no real hosted Talo address exists. The artifact is outside Git at `../.private/builds/Talo-companion-arm64-test.apk`; it uses a debug certificate for capstone testing, despite being built in release mode. It includes its JavaScript bundle and does not need Metro. It is not an app-store release.

## Architecture

- **Render:** Flask API plus responsive hosted frontend, served through Gunicorn using `wsgi.py` and `render.yaml`.
- **Supabase Auth:** individual invited accounts, with each protected API call verified server-side. The access token is in a Secure/HttpOnly/SameSite cookie restricted to `/api`. POST requests require the exact configured origin. Session expiry currently requires signing in again.
- **Supabase Postgres:** private exchanges and preferred names. Requests carry the actual user's token and a publishable key; no service-role key is used. Both the backend and row-level security enforce ownership. No private history is stored on Render's temporary filesystem.
- **Cloud AI:** automatic routing tries OpenRouter free, then Gemini when configured. Explicit provider selection uses that provider. Cloud mode does not pretend a laptop's local Ollama server is available to Render.
- **Local deployment:** existing `server.py`, Vosk/Piper and Ollama remain separate. The hosted frontend offers browser text-to-speech and optional browser dictation, which may use a network speech service. Offline speech and wake-name conversation mode are not installed in the hosted service.
- **Mobile:** Expo SDK 58 / React Native companion displaying the trusted Talo HTTPS origin. Setup accepts that origin at runtime. Navigation is restricted to it. The initial native companion does not request microphone, camera, location, storage, vibration or overlay permissions; network access is required.
- **Robot:** clearly labeled simulator states are implemented. Physical pairing, device credentials, motors and real hardware telemetry remain unimplemented.

## Implemented behavior

The hosted UI has English/Georgian controls, system/light/dark themes, account-scoped history, provider selection, voice selection/volume, explicit consent for cloud context and archiving, and a simulator. Only successful question/answer exchanges are archived. The latest 20 are displayed and the latest five are sent as context; older exchanges remain stored.

A separate preferred-name profile is included independently of that recent context. Explicit “my name is…”, “call me…” and “მე მქვია…” statements can save a name after a reply; settings lets the user correct it. This is a stated preference, not proof of identity. Clearing the profile name does not remove old transcripts.

Browser dictation fills the composer for review and never automatically sends it. It reports unsupported browsers and network/permission failures. Logout aborts dictation, clears the visible messages and rejects late speech results. Speech accuracy and actual hosted microphone behavior still require a person testing the target browser.

The current single-process limiter allows 30 chat attempts/user/hour and 150 total/hour; it resets on restart and is not a hard billing cap. Keep the configured single worker for the demo and maintain provider-side spending controls. Broader use needs a durable limiter.

## Verification completed

- 19 Python backend tests pass, including authorization failures, cross-origin rejection, account-scoped history/profile writes, secure cookies, provider routing and persistent-name context.
- The actual SQL migrations pass cross-account reads/writes, profile upsert isolation, anonymous-access rejection and deletion restrictions in ephemeral PGlite PostgreSQL. Its auth.uid fixture models verified identities; live Supabase JWT/project integration remains untested.
- Browser UI checks with mocked HTTP services and a simulated recognizer pass for themes, language, consent, profile editing, dictation review and cancellation on logout. Phone/desktop widths have no horizontal overflow.
- The hosted login layout was inspected in Brave on the actual HONOR phone.
- A real OpenRouter **free** API request using the saved project key returned the correct answer to 9 × 20. No personal history was sent or saved by that check. Gemini was not live-tested in this pass.
- Mobile TypeScript, lint and all 20 Expo Doctor checks pass. Native fingerprint generation passes; npm audit reports zero known vulnerabilities after a scoped minimatch override.
- Android release-mode compilation, signature verification, installation and launch succeed. The setup keyboard layout and rejection of HTTP origins were tested on the actual phone.
- The latest iOS JavaScript bundle exports. The manual iOS workflow passes actionlint. No native iOS build or signing workflow has run.

## Remaining deployment steps

1. **Owner enters a new database password** in the open Supabase form and creates the free Talo project. New credential entry requires the owner; do not put the password in chat.
2. Apply `migrations/001_hosted_history.sql`, then `migrations/002_hosted_profile.sql`, in that new project's SQL editor. Do not use the blood-donation database. Public registration should be disabled for this invited-team demo. Create/invite the team's users using Supabase Authentication.
3. Configure Render with `PUBLIC_ORIGIN`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and at least one provider key from `hosted.env.example`. Provider keys belong only in runtime secrets. Use the actual assigned HTTPS origin, not a guessed URL.
4. **Owner reviews and runs the Git commands** in COMMIT_PREPARATION.md. The existing GitHub revision lacks these new hosting entrypoints until that push. Deploying before it will fail. Automatic deployment is off in both the Blueprint and the prepared dashboard form.
5. Deploy on Free. Verify `/healthz`, actual login and provider requests, persisted history after reload, and isolation between two real users. Exercise the real Supabase API with another user's ID, not just the frontend.
6. Enter the resulting HTTPS origin in the Android companion and test login cookies, logout/expiry and browser voice behavior in the WebView. Only then present it as an end-to-end hosted demo.

## iOS artifacts

`.github/workflows/build-ios-artifact.yml` is manually triggered and can produce either an iOS Simulator app or `Talo-UNSIGNED.ipa`. It is not an installable signed iPhone release. Proper device distribution requires signing and provisioning. The workflow has not been pushed or run; running it can consume the repository's Actions quota. See mobile/README.md.

## Free-tier constraints

Render's free web service sleeps after 15 minutes idle and can take roughly a minute to wake. Its local files are ephemeral, and free Render Postgres expires after 30 days. We therefore use external Supabase storage for this design. Supabase quotas, pauses and email restrictions must be checked before inviting the team. Free hosting does not include unlimited AI inference, and no provider promises to retain its free plan forever.

Sources: https://render.com/docs/free, https://supabase.com/pricing, https://supabase.com/docs/guides/auth

## What we reused from the previous project

Inspected the supplied CS-532 Blood Donation Platform ZIP without running or changing its deployment. Evidence: `render.yaml`, `docs/deploy-render.md`, backend Docker/entrypoint/config/auth code and frontend token storage.

It defines a React/TypeScript/Vite Render static site, a separate Dockerized Go API, PostgreSQL/PostGIS, SQL migrations, Argon2id password hashes and JWT sessions. The live frontend calls `https://blood-donation-api-486w.onrender.com/api`; its actual database plan cannot be determined from that public asset. It does not use Supabase Auth in the inspected configuration.

We reuse the frontend/API/database separation, environment secrets, health check and GitHub deployment approach while retaining Talo's Python integrations. Its clinic/donor roles and databases are not reused. Its approximately 90-day free-database advice is outdated; migrations restore schema, not deleted user data. Its SMTP-on-port-587 guidance also conflicts with the current free Render outbound-port restriction. The prior iOS workflow explicitly disables code signing, so its IPA packaging does not establish direct iPhone installability.
