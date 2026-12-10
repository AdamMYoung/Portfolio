import { initAnalytics } from "./src/components/consent/consent";

// PostHog itself is loaded lazily, and only with consent (see consent.ts).
initAnalytics();
