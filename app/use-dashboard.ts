"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CompletionChime } from "./chime";
import {
  initialDashboard, phaseLabels, readDashboard, saveDashboard, settleTimer, storageKey,
  type Dashboard, type DashboardPreferences,
} from "./timer";

const firstRender = initialDashboard();
type DashboardAction = (dashboard: Dashboard, now: number) => Dashboard;

export function useDashboard() {
  const [dashboard, setDashboard] = useState(firstRender);
  const [now, setNow] = useState(0);
  const [completion, setCompletion] = useState("");
  const [pendingPreferences, setPendingPreferences] = useState<DashboardPreferences | null>(null);
  const preferenceUpdates = useRef(0);
  const memory = useRef<Dashboard | null>(null);
  const storageAvailable = useRef(true);
  const audio = useRef<CompletionChime | null>(null);

  const transact = useCallback((action?: DashboardAction, restore = false) => {
    function commit() {
      const timestamp = Date.now();
      const known = memory.current;
      let stored: Dashboard | null = null;
      if (storageAvailable.current) {
        try {
          stored = readDashboard();
        } catch {
          storageAvailable.current = false;
        }
      }

      const current = stored ?? known ?? initialDashboard();
      const settled = settleTimer(current, timestamp, !restore);
      const latest = settled.sessions[0];
      const previousId = (known ?? current).sessions[0]?.id;
      const completed = latest !== undefined && latest.id !== previousId;
      let next = action ? action(settled, timestamp) : settled;

      const chime = audio.current;
      const play = completed && !restore && next.soundEnabled && next.volume > 0 && chime?.ready && next.chimedCompletionId !== latest.id;
      if (play) next = { ...next, chimedCompletionId: latest.id };

      if (storageAvailable.current && (restore || next !== current || !stored)) {
        try {
          saveDashboard(next);
        } catch {
          storageAvailable.current = false;
        }
      }

      memory.current = next;
      setDashboard(next);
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
  }, []);

  useEffect(() => {
    void transact(undefined, true);
    function sync(event: StorageEvent) {
      if (event.key === storageKey && event.newValue !== null) void transact();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [transact]);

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
    now, completion, clearCompletion: () => setCompletion(""), transact, armAudio, testSound, updatePreferences,
  };
}
