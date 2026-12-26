import React, { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { FRANCHISE_NAME, TERMS_VERSION } from "../constants/legal";

interface TermsAcceptanceBannerProps {
  userId: string;
  isApproved: boolean;
  aboutPath?: string;
}

type LocalAcceptanceState = "accepted" | "pending_sync";

const STORAGE_PREFIX = "rv-terms-acceptance-v1";

function getStorageKey(uid: string, version: number): string {
  return `${STORAGE_PREFIX}:${uid}:${version}`;
}

function getDocId(uid: string, version: number): string {
  return `${uid}_${version}`;
}

function readLocalState(uid: string, version: number): LocalAcceptanceState | null {
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid, version));
    if (raw === "accepted" || raw === "pending_sync") return raw;
  } catch {
    // ignore storage read errors
  }
  return null;
}

function writeLocalState(uid: string, version: number, state: LocalAcceptanceState): void {
  try {
    window.localStorage.setItem(getStorageKey(uid, version), state);
  } catch {
    // ignore storage write errors
  }
}

function isOfflineError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    code === "unavailable" ||
    msg.includes("client is offline") ||
    msg.includes("could not reach cloud firestore")
  );
}

export const TermsAcceptanceBanner: React.FC<TermsAcceptanceBannerProps> = ({
  userId,
  isApproved,
  aboutPath,
}) => {
  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const retryInFlightRef = useRef(false);

  const persistAcceptance = useCallback(async (uid: string): Promise<void> => {
    const ref = doc(db, "user_terms_acceptance", getDocId(uid, TERMS_VERSION));
    await setDoc(ref, {
      user_id: uid,
      terms_version: TERMS_VERSION,
      accepted_at: serverTimestamp(),
    });
    writeLocalState(uid, TERMS_VERSION, "accepted");
  }, []);

  useEffect(() => {
    if (!isApproved || !userId) {
      setVisible(false);
      return;
    }

    let cancelled = false;
    const localState = readLocalState(userId, TERMS_VERSION);

    const checkOrSync = async () => {
      if (localState === "accepted") {
        if (!cancelled) setVisible(false);
        return;
      }

      if (localState === "pending_sync") {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          if (!cancelled) setVisible(true);
          return;
        }
        if (retryInFlightRef.current) return;
        retryInFlightRef.current = true;
        try {
          await persistAcceptance(userId);
          if (!cancelled) {
            setErrorMsg(null);
            setVisible(false);
          }
        } catch (err) {
          console.warn("[Terms] Retry write failed:", err);
          if (!cancelled) setVisible(true);
        } finally {
          retryInFlightRef.current = false;
        }
        return;
      }

      // No local record yet: check Firestore if online
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        if (!cancelled) setVisible(true);
        return;
      }

      try {
        const ref = doc(db, "user_terms_acceptance", getDocId(userId, TERMS_VERSION));
        const snap = await getDoc(ref);
        if (cancelled) return;
        if (snap.exists()) {
          writeLocalState(userId, TERMS_VERSION, "accepted");
          setVisible(false);
        } else {
          setVisible(true);
        }
      } catch (err) {
        console.warn("[Terms] Could not verify acceptance status; showing banner:", err);
        if (!cancelled) setVisible(true);
      }
    };

    void checkOrSync();

    const handleOnline = () => {
      if (readLocalState(userId, TERMS_VERSION) === "pending_sync") {
        void checkOrSync();
      }
    };
    window.addEventListener("online", handleOnline);

    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
    };
  }, [userId, isApproved, persistAcceptance]);

  const handleAcknowledge = async () => {
    if (submitting || !userId || !isApproved) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      await persistAcceptance(userId);
      setVisible(false);
    } catch (err) {
      console.warn("[Terms] Failed to record acceptance:", err);
      if (isOfflineError(err) || (typeof navigator !== "undefined" && !navigator.onLine)) {
        writeLocalState(userId, TERMS_VERSION, "pending_sync");
        setErrorMsg("You appear to be offline. Tap again once connected — we'll also retry on your next load.");
      } else {
        setErrorMsg("Couldn't save right now. Please tap I understand to try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isApproved || !visible) return null;

  return (
    <section
      role="region"
      aria-label="Recipe ownership notice"
      style={{
        backgroundColor: "#3f261e",
        border: "1px solid rgba(242, 166, 90, 0.35)",
        borderRadius: "16px",
        padding: "14px",
        marginBottom: "14px",
        color: "#f7f5f0",
        fontFamily: "var(--font-body)",
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: "14px",
          lineHeight: 1.45,
          color: "#f7f5f0",
        }}
      >
        Recipes in this app belong to {FRANCHISE_NAME}. They are for franchise use only and cannot be sold, shared or used privately.
      </p>

      {errorMsg && (
        <p
          role="alert"
          style={{
            margin: "8px 0 0",
            fontSize: "12.5px",
            fontWeight: 500,
            lineHeight: 1.35,
            color: "#f27472",
          }}
        >
          {errorMsg}
        </p>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          marginTop: "10px",
        }}
      >
        {aboutPath ? (
          <Link
            to={aboutPath}
            aria-label="Read more about recipe ownership and legal terms"
            style={{
              minHeight: "48px",
              display: "inline-flex",
              alignItems: "center",
              padding: "0 4px",
              fontSize: "14px",
              fontWeight: 600,
              color: "#f2a65a",
              textDecoration: "underline",
              textUnderlineOffset: "3px",
              whiteSpace: "nowrap",
            }}
          >
            Read more
          </Link>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={() => void handleAcknowledge()}
          disabled={submitting}
          style={{
            minHeight: "48px",
            height: "48px",
            padding: "0 18px",
            borderRadius: "12px",
            border: "none",
            backgroundColor: "#f2a65a",
            color: "#161618",
            fontFamily: "var(--font-body)",
            fontSize: "14px",
            fontWeight: 700,
            cursor: submitting ? "wait" : "pointer",
            opacity: submitting ? 0.7 : 1,
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          {submitting ? "Saving…" : "I understand"}
        </button>
      </div>
    </section>
  );
};
