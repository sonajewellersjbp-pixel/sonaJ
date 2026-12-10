"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useStore } from "@/context/StoreContext";

interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
  }) => void;
  prompt: (
    momentListener?: (notification: {
      isNotDisplayed: () => boolean;
      isSkippedMoment: () => boolean;
      isDismissedMoment: () => boolean;
    }) => void
  ) => void;
  cancel: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const ONE_TAP_DISMISSED_KEY = "sona_onetap_dismissed_session";

export function getGoogleOneTapClientId(): string {
  if (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
    return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  }
  if (process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID === "978791550378") {
    return "978791550378-f81t4c0cvde7h9puh9tn7nef7ugdtvo8.apps.googleusercontent.com";
  }
  return "";
}

export function triggerGoogleOneTapPrompt(): boolean {
  if (typeof window === "undefined") return false;
  const idApi = window.google?.accounts?.id;
  if (!idApi) return false;
  try {
    sessionStorage.removeItem(ONE_TAP_DISMISSED_KEY);
    idApi.prompt();
    return true;
  } catch {
    return false;
  }
}

export function GoogleOneTap() {
  const { user, authLoading, loginWithGoogleOneTap, showToast } = useStore();
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const initializedRef = useRef(false);
  const clientId = getGoogleOneTapClientId();

  const handleCredentialCallback = useCallback(
    async (response: GoogleCredentialResponse) => {
      if (!response?.credential) return;
      try {
        await loginWithGoogleOneTap(response.credential);
      } catch (err) {
        console.warn("Google One-Tap hybrid sign-in failed:", err);
        showToast(
          "One-Tap sign-in could not complete. Try 'Continue with Google' below.",
          "info"
        );
      }
    },
    [loginWithGoogleOneTap, showToast]
  );

  useEffect(() => {
    if (!clientId || !scriptLoaded) return;
    const idApi = window.google?.accounts?.id;
    if (!idApi) return;

    if (!initializedRef.current) {
      idApi.initialize({
        client_id: clientId,
        callback: handleCredentialCallback,
        auto_select: false,
        cancel_on_tap_outside: true,
        use_fedcm_for_prompt: true,
      });
      initializedRef.current = true;
    }

    if (user || authLoading) {
      try {
        idApi.cancel();
      } catch {
        // ignore
      }
      return;
    }

    try {
      if (sessionStorage.getItem(ONE_TAP_DISMISSED_KEY) === "1") {
        return;
      }
    } catch {
      // ignore storage errors
    }

    const timer = setTimeout(() => {
      try {
        idApi.prompt((notification) => {
          if (
            notification.isDismissedMoment() ||
            notification.isSkippedMoment()
          ) {
            try {
              sessionStorage.setItem(ONE_TAP_DISMISSED_KEY, "1");
            } catch {
              // ignore
            }
          }
        });
      } catch {
        // Silent fallback if browser blocks FedCM / One-Tap
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [clientId, scriptLoaded, user, authLoading, handleCredentialCallback]);

  if (!clientId) return null;

  return (
    <Script
      src="https://accounts.google.com/gsi/client"
      strategy="afterInteractive"
      onLoad={() => setScriptLoaded(true)}
    />
  );
}
