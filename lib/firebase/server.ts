import { cookies } from "next/headers";
import {
  FIREBASE_SESSION_COOKIE,
  verifyFirebaseSessionToken,
  type FirebaseSessionUser,
} from "@/lib/firebase/session";

export async function getFirebaseSessionFromCookies(): Promise<FirebaseSessionUser | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(FIREBASE_SESSION_COOKIE)?.value;
    return await verifyFirebaseSessionToken(token);
  } catch {
    return null;
  }
}
