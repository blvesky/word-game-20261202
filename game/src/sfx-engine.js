// The one place that touches the WebAudio graph: every cue is a short phrase
// of shaped notes (attack + exponential decay, never a bare tone), built on
// first use — browsers only allow audio after a gesture — and silent when
// audio is unavailable. The game never depends on sound.
export function createSfxEngine() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = AC ? new AC() : null;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** One shaped note: quick attack, exponential decay to silence. */
  function note(freq, at, dur, type = 'triangle', gain = 0.08) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(0.0001, ac.currentTime + at);
      amp.gain.exponentialRampToValueAtTime(gain, ac.currentTime + at + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + at + dur);
      osc.connect(amp);
      amp.connect(ac.destination);
      osc.start(ac.currentTime + at);
      osc.stop(ac.currentTime + at + dur + 0.02);
    } catch {
      // Silence is fine; the game never depends on sound.
    }
  }

  const PHRASES = {
    accept: [[660, 0, 0.12], [880, 0.09, 0.16]],
    cargo: [[523, 0, 0.1], [659, 0.08, 0.1], [784, 0.16, 0.2]],
    reject: [[140, 0, 0.18]],
    shunt: [[440, 0, 0.1], [330, 0.09, 0.14]],
    arrived: [[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.22], [1047, 0.36, 0.3]],
    stalled: [[330, 0, 0.2], [220, 0.18, 0.3]],
  };

  return {
    play(kind) {
      for (const [freq, at, dur] of PHRASES[kind] ?? []) note(freq, at, dur);
    },
    setMuted(value) { muted = value; },
    isMuted() { return muted; },
  };
}
