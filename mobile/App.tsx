import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { WebView } from "react-native-webview";
import { nativeVoiceScript, useNativeVoice } from "./NativeVoice";

// Public website URL only. Never put provider keys or account passwords here.
const configuredUrl = process.env.EXPO_PUBLIC_TALO_URL || "https://talo-assistant.onrender.com";
function validUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const privateHost = /^(?:localhost|127\.0\.0\.1|10\.(?:\d{1,3}\.){2}\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/.test(url.hostname);
    return (url.protocol === "https:" || (url.protocol === "http:" && privateHost)) &&
      !url.username &&
      !url.password &&
      !url.hash &&
      !url.search &&
      url.pathname === "/"
      ? url.origin
      : null;
  } catch {
    return null;
  }
}
export default function App() {
  const [failed, setFailed] = useState(false);
  const [origin, setOrigin] = useState<string | null>(null);
  const [entry, setEntry] = useState("");
  const [setupError, setSetupError] = useState(false);
  const web = useRef<WebView<object>>(null);
  const voice = useNativeVoice(origin, web);
  function connect() {
    const value = validUrl(entry.trim());
    if (value) {
      setOrigin(value);
      setFailed(false);
      setSetupError(false);
    } else setSetupError(true);
  }
  if (!origin)
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="light" />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={styles.setupContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            <Text style={styles.title}>Talo</Text>
            <Pressable accessibilityRole="button" style={styles.button} onPress={()=>{setEntry(configuredUrl);setOrigin(validUrl(configuredUrl));setFailed(false);}}><Text>Hosted website / ონლაინ ვებსაიტი</Text></Pressable>
            <Text style={styles.text}>Local laptop / ლოკალური ლეპტოპი · same Wi-Fi</Text>
            <Text style={styles.text}>
              Enter the laptop address printed by Start Demo.cmd, such as http://192.168.1.10:8766. Use the pairing code shown on the laptop as your password.
            </Text>
            <Text style={styles.text}>
              მიუთითე იმავე Wi-Fi ქსელში ჩართული ლეპტოპის მისამართი. შესასვლელად გამოიყენე ლეპტოპზე ნაჩვენები დაწყვილების კოდი.
            </Text>
            <TextInput
              accessibilityLabel="Talo HTTPS website / ტალოს HTTPS მისამართი"
              value={entry}
              onChangeText={setEntry}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              onSubmitEditing={connect}
              placeholder="http://192.168.1.10:8766"
              placeholderTextColor="#a69ab9"
              style={styles.input}
            />
            {setupError && (
              <Text style={styles.text}>
                Enter HTTPS or a private Wi-Fi HTTP address, without a path. /
                მიუთითე HTTPS ან კერძო Wi-Fi ქსელის HTTP მისამართი, ბილიკის გარეშე.
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              style={styles.button}
              onPress={connect}
            >
              <Text>Connect to laptop / ლეპტოპთან დაკავშირება</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.toolbar}>
        <Text style={styles.text}>Talo</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOrigin(null)}
          style={styles.setup}
        >
          <Text style={styles.text}>Setup / გამართვა</Text>
        </Pressable>
      </View>
      {failed ? (
        <View style={styles.notice}>
          <Text style={styles.title}>Talo is unavailable</Text>
          <Text style={styles.text}>
            Check your internet connection. Free hosting may take a minute to
            wake up.
          </Text>
          <Text style={styles.text}>
            შეამოწმე ინტერნეტი. უფასო ჰოსტინგის ჩართვას შესაძლოა დაახლოებით ერთი
            წუთი დასჭირდეს.
          </Text>
          <Pressable
            accessibilityRole="button"
            style={styles.button}
            onPress={() => setFailed(false)}
          >
            <Text>Retry / ხელახლა ცდა</Text>
          </Pressable>
        </View>
      ) : (
        <WebView<object>
          ref={web}
          webviewDebuggingEnabled={process.env.EXPO_PUBLIC_TALO_DIAGNOSTICS === "1"}
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          injectedJavaScriptBeforeContentLoaded={nativeVoiceScript}
          injectedJavaScriptBeforeContentLoadedForMainFrameOnly
          onMessage={voice.onMessage}
          onLoadStart={voice.reset}
          onLoadEnd={() => web.current?.injectJavaScript(nativeVoiceScript)}
          source={{ uri: origin + "/" }}
          originWhitelist={[origin]}
          startInLoadingState
          renderLoading={() => (
            <ActivityIndicator style={styles.loading} color="#ac96ed" />
          )}
          onShouldStartLoadWithRequest={(request) => {
            try {
              return new URL(request.url).origin === origin;
            } catch {
              return false;
            }
          }}
          onError={() => setFailed(true)}
          onHttpError={(event) => {
            if (event.nativeEvent.statusCode >= 500) setFailed(true);
          }}
          javaScriptEnabled
          domStorageEnabled
          allowFileAccess={false}
          mixedContentMode="never"
          thirdPartyCookiesEnabled={false}
          sharedCookiesEnabled={false}
          setSupportMultipleWindows={false}
          allowsBackForwardNavigationGestures
          style={styles.web}
        />
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#181628" },
  web: { flex: 1, backgroundColor: "#181628" },
  notice: { flex: 1, justifyContent: "center", padding: 28, gap: 18 },
  title: { fontSize: 28, fontWeight: "700", color: "#f4efff" },
  text: { fontSize: 16, lineHeight: 25, color: "#d0c5e4" },
  button: {
    backgroundColor: "#ac96ed",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  flex: { flex: 1 },
  setupContent: { flexGrow: 1, justifyContent: "center", padding: 28, gap: 18 },
  input: {
    borderWidth: 1,
    borderColor: "#8b79ac",
    borderRadius: 12,
    padding: 14,
    color: "#f4efff",
    fontSize: 16,
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 24,
  },
  setup: { padding: 12, minHeight: 44 },
  loading: { position: "absolute", top: "50%", left: "50%" },
});
