"use client";

import {
  Armchair, Calendar, ChevronDown, CircleCheck, Clock, Moon, Play,
  RotateCcw, Settings, SkipForward,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CoffeeIcon, FocusIcon, PauseIcon, SessionsIcon, TomatoFruit, TomatoMark, WaveIcon } from "./artwork";
import { SettingsPanel, type PresetDraft } from "./settings-panel";
import {
  builtInPresets, formatTime, getDurations, isInProgress, labelInUse, localDay, newId, newTimer,
  phaseLabels, phases, refreshIdleTimer, skipPhase, timeLeft, toggleTimer,
  type CustomPreset, type Dashboard, type Phase,
} from "./timer";
import { useDashboard } from "./use-dashboard";

const navigation = [
  { name: "Timer", icon: Play },
  { name: "Sessions", icon: SessionsIcon },
  { name: "Settings", icon: Settings },
] as const;

const phaseIcons = { focus: FocusIcon, short: CoffeeIcon, long: Armchair };
const sessionDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
type View = (typeof navigation)[number]["name"];
type Confirmation = { title: string; message: string; button: string; confirm: () => void };

export default function Home() {
  const [view, setView] = useState<View>("Timer");
  const [editor, setEditor] = useState<PresetDraft | null>(null);
  const [pending, setPending] = useState<Confirmation | null>(null);
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const { dashboard: data, now, completion, clearCompletion, transact, armAudio, testSound, updatePreferences } = useDashboard();
  const { timer, dark, goal, preset } = data;
  const running = timer.endsAt !== null;
  const durations = getDurations(data);
  const remaining = timeLeft(timer, now);
  const day = now ? localDay(now) : "";
  const today = data.sessions.filter((session) => localDay(session.finishedAt) === day);
  const focusSessions = today.filter((session) => session.phase === "focus");
  const focusMinutes = focusSessions.reduce((total, session) => total + session.minutes, 0);
  const breakMinutes = today.reduce((total, session) => total + (session.phase === "focus" ? 0 : session.minutes), 0);
  const PhaseIcon = phaseIcons[timer.phase];
  const status = completion || (view === "Timer" ? notice : "");

  useEffect(() => {
    if (pending && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [pending]);

  function matchesCurrentTimer(current: Dashboard) {
    return current.timer.id === timer.id && current.timer.phase === timer.phase && current.timer.endsAt === timer.endsAt;
  }

  function discardTimer(label: string, change: (current: Dashboard, timestamp: number) => Dashboard) {
    function apply() {
      clearCompletion();
      setNotice("");
      void transact((current, timestamp) => matchesCurrentTimer(current) ? change(current, timestamp) : current);
    }

    if (isInProgress(timer)) {
      setPending({ title: "Discard the current timer?", message: "The elapsed time for this phase will be lost.", button: label, confirm: apply });
    } else {
      apply();
    }
  }

  function selectPhase(phase: Phase) {
    if (phase === timer.phase) return;
    discardTimer("Switch phase", (current) => ({ ...current, timer: newTimer(current, phase) }));
  }

  function startOrPause() {
    clearCompletion();
    void transact((current, timestamp) => matchesCurrentTimer(current)
      ? { ...current, timer: toggleTimer(current.timer, timestamp) }
      : current);
  }

  function createPreset() {
    setEditor({ label: "", durations });
    setView("Settings");
  }

  function navigate(next: View) {
    if (next === view) return;
    setEditor(null);
    setView(next);
    window.scrollTo(0, 0);
  }

  function closeEditor() {
    setEditor(null);
    document.getElementById("create-preset-button")?.focus();
  }

  async function choosePreset(id: string) {
    if (id === "create-preset") {
      createPreset();
      return;
    }
    clearCompletion();
    const next = await transact((current) => {
      if (current.preset === id || ![...builtInPresets, ...current.customPresets].some((entry) => entry.id === id)) return current;
      return refreshIdleTimer({ ...current, preset: id });
    });
    setNotice(isInProgress(next.timer) ? "Preset applies to the next phase." : "");
  }

  async function savePreset(draft: PresetDraft) {
    const id = draft.id ?? newId();
    let error = "";
    const next = await transact((current) => {
      if (labelInUse(current, draft.label, id)) {
        error = "A preset with that name already exists.";
        return current;
      }
      const entry = { id, label: draft.label, durations: draft.durations };
      if (draft.id) {
        if (!current.customPresets.some((preset) => preset.id === id)) {
          error = "This preset was deleted in another tab.";
          return current;
        }
        const customPresets = current.customPresets.map((preset) => preset.id === id ? entry : preset);
        return current.preset === id ? refreshIdleTimer({ ...current, customPresets }) : { ...current, customPresets };
      }
      return refreshIdleTimer({ ...current, preset: id, customPresets: [...current.customPresets, entry] });
    });

    if (!error) {
      closeEditor();
      if (next.preset === id && isInProgress(next.timer)) setNotice("Preset applies to the next phase.");
    }
    return error;
  }

  function deletePreset(entry: CustomPreset) {
    setPending({
      title: "Delete custom preset?",
      message: `“${entry.label}” will be removed from your saved presets.`,
      button: "Delete preset",
      confirm: () => {
        void transact((current) => {
          const customPresets = current.customPresets.filter((preset) => preset.id !== entry.id);
          return current.preset === entry.id
            ? refreshIdleTimer({ ...current, preset: "pomodoro", customPresets })
            : { ...current, customPresets };
        });
        if (editor?.id === entry.id) closeEditor();
        document.getElementById("create-preset-button")?.focus();
      },
    });
  }

  return (
    <div className="app-shell" data-theme={dark ? "dark" : "light"} data-view={view} onClickCapture={() => {
      if (data.soundEnabled && data.volume > 0) void armAudio();
    }}>
      <aside className="sidebar" aria-label="Sidebar">
        <button className="brand" onClick={() => navigate("Timer")} aria-label="Pomodoro Focus home">
          <TomatoMark className="brand-mark" />
          <span><strong>Pomodoro</strong><span>Focus</span></span>
        </button>

        <nav className="navigation" aria-label="Main navigation">
          {navigation.map(({ name, icon: Icon }) => (
            <button key={name} className="nav-button" aria-current={view === name ? "page" : undefined} onClick={() => navigate(name)}>
              <Icon aria-hidden="true" />
              <span>{name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-plant" aria-hidden="true" />

        <button className="theme-toggle" role="switch" aria-checked={dark} onClick={() => void transact((current) => ({ ...current, dark: !current.dark }))}>
          <Moon aria-hidden="true" />
          <span>Dark Mode</span>
          <span className="switch-track" aria-hidden="true"><span /></span>
        </button>
      </aside>

      <main className="workspace">
        <header className="workspace-header">
          <div>
            <h1>{view === "Timer" ? <>Stay Focused <WaveIcon /></> : view}</h1>
            <p hidden={Boolean(status)}>{view === "Timer" ? "Work in focused sessions, take short breaks, and get more done." : view === "Sessions" ? "Review your completed focus sessions and breaks." : "Adjust timer presets, cycle preferences, and sound."}</p>
            <p className={status ? "dashboard-status" : "visually-hidden"} role="status">{status}</p>
          </div>
          <div className="preset-control">
            <TomatoFruit className="preset-tomato" />
            <select aria-label="Timer preset" value={preset} onChange={(event) => void choosePreset(event.target.value)}>
              <optgroup label="Built-in presets">
                {builtInPresets.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
              </optgroup>
              {data.customPresets.length > 0 && <optgroup label="Custom presets">
                {data.customPresets.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
              </optgroup>}
              <option value="create-preset">Create custom preset…</option>
            </select>
            <ChevronDown className="preset-chevron" aria-hidden="true" />
          </div>
        </header>

        {view === "Timer" && (
          <div className="dashboard-grid">
            <section className="timer-section" aria-label="Pomodoro timer">
              <div className="dial">
                <div className="dial-art" aria-hidden="true" />
                <svg className="dial-ring" viewBox="0 0 560 560" aria-hidden="true">
                  <defs>
                    <linearGradient id="track-gradient" x2="1" y2="1">
                      <stop stopColor="var(--ring-track)" />
                      <stop offset="1" stopColor="var(--ring-track-end)" />
                    </linearGradient>
                    <linearGradient id="progress-gradient" x2="1" y2=".8">
                      <stop stopColor="var(--ring-green-light)" />
                      <stop offset=".6" stopColor="var(--ring-green)" />
                      <stop offset="1" stopColor="var(--ring-green-light)" />
                    </linearGradient>
                  </defs>
                  <circle cx="280" cy="280" r="270" pathLength="100" stroke="url(#track-gradient)" />
                  <circle cx="280" cy="280" r="270" pathLength="100" stroke="url(#progress-gradient)" strokeDasharray={`${89.1 * remaining / timer.duration} 100`} strokeLinecap="round" transform="rotate(-86.5 280 280)" />
                </svg>
                <div className="phase-pill"><PhaseIcon aria-hidden="true" />{phaseLabels[timer.phase]}</div>
                <div className="countdown" role="timer" aria-live="off" aria-label={`${phaseLabels[timer.phase]} time remaining`}>{formatTime(remaining)}</div>
                <p className="timer-caption">{timer.phase === "focus" ? "Focus Time" : "Break Time"}</p>
              </div>

              <div className="timer-controls" aria-label="Timer controls">
                <button className="round-button" aria-label="Reset timer" onClick={() => discardTimer("Reset timer", (current) => ({ ...current, timer: newTimer(current, current.timer.phase) }))}><RotateCcw aria-hidden="true" /></button>
                <button className="round-button main-control" aria-label={running ? "Pause timer" : isInProgress(timer) ? "Resume timer" : "Start timer"} onClick={startOrPause}>
                  {running ? <PauseIcon aria-hidden="true" /> : <Play aria-hidden="true" />}
                </button>
                <button className="round-button" aria-label="Skip to next phase" onClick={() => discardTimer("Skip phase", skipPhase)}><SkipForward aria-hidden="true" /></button>
              </div>

              <div className="phase-options" aria-label="Timer phases">
                {phases.map((phase) => {
                  const Icon = phaseIcons[phase];
                  return (
                    <button key={phase} className="phase-option" aria-pressed={timer.phase === phase} onClick={() => selectPhase(phase)}>
                      <Icon aria-hidden="true" />
                      <strong>{phaseLabels[phase]}</strong>
                      <span>{phase === timer.phase ? timer.duration / 60_000 : durations[phase]} min</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <aside className="summary" aria-label="Session summary">
              <section className="session-highlight">
                <FocusIcon className="highlight-target" aria-hidden="true" />
                <div>
                  <h2>Focus Sessions</h2>
                  <div className="highlight-count"><span className={focusSessions.length === 1 ? "single-count" : undefined}>{focusSessions.length}</span><span className="count-rays" aria-hidden="true" /></div>
                </div>
              </section>

              <section className="summary-card today-card">
                <h2><Calendar aria-hidden="true" />Today</h2>
                <dl className="daily-rows">
                  <div><CircleCheck aria-hidden="true" /><dt>Focus Sessions</dt><dd>{focusSessions.length}</dd></div>
                  <div><Clock aria-hidden="true" /><dt>Focus Time</dt><dd>{focusMinutes} min</dd></div>
                  <div><CoffeeIcon aria-hidden="true" /><dt>Break Time</dt><dd>{breakMinutes} min</dd></div>
                </dl>
              </section>

              <section className="summary-card progress-card">
                <h2>Today&apos;s Progress</h2>
                <p>{focusSessions.length} / {goal} sessions</p>
                <div className="progress-track" role="progressbar" aria-label="Daily focus goal" aria-valuenow={Math.min(focusSessions.length, goal)} aria-valuemax={goal} aria-valuetext={`${focusSessions.length} of ${goal} sessions`}>
                  <span style={{ width: `${Math.min(1, focusSessions.length / goal) * 100}%` }} />
                </div>
              </section>
            </aside>
          </div>
        )}

        {view === "Sessions" && (
          <section className="summary-card detail-panel">
            <h2><Calendar aria-hidden="true" />Session history</h2>
            {data.sessions.length ? (
              <ul className="session-list">
                {data.sessions.map((session) => {
                  const Icon = phaseIcons[session.phase];
                  return (
                    <li key={session.id}>
                      <Icon aria-hidden="true" />
                      <div><strong>{phaseLabels[session.phase]}</strong><time dateTime={new Date(session.finishedAt).toISOString()}>{sessionDate.format(session.finishedAt)}</time></div>
                      <span>{session.minutes} min</span>
                    </li>
                  );
                })}
              </ul>
            ) : <p>Completed sessions will appear here.</p>}
          </section>
        )}

        {view === "Settings" && <SettingsPanel
          dashboard={data} editor={editor} onCreate={createPreset} onEdit={setEditor} onDelete={deletePreset}
          onSave={savePreset} onCloseEditor={closeEditor} onTestSound={testSound}
          onPreferences={updatePreferences}
        />}
      </main>

      <dialog ref={dialog} className="confirm-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-description" onClose={(event) => {
        if (event.currentTarget.returnValue === "confirm") pending?.confirm();
        event.currentTarget.returnValue = "";
        setPending(null);
      }}>
        {pending && <form method="dialog">
          <h2 id="confirm-title">{pending.title}</h2>
          <p id="confirm-description">{pending.message}</p>
          <div className="action-row">
            <button type="submit" value="cancel" className="action-button" autoFocus>Cancel</button>
            <button type="submit" value="confirm" className="action-button danger-action">{pending.button}</button>
          </div>
        </form>}
      </dialog>
    </div>
  );
}
