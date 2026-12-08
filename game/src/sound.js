// All sound is synthesised with WebAudio — whistles, kick thumps, a rising crowd for a goal —
// so the game needs no audio files and stays silent until the first key press or click,
// which is when browsers allow a context to start.

/** A small synth for the game's sounds; every method is safe to call before it is unlocked. */
export function createSound() {
  let context = null;
  let noiseBuffer = null;

  /** Create the context on the first user gesture; later calls do nothing. */
  function unlock() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    context = new AudioCtor();
    const length = context.sampleRate * 1.2;
    noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
  }

  /** One whistle blast of the given length: a shrill tone with a fast wobble. */
  function blast(duration, when) {
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const wobble = context.createOscillator();
    const wobbleGain = context.createGain();
    osc.type = 'square';
    osc.frequency.value = 2350;
    wobble.frequency.value = 38;
    wobbleGain.gain.value = 260;
    wobble.connect(wobbleGain);
    wobbleGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
    gain.gain.setValueAtTime(0.08, start + duration - 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    wobble.start(start);
    osc.stop(start + duration);
    wobble.stop(start + duration);
  }

  /** The referee's whistle: one blast, or three short ones for full time. */
  function whistle(times) {
    if (!context) return;
    if (times === 3) {
      blast(0.16, 0);
      blast(0.16, 0.24);
      blast(0.5, 0.48);
    } else {
      blast(0.32, 0);
    }
  }

  /** The thump of boot on ball; harder kicks sound deeper and louder. */
  function kick(power) {
    if (!context) return;
    const start = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const strength = Math.min(1, power / 900);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 - strength * 60, start);
    osc.frequency.exponentialRampToValueAtTime(42, start + 0.1);
    gain.gain.setValueAtTime(0.12 + strength * 0.2, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + 0.14);
  }

  /** The crowd's roar for a goal: filtered noise swelling up and settling back. */
  function cheer() {
    if (!context) return;
    const start = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(500, start);
    filter.frequency.linearRampToValueAtTime(1100, start + 0.35);
    filter.frequency.linearRampToValueAtTime(700, start + 1.6);
    filter.Q.value = 0.7;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.34, start + 0.3);
    gain.gain.setValueAtTime(0.34, start + 1.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.1);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(start);
    source.stop(start + 2.2);
  }

  /** A soft click for buttons and menu keys. */
  function click() {
    if (!context) return;
    const start = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.1, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + 0.08);
  }

  return { unlock, whistle, kick, cheer, click };
}
