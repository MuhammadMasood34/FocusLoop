"use client";

import { Clock } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  maxDurationMinutes, maxPresetNameLength, phaseLabels, phases,
  type CustomPreset, type Dashboard, type DashboardPreferences, type Durations,
} from "./timer";

export type PresetDraft = { id?: string; label: string; durations: Durations };

type Props = {
  dashboard: Dashboard;
  editor: PresetDraft | null;
  onCreate: () => void;
  onEdit: (preset: CustomPreset) => void;
  onDelete: (preset: CustomPreset) => void;
  onSave: (draft: PresetDraft) => Promise<string>;
  onCloseEditor: () => void;
  onPreferences: (preferences: DashboardPreferences) => void;
  onTestSound: () => Promise<string>;
};

export function PresetEditor({ initial, onSave, onCancel, title }: {
  initial: PresetDraft;
  onSave: Props["onSave"];
  onCancel: () => void;
  title?: string;
}) {
  const nameInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => nameInput.current?.focus(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const label = String(form.get("name") ?? "").trim();
    if (!label) {
      setError("Enter a preset name.");
      nameInput.current?.focus();
      return;
    }

    const durations = { focus: Number(form.get("focus")), short: Number(form.get("short")), long: Number(form.get("long")) };
    setSaving(true);
    const problem = await onSave({ id: initial.id, label, durations });
    if (problem) {
      setError(problem);
      setSaving(false);
      nameInput.current?.focus();
    }
  }

  return (
    <form className="preset-editor" aria-label={title ?? (initial.id ? "Edit custom preset" : "Create custom preset")} onSubmit={submit}>
      <h3>{title ?? (initial.id ? "Edit custom preset" : "Create custom preset")}</h3>
      <label className="preset-name">Preset name
        <input ref={nameInput} name="name" defaultValue={initial.label} maxLength={maxPresetNameLength} required aria-describedby={error ? "preset-error" : undefined} />
      </label>
      <div className="settings-grid preset-fields">
        {phases.map((phase) => (
          <label key={phase}>{phaseLabels[phase]} (minutes)
            <input name={phase} type="number" min={1} max={maxDurationMinutes} step={1} defaultValue={initial.durations[phase]} required />
          </label>
        ))}
      </div>
      <p id="preset-error" className="form-feedback error-text" role="alert">{error}</p>
      <div className="action-row">
        <button type="submit" className="action-button primary-action" disabled={saving}>Save preset</button>
        <button type="button" className="action-button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export function SettingsPanel({ dashboard: data, editor, onCreate, onEdit, onDelete, onSave, onCloseEditor, onPreferences, onTestSound }: Props) {
  const [soundFeedback, setSoundFeedback] = useState("");

  return (
    <div className="settings-panels">
      <section className="summary-card detail-panel">
        <h2><Clock aria-hidden="true" />Timer settings</h2>
        <div className="settings-grid">
          <label>Daily focus goal
            <select value={data.goal} onChange={(event) => onPreferences({ goal: Number(event.target.value) })}>
              {Array.from({ length: 20 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}
            </select>
          </label>
          <label>Focus sessions before a long break
            <select value={data.longBreakEvery} onChange={(event) => onPreferences({ longBreakEvery: Number(event.target.value) })}>
              {Array.from({ length: 10 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}
            </select>
          </label>
          <label className="setting-check"><input type="checkbox" role="switch" checked={data.autoStartBreaks} onChange={(event) => onPreferences({ autoStartBreaks: event.target.checked })} />Auto-start breaks</label>
          <label className="setting-check"><input type="checkbox" role="switch" checked={data.autoStartFocus} onChange={(event) => onPreferences({ autoStartFocus: event.target.checked })} />Auto-start focus sessions</label>
        </div>
      </section>

      <section className="summary-card detail-panel">
        <h2>Completion sound</h2>
        <div className="settings-grid">
          <label className="setting-check"><input type="checkbox" role="switch" checked={data.soundEnabled} onChange={(event) => onPreferences({ soundEnabled: event.target.checked })} />Play a chime on completion</label>
          <label htmlFor="completion-volume"><span>Volume <span className="volume-value" aria-hidden="true">{data.volume}%</span></span>
            <input id="completion-volume" type="range" min="0" max="100" value={data.volume} onChange={(event) => onPreferences({ volume: Number(event.target.value) })} />
          </label>
        </div>
        <div className="action-row">
          <button type="button" className="action-button" onClick={async () => setSoundFeedback(await onTestSound())}>Test sound</button>
          <p className="form-feedback" role="status">{soundFeedback}</p>
        </div>
      </section>

      <section className="summary-card detail-panel">
        <div className="panel-heading">
          <h2>Custom presets</h2>
          <button id="create-preset-button" type="button" className="action-button primary-action" onClick={onCreate}>Create custom preset</button>
        </div>
        {editor && <PresetEditor key={editor.id ?? "new"} initial={editor} onSave={onSave} onCancel={onCloseEditor} />}
        {data.customPresets.length > 0 && (
          <ul className="preset-list">
            {data.customPresets.map((preset) => (
              <li key={preset.id}>
                <div><strong>{preset.label}</strong><span>{preset.durations.focus} min focus · {preset.durations.short} min short break · {preset.durations.long} min long break</span></div>
                <div className="action-row">
                  <button type="button" className="action-button" aria-label={`Edit ${preset.label}`} onClick={() => onEdit(preset)}>Edit</button>
                  <button type="button" className="action-button" aria-label={`Delete ${preset.label}`} onClick={() => onDelete(preset)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
