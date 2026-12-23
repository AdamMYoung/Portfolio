import type { PostHog } from "posthog-js";

/** GDPR: analytics is off until the visitor says yes. PostHog isn't even
 *  downloaded until then — it's a dynamic import behind consent, so visitors
 *  who haven't answered (or said no) never fetch it, and it stays out of the
 *  initial bundle for everyone. A refusal is remembered without setting any
 *  of PostHog's own cookies. */
export type Consent = "granted" | "denied";

const KEY = "ay-analytics-consent";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

let client: Promise<PostHog> | null = null;

/** Loads and initialises PostHog, opted in. Only ever called with consent. */
function load(): Promise<PostHog> | null {
  if (!token) return null;
  client ??= import("posthog-js").then(({ default: posthog }) => {
    posthog.init(token, {
      api_host: "/ingest",
      ui_host: host,
      defaults: "2026-01-30",
      debug: process.env.NODE_ENV === "development",
      persistence: "localStorage+cookie",
      capture_exceptions: true,
      // Replay would film visitors; nothing here uses it, whatever the project says.
      disable_session_recording: true,
      // Flags are unused here; skip the /flags round trip.
      advanced_disable_flags: true,
    });
    return posthog;
  });
  return client;
}

export const readConsent = (): Consent | null => {
  try {
    const v = localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null; // storage blocked — treat as "not asked yet"
  }
};

/** Called once at startup from instrumentation-client.ts. */
export function initAnalytics() {
  if (!token) {
    if (process.env.NODE_ENV !== "production") {
      console.error(
        "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is not set, so analytics are off. " +
          "This message stops appearing once it is configured."
      );
    }
    return;
  }
  if (readConsent() === "granted") load();
}

export function applyConsent(consent: Consent) {
  try {
    localStorage.setItem(KEY, consent);
  } catch {}
  if (consent === "granted") {
    // set_config undoes a refusal made earlier in this same visit.
    load()?.then((posthog) => {
      posthog.set_config({ persistence: "localStorage+cookie", capture_exceptions: true });
      posthog.opt_in_capturing();
    });
  } else {
    // Only reachable with PostHog loaded if it was granted earlier this visit.
    client?.then((posthog) => {
      posthog.opt_out_capturing();
      posthog.set_config({ persistence: "memory", capture_exceptions: false });
    });
  }
}

/** Fire-and-forget event; a no-op without consent. */
export function capture(event: string, properties?: Record<string, unknown>) {
  if (readConsent() !== "granted") return;
  load()?.then((posthog) => posthog.capture(event, properties));
}

/** Reopens the banner from the stage controls. A plain DOM event keeps the
 *  button and the banner independent — they're in different trees. */
export const OPEN_EVENT = "ay:cookie-settings";
