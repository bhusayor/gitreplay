function makeLoop(context: AudioContext) {
  const beat = 60 / 114;
  const sampleRate = 24_000;
  const loop = context.createBuffer(1, Math.round(16 * beat * sampleRate), sampleRate);
  const samples = loop.getChannelData(0);
  const chords = [[43, 59, 62, 66, 69], [40, 55, 59, 62, 66], [48, 55, 59, 64, 67], [50, 57, 60, 64, 66]];
  const tau = 2 * Math.PI;
  let noiseSeed = 101;

  function mix(when: number, duration: number, wave: (time: number) => number) {
    const start = Math.round(when * sampleRate);
    for (let frame = 0; frame < duration * sampleRate; frame++) {
      const time = frame / sampleRate;
      const tail = Math.min(1, (duration - time) / .016);
      samples[(start + frame) % samples.length] += wave(time) * tail;
    }
  }

  function pluck(note: number, when: number, duration: number, volume: number, brightness: number) {
    const frequency = 440 * 2 ** ((note - 69) / 12);
    mix(when, duration, time => {
      const phase = tau * time * frequency;
      const envelope = Math.min(1, time / .009) * Math.exp(-5 * time / duration);
      return (Math.sin(phase) + brightness * (Math.sin(phase * 2) + .4 * Math.sin(phase * 3))) * volume * envelope;
    });
  }

  function kick(when: number, volume: number) {
    mix(when, .30, time =>
      Math.sin(tau * (48 * time + 2.2 * (1 - Math.exp(-55 * time)))) * Math.min(1, time / .004) * Math.exp(-15 * time) * volume);
  }

  function percussion(when: number, duration: number, volume: number, snare = false) {
    let last = 0;
    mix(when, duration, time => {
      noiseSeed = (Math.imul(noiseSeed, 1664525) + 1013904223) >>> 0;
      const noise = noiseSeed / 2147483648 - 1;
      const edge = noise - last;
      last = noise;
      const texture = snare ? .7 * noise + .26 * Math.sin(tau * 187 * time) : edge * .5;
      return texture * Math.min(1, time / .003) * Math.exp(-4.2 * time / duration) * volume;
    });
  }

  for (const [bar, chord] of chords.entries()) {
    const start = bar * 4 * beat;
    [0, 1.55, 2.5, 3.55].forEach((step, index) => kick(start + step * beat, index === 0 ? .44 : .30));
    [1, 3].forEach(step => percussion(start + step * beat, .20, .31, true));
    [0, .56, 1.28, 1.56, 2, 2.56, 3.28, 3.56].forEach((step, index) =>
      percussion(start + step * beat, index % 2 ? .12 : .04, index % 2 ? .13 : .075));
    [0, .75, 1.56, 2.5, 3.28, 3.64].forEach((step, index) =>
      pluck(chord[0] + [0, 0, 12, 0, 7, 12][index], start + step * beat, beat * .67, .24, .24));
    [.56, 1.78, 2.57, 3.56].forEach(step =>
      chord.slice(1).forEach(note => pluck(note, start + step * beat, beat * .8, .061, .42)));
    const hook = bar % 2 === 0 ? [71, 74, 76, 79] : [78, 74, 71, 69];
    [.27, 1.26, 2.02, 3.11].forEach((step, index) =>
      pluck(hook[index], start + step * beat, beat * .71, .08, .22));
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
      gain.gain.setTargetAtTime(on ? 0.50 : 0, context.currentTime, 0.07);
    },
    close: () => context.close(),
  };
}
