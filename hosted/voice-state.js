/* Shared, clock-testable wake-name and follow-up policy. No microphone access. */
(function (root) {
  "use strict";
  function clean(text) {
    return text
      .toLowerCase().replace(/[’‘]/g, "\'")
      .replace(/[.,!?;:]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  class TaloVoiceState {
    constructor() {
      this.enabled = false;
      this.until = 0;
    }
    start() {
      this.enabled = true;
      this.until = 0;
    }
    stop() {
      this.enabled = false;
      this.until = 0;
    }
    finish() {
      this.until = 0;
    }
    extend(now = Date.now()) {
      if (this.enabled) this.until = now + 30000;
    }
    active(now = Date.now()) {
      return this.enabled && now < this.until;
    }
    receive(input, now = Date.now(), beganActive = false) {
      if (!this.enabled) return { type: "ignore" };
      let text = input.trim();
      const wake = text.match(
        /^(?:(?:hey|hi|hello|okay|ok)\s+)?(?:talo|tallo|tallow|tailo|taylor|tello|tolo|tala|ტალო|თალო)(?=$|[\s,.!?])[\s,.!?]*(.*)$/i,
      );
      if (wake) text = wake[1].trim();
      const command = clean(text);
      if (
        /^(?:(?:please|okay|ok) )?(?:hang up|end (?:the )?(?:call|conversation)|stop (?:the )?conversation|go to sleep|გათიშე|საუბრის დასრულება)(?: please)?$/.test(
          command,
        )
      ) {
        this.stop();
        return { type: "hangup" };
      }
      if (!wake && !this.active(now) && !beganActive) return { type: "ignore" };
      if (
        /^(?:bye|goodbye|i'?m done(?: with you)?|i am done|that'?s all|ნახვამდის)$/.test(
          command,
        )
      ) {
        this.finish();
        return { type: "finish" };
      }
      this.extend(now);
      if (/^(?:stop|stop talking|be quiet|გაჩერდი)$/.test(command))
        return { type: "interrupt" };
      return text ? { type: "message", text } : { type: "wake" };
    }
  }
  root.TaloVoiceState = TaloVoiceState;
  if (typeof module !== "undefined") module.exports = { TaloVoiceState, clean };
})(typeof window === "undefined" ? globalThis : window);
