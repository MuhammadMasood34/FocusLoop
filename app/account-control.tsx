"use client";

import { FirebaseError } from "firebase/app";
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { LogIn, LogOut } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { firebaseConfigured, getFirebaseAuth } from "./firebase";

export function useAccount() {
  const [user, setUser] = useState<User | null | undefined>(firebaseConfigured ? undefined : null);
  useEffect(() => {
    if (!firebaseConfigured) return;
    try {
      return onAuthStateChanged(getFirebaseAuth(), setUser, () => setUser(null));
    } catch {
      setUser(null);
    }
  }, []);
  return user;
}

function authError(error: unknown) {
  if (!(error instanceof FirebaseError)) return "Couldn’t access your account. Try again.";
  switch (error.code) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Check your email and password and try again.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "Choose a stronger password and try again.";
    case "auth/email-already-in-use": return "An account already uses this email. Try signing in.";
    case "auth/network-request-failed": return "Check your connection and try again.";
    case "auth/too-many-requests": return "Too many attempts. Try again in a few minutes.";
    case "auth/operation-not-allowed": return "Enable the Email/Password provider in Firebase Authentication.";
    default: return "Couldn’t access your account. Check the Firebase setup and try again.";
  }
}

export function AccountControl({ user }: { user: User | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [signUp, setSignUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setError("");
    setBusy(true);
    try {
      const authenticate = signUp ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
      await authenticate(getFirebaseAuth(), email, password);
    } catch (problem) {
      setError(authError(problem));
      setBusy(false);
    }
  }

  async function leave() {
    setBusy(true);
    try {
      await signOut(getFirebaseAuth());
    } catch (problem) {
      setError(authError(problem));
      setBusy(false);
      dialog.current?.showModal();
    }
  }

  return (
    <div className="account-area">
      <button className="account-button" type="button" disabled={busy} title={user?.email ?? "Sign in"} onClick={() => {
        if (user) void leave();
        else {
          setError("");
          setSignUp(false);
          dialog.current?.showModal();
        }
      }}>
        {user ? <LogOut aria-hidden="true" /> : <LogIn aria-hidden="true" />}
        <span>{user ? "Sign out" : "Sign in"}</span>
      </button>
      <dialog ref={dialog} className="confirm-dialog account-dialog" aria-labelledby="account-title">
        <h2 id="account-title">{user ? "Focus Loop account" : signUp ? "Create an account" : "Sign in to Focus Loop"}</h2>
        {firebaseConfigured && !user ? (
          <form className="account-form" onSubmit={submit}>
            <label>Email<input type="email" name="email" autoComplete="email" required /></label>
            <label>Password<input type="password" name="password" autoComplete={signUp ? "new-password" : "current-password"} minLength={signUp ? 6 : undefined} required /></label>
            <p className="form-feedback error-text" role="alert">{error}</p>
            <div className="action-row">
              <button type="submit" className="action-button primary-action" disabled={busy}>{signUp ? "Sign up" : "Sign in"}</button>
              <button type="button" className="action-button" onClick={() => dialog.current?.close()}>Close</button>
            </div>
            <button type="button" className="text-action" disabled={busy} onClick={() => { setSignUp(!signUp); setError(""); }}>
              {signUp ? "Already have an account? Sign in" : "New here? Create an account"}
            </button>
          </form>
        ) : (
          <>
            <p role={user ? "alert" : undefined}>{user ? error : "Add the Firebase Web App values from .env.example to .env.local to enable accounts."}</p>
            <button type="button" className="action-button" onClick={() => dialog.current?.close()}>Close</button>
          </>
        )}
      </dialog>
    </div>
  );
}
