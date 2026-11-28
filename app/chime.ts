export class CompletionChime {
  private context: AudioContext | undefined;

  get ready() {
    return this.context?.state === "running";
  }

  async arm() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      this.context ??= new AudioContext();
      if (!this.ready) {
        await Promise.race([
          this.context.resume(),
          new Promise<void>((resolve) => { timer = setTimeout(resolve, 1_000); }),
        ]);
      }
      return this.ready;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  play(volume: number) {
    const audio = this.context;
    if (!audio || !this.ready || volume === 0) return;
    const start = audio.currentTime + 0.02;
    const notes = [523.25, 659.25, 783.99];

    for (const [index, frequency] of notes.entries()) {
      const time = start + index * 0.2;
      const note = audio.createOscillator();
      const envelope = audio.createGain();
      note.type = "sine";
      note.frequency.value = frequency;
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(0.16 * volume / 100, time + 0.045);
      envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.56);
      note.connect(envelope).connect(audio.destination);
      note.start(time);
      note.stop(time + 0.57);
    }
  }

  close() {
    if (this.context && this.context.state !== "closed") void this.context.close().catch(() => undefined);
  }
}
