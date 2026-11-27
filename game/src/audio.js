// All sound is synthesized with WebAudio: no audio files, no network.
// One file, one job: every gobble, chirp, thud and fanfare the game plays.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, start, duration, type, volume, slideTo) {
    if (muted || !ensure()) return;
    try {
      if (context.state === 'suspended') void context.resume();
      const osc = context.createOscillator();
      const gain = context.createGain();
      const t = context.currentTime + start;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + duration);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + duration + 0.05);
    } catch {
      // Sound is garnish: a failed beep never breaks the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    click() {
      tone(660, 0, 0.07, 'square', 0.25);
    },
    // A gobble is three quick low clucks, falling in pitch.
    gobble() {
      tone(320, 0, 0.09, 'sawtooth', 0.35, 210);
      tone(300, 0.11, 0.09, 'sawtooth', 0.35, 190);
      tone(270, 0.22, 0.14, 'sawtooth', 0.35, 150);
    },
    pickup() {
      tone(880, 0, 0.08, 'sine', 0.4);
      tone(1318, 0.07, 0.12, 'sine', 0.35);
    },
    golden() {
      tone(880, 0, 0.08, 'sine', 0.4);
      tone(1108, 0.07, 0.08, 'sine', 0.4);
      tone(1318, 0.14, 0.08, 'sine', 0.4);
      tone(1760, 0.21, 0.18, 'sine', 0.4);
    },
    hit() {
      tone(160, 0, 0.22, 'sawtooth', 0.5, 60);
      tone(90, 0.02, 0.25, 'square', 0.3, 45);
    },
    knife() {
      tone(1400, 0, 0.16, 'sine', 0.18, 500);
    },
    spotted() {
      tone(220, 0, 0.12, 'square', 0.4, 440);
      tone(440, 0.12, 0.18, 'square', 0.4, 660);
    },
    dash() {
      tone(500, 0, 0.12, 'sine', 0.25, 900);
    },
    hide() {
      tone(400, 0, 0.1, 'triangle', 0.3, 300);
      tone(300, 0.1, 0.14, 'triangle', 0.3, 200);
    },
    stageClear() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((freq, index) => tone(freq, index * 0.09, 0.16, 'triangle', 0.4));
    },
    caught() {
      const notes = [392, 330, 262, 196];
      notes.forEach((freq, index) => tone(freq, index * 0.16, 0.22, 'sawtooth', 0.35));
    },
    escaped() {
      const notes = [523, 659, 784, 1046, 1318, 1568];
      notes.forEach((freq, index) => tone(freq, index * 0.1, 0.22, 'triangle', 0.4));
    },
  };
}
