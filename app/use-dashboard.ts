"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CompletionChime } from "./chime";
import {
  initialDashboard, phaseLabels, readDashboard, saveDashboard, settleTimer,
  type Dashboard, type DashboardPreferences,
} from "./timer";

const firstRender = initialDashboard();
type DashboardAction = (dashboard: Dashboard, now: number) => Dashboard;

export function useDashboard(storageKey: string, cloudEnabled: boolean) {
  const [dashboard, setDashboard] = useState(firstRender);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  const [completion, setCompletion] = useState("");
  const [liveFocusId, setLiveFocusId] = useState<string | null>(null);
  const [pendingPreferences, setPendingPreferences] = useState<DashboardPreferences | null>(null);
  const preferenceUpdates = useRef(0);
  const memory = useRef<Dashboard | null>(null);
  const storageAvailable = useRef(true);
  const audio = useRef<CompletionChime | null>(null);

  const readCurrentDashboard = useCallback(() => {
    if (storageAvailable.current) {
      try {
        const stored = readDashboard(storageKey);
        if (stored) return stored;
      } catch {
        storageAvailable.current = false;
      }
    }
    return memory.current;
  }, [storageKey]);

  const transact = useCallback((action?: DashboardAction, restore = false) => {
    function commit() {
      const timestamp = Date.now();
      const known = memory.current;
      let stored: Dashboard | null = null;
      if (storageAvailable.current) {
        try {
          stored = readDashboard(storageKey);
        } catch {
          storageAvailable.current = false;
        }
      }

      const current = stored ?? known ?? initialDashboard();
      let settled = settleTimer(current, timestamp, !restore);
      const latest = settled.sessions[0];
      if (cloudEnabled && latest?.phase === "focus" && latest.id !== current.sessions[0]?.id) {
        settled = { ...settled, pendingFocusIds: [...settled.pendingFocusIds, latest.id] };
        if (!restore) setLiveFocusId(latest.id);
      }
      const previousId = (known ?? current).sessions[0]?.id;
      const completed = latest !== undefined && latest.id !== previousId;
      let next = action ? action(settled, timestamp) : settled;
      if (next.timer.endsAt !== null && next.timer.endsAt !== settled.timer.endsAt) setLiveFocusId(null);

      const chime = audio.current;
      const play = completed && !restore && next.soundEnabled && next.volume > 0 && chime?.ready && next.chimedCompletionId !== latest.id;
      if (play) next = { ...next, chimedCompletionId: latest.id };

      if (storageAvailable.current && (restore || next !== current || !stored)) {
        try {
          saveDashboard(next, storageKey);
        } catch {
          storageAvailable.current = false;
        }
      }

      memory.current = next;
      setDashboard(next);
      setReady(true);
      setNow(timestamp);
      if (completed) {
        const nextLabel = phaseLabels[next.timer.phase];
        setCompletion(`${phaseLabels[latest.phase]} complete. ${nextLabel} ${next.timer.endsAt === null ? "ready" : "started"}.`);
      }
      if (play) chime.play(next.volume);
      return next;
    }

    // Read, settle and save under one lock so simultaneous tabs share a single completion.
    return navigator.locks ? navigator.locks.request(storageKey, commit) : Promise.resolve().then(commit);
  }, [cloudEnabled, storageKey]);

  useEffect(() => {
    void transact(undefined, true);
    function sync(event: StorageEvent) {
      if (event.key === storageKey && event.newValue !== null) void transact();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey, transact]);

  const deadline = dashboard.timer.endsAt;
  useEffect(() => {
    function tick() {
      const timestamp = Date.now();
      setNow(timestamp);
      if (deadline !== null && deadline <= timestamp) void transact();
    }

    const interval = window.setInterval(tick, deadline === null ? 15_000 : 200);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [deadline, transact]);

  useEffect(() => () => {
    audio.current?.close();
    audio.current = null;
  }, []);

  function armAudio() {
    audio.current ??= new CompletionChime();
    return audio.current.arm();
  }

  async function testSound() {
    const volume = pendingPreferences?.volume ?? dashboard.volume;
    if (volume === 0) return "Raise the volume to test the chime.";
    if (!await armAudio()) return "Audio is unavailable in this browser.";
    audio.current?.play(volume);
    return "Playing the completion chime.";
  }

  function updatePreferences(changes: DashboardPreferences) {
    const update = ++preferenceUpdates.current;
    setPendingPreferences((pending) => ({ ...pending, ...changes }));
    void transact((current) => ({ ...current, ...changes })).finally(() => {
      if (update === preferenceUpdates.current) setPendingPreferences(null);
    });
  }

  return {
    dashboard: pendingPreferences ? { ...dashboard, ...pendingPreferences } : dashboard,
    now, ready, completion, liveFocusId, clearCompletion: () => setCompletion(""), transact, readCurrentDashboard, armAudio, testSound, updatePreferences,
  };
}
