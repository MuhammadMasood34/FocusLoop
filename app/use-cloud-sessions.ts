"use client";

import { useEffect, useRef, useState } from "react";
import { loadCloudSessions, saveCloudFocus } from "./firebase";
import type { Session } from "./timer";
import type { useDashboard } from "./use-dashboard";

type DashboardState = Pick<ReturnType<typeof useDashboard>, "dashboard" | "ready" | "liveFocusId" | "transact" | "readCurrentDashboard">;

export function useCloudSessions(uid: string | null, storageKey: string, { dashboard, ready, liveFocusId, transact, readCurrentDashboard }: DashboardState) {
  const [cloudSessions, setCloudSessions] = useState<Session[]>([]);
  const [retry, setRetry] = useState(0);
  const [readError, setReadError] = useState(false);
  const [writeError, setWriteError] = useState(false);
  const snapshot = useRef(dashboard);
  const attemptedRead = useRef(false);
  const running = dashboard.timer.endsAt !== null;
  const pending = dashboard.pendingFocusIds;
  const uploads = running ? pending.find((id) => id === liveFocusId) ?? "" : pending.join(",");

  useEffect(() => { snapshot.current = dashboard; }, [dashboard]);

  useEffect(() => {
    if (!uid || !ready || running || attemptedRead.current) return;
    attemptedRead.current = true;
    void loadCloudSessions(uid).then((sessions) => {
      setCloudSessions(sessions);
      setReadError(false);
    }).catch(() => setReadError(true));
  }, [ready, running, uid, retry]);

  function retrySync() {
    attemptedRead.current = false;
    setRetry((value) => value + 1);
  }

  useEffect(() => {
    function reconnect() {
      if (snapshot.current.timer.endsAt === null) retrySync();
    }
    window.addEventListener("online", reconnect);
    return () => window.removeEventListener("online", reconnect);
  }, []);

  useEffect(() => {
    if (!uid || !ready || !uploads) return;
    let cancelled = false;

    async function flush(userId: string) {
      for (const id of uploads.split(",")) {
        if (cancelled) break;
        async function upload() {
          if (cancelled) return;
          const current = readCurrentDashboard() ?? snapshot.current;
          if (!current.pendingFocusIds.includes(id)) return;
          const session = current.sessions.find((entry) => entry.id === id && entry.phase === "focus");
          if (!session) return;

          await saveCloudFocus(userId, session);
          await transact((data) => ({ ...data, pendingFocusIds: data.pendingFocusIds.filter((entry) => entry !== id) }));
          if (!cancelled) setWriteError(false);
        }
        try {
          if (navigator.locks) await navigator.locks.request(`${storageKey}:cloud:${id}`, upload);
          else await upload();
        } catch {
          if (!cancelled) setWriteError(true);
          break;
        }
      }
    }

    void flush(uid);
    return () => { cancelled = true; };
  }, [readCurrentDashboard, ready, retry, storageKey, transact, uid, uploads]);

  const syncError = writeError && pending.length > 0 ? "Couldn’t sync a completed focus session. It’s saved in this browser."
    : readError ? "Couldn’t load your cloud history." : "";
  return { cloudSessions, syncError, retrySync };
}
