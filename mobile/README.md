# Talo mobile companion

Expo SDK 58 / React Native companion for Android and iOS. It renders the configured hosted Talo website in a restricted WebView. Account verification, saved history and AI provider secrets remain on the backend. Version 0.2.0 includes native speech recognition and playback; local AI still runs separately on a compatible device.

Set the public website origin before exporting/building:

```bash
export EXPO_PUBLIC_TALO_URL=https://YOUR-TALO-SERVICE.onrender.com
npm ci
npx expo start
```

Only an HTTPS origin is accepted, without credentials, query, fragment or path. There is no guessed deployment URL. Without configuration, the app displays an HTTPS-address setup screen. Navigation outside that origin is blocked. Provider keys must never be embedded in the application.

## Validation

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## Build profiles

`eas.json` prepares an Android APK profile, an iOS Simulator profile, and a production profile. Expo account/project configuration is still required before cloud builds:

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios --profile ios-simulator
```

An iOS Simulator build is not an installable iPhone IPA. A signed iPhone build needs the appropriate Apple signing credentials and device provisioning; App Store/TestFlight distribution requires the applicable Apple Developer membership. This Linux machine cannot perform a local Xcode build. No Apple signing credentials, Apple account or paid build service has been configured. No universal installable IPA has been produced.

Real device testing must cover login cookies, session expiry, keyboard resizing, safe areas and browser voice support inside WebView. Version 0.2.0 requests microphone permission and bridges speech to the hosted conversation controls. The local application remains available for offline speech.

Sources: https://docs.expo.dev/versions/v58.0.0/sdk/webview/ and https://docs.expo.dev/build/setup/

Dependency note: a scoped npm override updates `@expo/fingerprint`'s `minimatch` dependency to 11.0.13 to address reported moderate advisories without downgrading Expo. Re-run fingerprint generation, Expo Doctor and the full native bundle exports when updating this override.

## Local Android test build

The first local release-mode build succeeded on this machine using the existing JDK 17 (the default Java 21 installation was a runtime only). Gradle downloaded the required Android SDK 37 components using the already accepted SDK license. This uses the generated Expo debug signing key for capstone testing, not a store signing identity.

```bash
npx expo prebuild --platform android --no-install
cd android
JAVA_HOME=/usr/lib/jvm/java-17-openjdk ANDROID_HOME="$HOME/Android/Sdk" \
  ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon --max-workers=2
```

The setup screen now accepts a trusted team's HTTPS website address at runtime. It keeps the address for the current app session; a compiled `EXPO_PUBLIC_TALO_URL` can still provide the default. Entering an address does not provision hosting or bypass account login. The native wrapper has not implemented offline chat or a native microphone bridge.

A manually triggered iOS workflow is included at `.github/workflows/build-ios-artifact.yml`. Its simulator archive needs a compatible Mac simulator. Its optional `Talo-UNSIGNED.ipa` is a build artifact for subsequent signing, not an immediately installable iPhone release. The workflow has not been run.

The ARM64 test APK was installed successfully on the connected HONOR device and launched without Metro. It is debug-signed despite being compiled in release mode. The source and APK contain no provider credentials or Supabase secret. It currently opens setup because the real Talo hosting project has not yet been provisioned.

The native setup screen was checked on the actual phone. It validates HTTPS origins, offers a keyboard Go action, and scrolls to keep setup controls reachable when the keyboard is open. The default address is https://talo-assistant.onrender.com; a custom address applies to the current session. A successful native launch is not proof that a future cloud login, WebView voice service or robot connection has been tested.

Final artifact: `../.private/builds/Talo-companion-arm64-test.apk` relative to the repository root, with a sibling SHA-256 file. The final merged Android manifest has INTERNET access plus Android's app-private receiver permission, with unused storage/overlay/vibration permissions removed. APK signature verification and on-phone installation passed. Provider keys are not included.


### Companion 0.2.0 speech update

The Android companion bridges the trusted Talo HTTPS page to native speech recognition and text-to-speech. It requests microphone permission and stops capture/playback when backgrounded. Audio recordings are not retained. Recognition availability and network requirements depend on the installed speech service. New conversation controls require deployment of the matching hosted source.

After installing this APK with USB debugging authorized:

```bash
"$HOME/Android/Sdk/platform-tools/adb" shell pm grant org.talo.capstone android.permission.RECORD_AUDIO
```

For Brave, separately allow microphone access in Talo site permissions. Start conversation mode explicitly. Wake accuracy and echo interruption still need real room/device testing.


### Companion 0.2.1 touch fix

On phones, chat messages flow in the page instead of trapping swipes in a second scrolling region. Settings controls can shrink to the available width. The native bridge also applies these layout fixes to the currently deployed page. A microphone permission dialog no longer resets the pending native recognition request as though the app had been intentionally backgrounded.

The matching hosted update requires explicit sign-in on every page load and adds a microphone service selector. Automatic mode tries device/browser recognition and falls back to Gemini when the speech service is unavailable. Cloud mode can also be selected directly. Only the transcribed text enters chat; the transcription endpoint does not archive recordings. Cloud input pauses while transcribing, needs internet and Gemini quota, and is not a full-duplex streaming voice service.


### Companion 0.2.2 native voice routing

The companion selects native phone speech and disables the browser-only cloud microphone option. The HONOR WebView could not start its audio source even with RECORD_AUDIO granted; the native speech service successfully started/stopped and native TTS reported start/end. Inline media playback is enabled for hosted fallback audio. Remote WebView debugging is off by default; a temporary diagnostic build was used for these checks. Native speech may still use the phone vendor's online recognition service; it is not a guarantee of offline recognition.

The matching hosted update adds a fresh thread on sign-in, private saved-chat navigation, visible Test voice / Read reply actions, and browser cloud TTS fallback. It requires the owner's source push and deployment; replacing the APK alone does not deploy those changes.


### Companion 0.3.0 presentation destinations

Startup offers Hosted website or a private-LAN laptop address. Run Start Demo.cmd on Windows, then enter the printed http://private-IP:8766 address and pair using the terminal code. A config plugin generates Android's cleartext-traffic permission; App.tsx restricts HTTP destinations to private IPv4/localhost addresses and navigation to the selected origin. Both modes share hosted/ UI assets and native phone speech. Browser-only cloud audio capture stays disabled inside the companion. Local and hosted history are separate. See LOCAL_DEMO.md for setup and verified limits.
