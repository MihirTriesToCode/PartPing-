"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import {
  GoogleAuthProvider,
  browserPopupRedirectResolver,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import { firebaseConfig } from "@/lib/firebase/config";

let analyticsInitPromise: Promise<void> | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) return getApp();
  if (
    !firebaseConfig.apiKey ||
    !firebaseConfig.authDomain ||
    !firebaseConfig.projectId ||
    !firebaseConfig.appId
  ) {
    throw new Error(
      "Missing Firebase environment variables. Set NEXT_PUBLIC_FIREBASE_* in .env.local and restart the dev server."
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

export async function signInWithGoogle(): Promise<{
  user: User;
  idToken: string;
}> {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    const result = await signInWithPopup(
      auth,
      provider,
      browserPopupRedirectResolver
    );
    const idToken = GoogleAuthProvider.credentialFromResult(result)?.idToken;
    if (!idToken) {
      throw new Error(
        "Google sign-in did not return an ID token. Please try again."
      );
    }
    return { user: result.user, idToken };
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
    if (code === "auth/internal-error") {
      throw new Error(
        "Google sign-in hit an internal Firebase error. Restart `npm run dev` if you just updated .env.local, verify Google Sign-In has a support email set in Firebase Console, and ensure browser pop-ups/third-party storage are allowed."
      );
    }
    throw err instanceof Error
      ? err
      : new Error("Google sign-in failed. Try again.");
  }
}

export async function signOutFirebase(): Promise<void> {
  try {
    const auth = getFirebaseAuth();
    await signOut(auth);
  } catch {
    // Ignore client sign-out errors.
  }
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
