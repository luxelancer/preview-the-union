/* The stamp's dry knock, made on the spot. It is heard only by a guest whose
   music is playing, so the music button switches both. */

let context: AudioContext | undefined;

// Browsers allow sound only from a tap, so the tap that starts the song calls this.
export function allowThud() {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") context.resume().catch(() => {});
  } catch {
    // Without it the stamp is silent.
  }
}

function knock(out: AudioContext, at: number) {
  const fade = (peak: number, time: number) => {
    const gain = out.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0004, at + time);
    gain.connect(out.destination);
    return gain;
  };
  // A short low body, and a wooden middle that small speakers can carry.
  for (const [from, to, peak, time] of [
    [128, 62, 0.5, 0.17],
    [330, 210, 0.16, 0.06],
  ]) {
    const tone = out.createOscillator();
    tone.frequency.setValueAtTime(from, at);
    tone.frequency.exponentialRampToValueAtTime(to, at + time / 2);
    tone.connect(fade(peak, time));
    tone.start(at);
    tone.stop(at + time);
  }
  // The touch of the paper.
  const paper = out.createBufferSource(),
    muffle = out.createBiquadFilter();
  paper.buffer = out.createBuffer(1, out.sampleRate * 0.08, out.sampleRate);
  const noise = paper.buffer.getChannelData(0);
  noise.forEach((_, i) => (noise[i] = Math.random() * 2 - 1));
  muffle.frequency.value = 1100;
  paper.connect(muffle).connect(fade(0.26, 0.045));
  paper.start(at);
}

// Sounds in `wait` milliseconds, unless the music has been stopped by then.
// Returns a function that calls it off.
export function thud(wait: number) {
  const due = performance.now() + wait;
  // Asleep since the last time, if the stamp has struck before.
  if (context?.state === "suspended") context.resume().catch(() => {});
  const timer = setTimeout(
    () => {
      const music = document.querySelector("audio");
      if (!context || context.state !== "running" || !music || music.paused)
        return;
      const left = (due - performance.now()) / 1000;
      // A knock that comes late is worse than none.
      if (left < -0.05) return;
      const lag = context.outputLatency || 0;
      knock(context, context.currentTime + Math.max(0, left - lag));
      // Its sound can rest until the stamp strikes again.
      setTimeout(() => void context?.suspend(), 1500);
    },
    Math.max(0, wait - 120),
  );
  return () => clearTimeout(timer);
}
