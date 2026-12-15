"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { firebaseConfig } from "@/lib/firebase/config";

let analyticsInitPromise: Promise<void> | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) return getApp();
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    throw new Error(
      "Missing Firebase environment variables. Set NEXT_PUBLIC_FIREBASE_* in .env.local."
    );
  }
  return initializeApp(firebaseConfig);
}

export function initFirebaseAnalytics(): void {
  if (typeof window === "undefined" || analyticsInitPromise) return;
  analyticsInitPromise = isSupported()
    .then((supported) => {
      if (supported) {
        getAnalytics(getFirebaseApp());
      }
    })
    .catch(() => {
      // Ignore analytics errors in restricted browsers/environments.
    });
}

export function getFirebaseAuth(): Auth {
  const app = getFirebaseApp();
  if (typeof window !== "undefined" && !analyticsInitPromise) {
    setTimeout(() => {
      initFirebaseAnalytics();
    }, 0);
  }
  return getAuth(app);
}

export async function signInWithGoogle(): Promise<User> {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  let user: User;
  try {
    const credential = await signInWithPopup(auth, provider);
    user = credential.user;
  } catch (err: unknown) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (code === "auth/popup-closed-by-user") {
      throw new Error("Google sign-in popup was closed before completing.");
    }
    if (code === "auth/popup-blocked") {
      throw new Error(
        "Pop-up was blocked by your browser. Please allow pop-ups and try again."
      );
    }
    if (code === "auth/unauthorized-domain") {
      throw new Error(
        "This domain is not authorized in Firebase Auth. Add it in Firebase Console → Authentication → Settings → Authorized domains."
      );
    }
    if (code === "auth/operation-not-allowed") {
      throw new Error(
        "Google sign-in is not enabled in Firebase Console → Authentication → Sign-in method."
      );
    }
    throw err instanceof Error
      ? err
      : new Error("Google sign-in failed. Try again.");
  }

  const idToken = await user.getIdToken();
  const res = await fetch("/api/auth/firebase", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "Could not create Google login session.");
  }

  return user;
}

export async function signOutFirebase(): Promise<void> {
  try {
    const auth = getFirebaseAuth();
    await signOut(auth);
  } catch {
    // Ignore client sign-out errors and still clear server session cookie.
  }

  await fetch("/api/auth/firebase", { method: "DELETE" }).catch(() => undefined);
}

export async function getCurrentFirebaseUser(): Promise<User | null> {
  const auth = getFirebaseAuth();
  if (auth.currentUser) return auth.currentUser;

  return await new Promise<User | null>((resolve) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribe();
        resolve(user);
      },
      () => {
        unsubscribe();
        resolve(null);
      }
    );
  });
}

export async function updateFirebaseUserProfile(
  displayName: string
): Promise<User> {
  const user = await getCurrentFirebaseUser();
  if (!user) {
    throw new Error("Google session expired. Please sign in again.");
  }

  await updateProfile(user, { displayName });

  const idToken = await user.getIdToken(true);
  const res = await fetch("/api/auth/firebase", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "Could not refresh Google profile session.");
  }

  return user;
}
