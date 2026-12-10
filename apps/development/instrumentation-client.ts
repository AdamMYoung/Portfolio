import { initAnalytics } from "./app/consent";

// PostHog itself is loaded lazily, and only with consent (see app/consent.ts).
initAnalytics();
