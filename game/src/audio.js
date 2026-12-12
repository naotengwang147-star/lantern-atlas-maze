// Tiny synthesized sound: no audio files, just oscillators for pickups and peril.
const NOTES = {
  shard: [880, 1318],
  key: [659, 988],
  gate: [392, 587],
  torch: [523, 784],
  pulse: [440, 440],
  chalk: [740],
  bump: [150],
  caught: [330, 196, 147],
  finish: [523, 659, 784, 1046],
};

export function createAudio() {
  let context = null;
  let muted = false;
  return {
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    play(event) {
      if (muted || !NOTES[event]) return;
      try {
        context = context || new (window.AudioContext || window.webkitAudioContext)();
        if (context.state === 'suspended') context.resume();
        NOTES[event].forEach((frequency, index) => {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          const start = context.currentTime + index * 0.09;
          oscillator.type = event === 'bump' || event === 'caught' ? 'sawtooth' : 'sine';
          oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0.12, start);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
          oscillator.connect(gain).connect(context.destination);
          oscillator.start(start);
          oscillator.stop(start + 0.24);
        });
      } catch {
        // Sound is decoration; a silent browser still plays the whole game.
      }
    },
  };
}
