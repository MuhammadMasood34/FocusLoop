import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { collection, doc, getDocs, getFirestore, setDoc } from "firebase/firestore/lite";
import { readSessions, type Session } from "./timer";

const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;

export const firebaseConfigured = Boolean(apiKey && authDomain && projectId && appId);

export function getFirebaseAuth() {
  return getAuth(firebaseApp());
}

export function accountStorageKey(uid: string) {
  return `focus-loop:v1:${projectId}:${uid}`;
}

function firebaseApp() {
  if (!firebaseConfigured) throw new Error("Firebase configuration is incomplete.");
  return getApps().length ? getApp() : initializeApp({ apiKey, authDomain, projectId, appId });
}

function focusSessions(uid: string) {
  if (getFirebaseAuth().currentUser?.uid !== uid) throw new Error("Your sign-in session changed.");
  return collection(getFirestore(firebaseApp()), "users", uid, "focusSessions");
}

export async function loadCloudSessions(uid: string) {
  const snapshot = await getDocs(focusSessions(uid));
  return readSessions(snapshot.docs.map((entry) => ({ ...entry.data(), phase: "focus", id: entry.id })));
}

export function saveCloudFocus(uid: string, session: Session) {
  const { id, minutes, finishedAt } = session;
  return setDoc(doc(focusSessions(uid), id), { minutes, finishedAt });
}
