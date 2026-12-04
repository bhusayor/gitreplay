function makeLoop(context: AudioContext) {
  const beat = 60 / 96;
  const sampleRate = 24_000;
  const loop = context.createBuffer(1, Math.round(32 * beat * sampleRate), sampleRate);
  const samples = loop.getChannelData(0);
  const chords = [[45, 57, 60, 64, 67], [41, 57, 60, 64, 69], [48, 55, 59, 62, 64], [43, 55, 57, 62, 67]];
  const tau = 2 * Math.PI;

  function tone(note: number, when: number, duration: number, volume: number, attack: number, timbre: number) {
    const offset = Math.round(when * sampleRate);
    const frames = Math.round(duration * sampleRate);
    const frequency = 440 * 2 ** ((note - 69) / 12);
    for (let i = 0; i < frames; i++) {
      const time = i / sampleRate;
      const phase = tau * time * frequency;
      const envelope = Math.min(1, time / attack) * (1 - time / duration) ** 2;
      const position = (offset + i) % samples.length;
      samples[position] += (Math.sin(phase) + timbre * Math.sin(phase * 2.005)) * volume * envelope;
    }
  }

  for (const [section, chord] of chords.entries()) {
    const start = section * 8 * beat;
    chord.slice(1).forEach((note, index) => tone(note, start + index * 0.035, beat * 8.2, 0.043, 0.55, 0.08));
    [0, 3, 4, 6.5].forEach((step) => tone(chord[0] - 12, start + step * beat, beat * 1.4, 0.18, 0.027, 0.13));
    [0.5, 1.5, 2.75, 4.5, 5.5, 7].forEach((step, index) => {
      const note = chord[1 + (index * 3 + section) % 4] + 12;
      tone(note, start + step * beat, beat * 1.55, 0.066, 0.02, 0.23);
      tone(note, start + (step + 0.75) * beat, beat * 1.25, 0.022, 0.02, 0.12);
    });
  }
  return loop;
}

export function createReplaySound() {
  const context = new AudioContext();
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.connect(context.destination);
  const source = context.createBufferSource();
  source.buffer = makeLoop(context);
  source.loop = true;
  source.connect(gain);
  source.start();

  return {
    resume: () => context.resume(),
    setAudible(on: boolean) {
      gain.gain.setTargetAtTime(on ? 0.56 : 0, context.currentTime, 0.07);
    },
    close: () => context.close(),
  };
}
