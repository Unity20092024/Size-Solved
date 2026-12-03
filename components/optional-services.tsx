"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  adClient,
  adsEnabled,
  adSlots,
  adPreview,
  analyticsEnabled,
  gaId,
} from "../lib/config";
declare global {
  interface Window {
    dataLayer?: unknown[];
    adsbygoogle?: object[];
    sizeSolvedAdsConsent?: boolean;
    setSizeSolvedAdsConsent?: (granted: boolean) => void;
  }
}
const consentKey = "sizesolved-analytics-consent";
const consentEvent = "sizesolved-consent";
const serverSnapshot = () => false;
function subscribe(callback: () => void) {
  window.addEventListener(consentEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(consentEvent, callback);
    window.removeEventListener("storage", callback);
  };
}
function analyticsConsent() {
  try {
    return localStorage.getItem(consentKey) === "yes";
  } catch {
    return false;
  }
}
function updateAnalytics(granted: boolean) {
  try {
    localStorage.setItem(consentKey, granted ? "yes" : "no");
  } catch {
    return;
  }
  setAnalyticsDisabled(!granted);
  if (!granted) googleTag("consent", "update", { analytics_storage: "denied" });
  window.dispatchEvent(new Event(consentEvent));
}
function setAnalyticsDisabled(value: boolean) {
  Object.assign(window, { ["ga-disable-" + gaId]: value });
}
function googleTag(...args: unknown[]) {
  function queue() {
    // Google’s tag expects arguments objects for command entries.
    // eslint-disable-next-line prefer-rest-params
    (window.dataLayer ??= []).push(arguments);
  }
  Reflect.apply(queue, undefined, args);
}
function addScript(id: string, url: string) {
  if (document.getElementById(id)) return;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = url;
  script.crossOrigin = "anonymous";
  document.head.append(script);
}
type AnalyticsEvent =
  | "image_selected"
  | "image_resize_started"
  | "image_resize_completed"
  | "image_resize_failed"
  | "image_download_requested"
  | "preset_selected"
  | "output_format_selected"
  | "file_size_target_used";
export function track(event: AnalyticsEvent) {
  if (analyticsEnabled && analyticsConsent()) googleTag("event", event);
}
export function OptionalServices() {
  const consent = useSyncExternalStore(
    subscribe,
    analyticsConsent,
    serverSnapshot,
  );
  useEffect(() => {
    if (!adsEnabled) return;
    window.setSizeSolvedAdsConsent = (granted) => {
      window.sizeSolvedAdsConsent = granted === true;
      window.dispatchEvent(new Event(consentEvent));
      if (!granted && document.getElementById("adsense"))
        window.location.reload();
    };
    return () => {
      delete window.setSizeSolvedAdsConsent;
    };
  }, []);
  useEffect(() => {
    if (!analyticsEnabled || !consent) return;
    setAnalyticsDisabled(false);
    googleTag("consent", "update", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    if (document.getElementById("size-ga")) return;
    googleTag("js", new Date());
    googleTag("config", gaId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    addScript("size-ga", "https://www.googletagmanager.com/gtag/js?id=" + gaId);
  }, [consent]);
  return null;
}
export function PrivacyChoices() {
  const consent = useSyncExternalStore(
    subscribe,
    analyticsConsent,
    serverSnapshot,
  );
  return analyticsEnabled ? (
    <div className="privacy-choice">
      <p>
        Optional Google Analytics is {consent ? "allowed" : "disabled"} on this
        browser.
      </p>
      <button
        className="button lavender"
        onClick={() => updateAnalytics(!consent)}
      >
        {consent ? "Disable analytics" : "Allow analytics"}
      </button>
    </div>
  ) : null;
}
function adConsent() {
  return window.sizeSolvedAdsConsent === true;
}
function desktop() {
  return window.matchMedia("(min-width: 1230px)").matches;
}
function subscribeDesktop(callback: () => void) {
  const media = window.matchMedia("(min-width: 1230px)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function usableSlot(id: string | undefined) {
  return !!id && /^\d+$/.test(id);
}
export function AdSlot({ slot }: { slot: keyof typeof adSlots }) {
  const consent = useSyncExternalStore(subscribe, adConsent, serverSnapshot);
  const wide = useSyncExternalStore(subscribeDesktop, desktop, serverSnapshot);
  const ad = useRef<HTMLModElement>(null);
  const id = adSlots[slot];
  const [failed, setFailed] = useState(false);
  const configured =
    adsEnabled &&
    usableSlot(id) &&
    (slot !== "sidebar" || wide) &&
    (slot !== "result" || !usableSlot(adSlots.tool));
  useEffect(() => {
    const element = ad.current;
    if (!configured || !consent || !element) return;
    addScript(
      "adsense",
      "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
        adClient,
    );
    const script = document.getElementById("adsense");
    const onError = () => setFailed(true);
    script?.addEventListener("error", onError);
    if (!element.dataset.requested) {
      element.dataset.requested = "true";
      try {
        (window.adsbygoogle ??= []).push({});
      } catch {
        onError();
      }
    }
    return () => script?.removeEventListener("error", onError);
  }, [configured, consent]);
  if (adPreview && (!configured || !consent)) {
    return (
      <aside
        className={"ad-slot ad-preview ad-" + slot}
        aria-label="Advertisement placement preview"
      >
        Advertisement placement preview
      </aside>
    );
  }
  if (!configured || !consent || failed) return null;
  return (
    <aside className={"ad-slot ad-" + slot} aria-label="Advertisement">
      <span>Advertisement</span>
      <ins
        ref={ad}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={adClient}
        data-ad-slot={id}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
