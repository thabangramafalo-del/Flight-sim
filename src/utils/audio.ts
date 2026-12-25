// Self-contained Airbus A320-200 Sound Manager (Web Audio API + SpeechSynthesis)
// Zero external audio files required.

class A320SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private eng1OscLow: OscillatorNode | null = null;
  private eng1OscHigh: OscillatorNode | null = null;
  private eng1Gain: GainNode | null = null;
  private eng2OscLow: OscillatorNode | null = null;
  private eng2OscHigh: OscillatorNode | null = null;
  private eng2Gain: GainNode | null = null;
  private apuOsc: OscillatorNode | null = null;
  private apuGain: GainNode | null = null;
  private continuousStarted = false;
  private volume = 0.7;
  private lastBankAlertMs = 0;
  private lastPullUpMs = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureContinuousNodes(ctx: AudioContext) {
    if (this.continuousStarted || !this.masterGain) return;

    try {
      // Engine 1 twin turbine (low hum + fan whine)
      this.eng1Gain = ctx.createGain();
      this.eng1Gain.gain.value = 0;
      this.eng1OscLow = ctx.createOscillator();
      this.eng1OscLow.type = 'sawtooth';
      this.eng1OscLow.frequency.value = 55;
      const eng1Filter = ctx.createBiquadFilter();
      eng1Filter.type = 'lowpass';
      eng1Filter.frequency.value = 180;
      this.eng1OscLow.connect(eng1Filter);
      eng1Filter.connect(this.eng1Gain);

      this.eng1OscHigh = ctx.createOscillator();
      this.eng1OscHigh.type = 'sine';
      this.eng1OscHigh.frequency.value = 260;
      const eng1HighTrim = ctx.createGain();
      eng1HighTrim.gain.value = 0.16;
      this.eng1OscHigh.connect(eng1HighTrim);
      eng1HighTrim.connect(this.eng1Gain);
      this.eng1Gain.connect(this.masterGain);

      // Engine 2 twin turbine (slightly detuned for realistic beating hum)
      this.eng2Gain = ctx.createGain();
      this.eng2Gain.gain.value = 0;
      this.eng2OscLow = ctx.createOscillator();
      this.eng2OscLow.type = 'sawtooth';
      this.eng2OscLow.frequency.value = 57.5;
      const eng2Filter = ctx.createBiquadFilter();
      eng2Filter.type = 'lowpass';
      eng2Filter.frequency.value = 190;
      this.eng2OscLow.connect(eng2Filter);
      eng2Filter.connect(this.eng2Gain);

      this.eng2OscHigh = ctx.createOscillator();
      this.eng2OscHigh.type = 'sine';
      this.eng2OscHigh.frequency.value = 268;
      const eng2HighTrim = ctx.createGain();
      eng2HighTrim.gain.value = 0.16;
      this.eng2OscHigh.connect(eng2HighTrim);
      eng2HighTrim.connect(this.eng2Gain);
      this.eng2Gain.connect(this.masterGain);

      // APU whine
      this.apuGain = ctx.createGain();
      this.apuGain.gain.value = 0;
      this.apuOsc = ctx.createOscillator();
      this.apuOsc.type = 'triangle';
      this.apuOsc.frequency.value = 415;
      const apuFilter = ctx.createBiquadFilter();
      apuFilter.type = 'bandpass';
      apuFilter.frequency.value = 420;
      apuFilter.Q.value = 3;
      this.apuOsc.connect(apuFilter);
      apuFilter.connect(this.apuGain);
      this.apuGain.connect(this.masterGain);

      this.eng1OscLow.start();
      this.eng1OscHigh.start();
      this.eng2OscLow.start();
      this.eng2OscHigh.start();
      this.apuOsc.start();
      this.continuousStarted = true;
    } catch {
      // Ignore audio init errors before user gesture
    }
  }

  /** Smoothly scales twin-engine turbine hum/whine and APU whine every simulation tick */
  updateContinuous(
    eng1N1: number,
    eng2N1: number,
    apuRunning: boolean,
    soundEnabled: boolean,
    volume = 0.7,
    isPaused = false
  ) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(soundEnabled && !isPaused ? this.volume : 0, now, 0.08);

    if (!soundEnabled || isPaused) {
      if (this.eng1Gain) this.eng1Gain.gain.setTargetAtTime(0, now, 0.08);
      if (this.eng2Gain) this.eng2Gain.gain.setTargetAtTime(0, now, 0.08);
      if (this.apuGain) this.apuGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    this.ensureContinuousNodes(this.ctx);

    if (this.eng1OscLow && this.eng1OscHigh && this.eng1Gain) {
      const f1 = Math.max(0, Math.min(1, eng1N1 / 100));
      this.eng1OscLow.frequency.setTargetAtTime(48 + f1 * 115, now, 0.1);
      this.eng1OscHigh.frequency.setTargetAtTime(210 + f1 * 920, now, 0.1);
      this.eng1Gain.gain.setTargetAtTime(eng1N1 > 1 ? 0.025 + f1 * 0.11 : 0, now, 0.12);
    }

    if (this.eng2OscLow && this.eng2OscHigh && this.eng2Gain) {
      const f2 = Math.max(0, Math.min(1, eng2N1 / 100));
      this.eng2OscLow.frequency.setTargetAtTime(50 + f2 * 118, now, 0.1);
      this.eng2OscHigh.frequency.setTargetAtTime(218 + f2 * 940, now, 0.1);
      this.eng2Gain.gain.setTargetAtTime(eng2N1 > 1 ? 0.025 + f2 * 0.11 : 0, now, 0.12);
    }

    if (this.apuGain && this.apuOsc) {
      this.apuOsc.frequency.setTargetAtTime(apuRunning ? 415 : 220, now, 0.25);
      this.apuGain.gain.setTargetAtTime(apuRunning ? 0.028 : 0, now, 0.25);
    }
  }

  unlockAudio(soundEnabled: boolean, volume = 0.7) {
    this.volume = volume;
    if (!soundEnabled) return;
    const ctx = this.ensureContext();
    if (ctx) this.ensureContinuousNodes(ctx);
  }

  playSwitchClick(enabled: boolean, soundEnabled = true) {
    if (!soundEnabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      this.ensureContinuousNodes(ctx);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(enabled ? 820 : 600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(enabled ? 1250 : 380, ctx.currentTime + 0.045);

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {}
  }

  playFlapClunk(soundEnabled = true) {
    if (!soundEnabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(95, ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch {}
  }

  playGearClunk(down: boolean, soundEnabled = true) {
    if (!soundEnabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(down ? 140 : 190, now);
      osc.frequency.exponentialRampToValueAtTime(down ? 55 : 260, now + 0.25);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch {}
  }

  playButtonBeep(soundEnabled = true) {
    if (!soundEnabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      this.ensureContinuousNodes(ctx);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.075);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch {}
  }

  /** Airbus single chime Master Caution */
  playMasterCaution(soundEnabled = true) {
    if (!soundEnabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(520, now + 0.14);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.36);
    } catch {}
  }

  /** Airbus triple-chime Master Warning */
  playMasterWarning(soundEnabled = true) {
    if (!soundEnabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;

      for (let i = 0; i < 3; i++) {
        const time = ctx.currentTime + i * 0.16;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, time);
        gain.gain.setValueAtTime(0.12, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(time);
        osc.stop(time + 0.12);
      }
    } catch {}
  }

  playApuStart(soundEnabled = true) {
    if (!soundEnabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      this.ensureContinuousNodes(ctx);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(420, ctx.currentTime + 2.2);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 1.1);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.5);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
      osc.stop(ctx.currentTime + 2.6);
    } catch {}
  }

  speakGpws(phrase: string, soundEnabled = true, volume = 0.85, urgent = false) {
    if (!soundEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const now = Date.now();
    if (phrase === 'Bank angle') {
      if (now - this.lastBankAlertMs < 4000) return;
      this.lastBankAlertMs = now;
    }
    if (phrase === 'Pull up') {
      if (now - this.lastPullUpMs < 3500) return;
      this.lastPullUpMs = now;
    }
    try {
      if (urgent) window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(phrase);
      utter.rate = urgent ? 1.15 : 1.02;
      utter.pitch = urgent ? 1.05 : 0.85;
      utter.volume = Math.max(0.1, Math.min(1, volume));
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  speakAtc(text: string, soundEnabled = true, volume = 0.85) {
    if (!soundEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/^ATC:\s*/i, '').replace(/\*+/g, '');
      const utter = new SpeechSynthesisUtterance(cleaned);
      utter.rate = 1.08;
      utter.pitch = 0.96;
      utter.volume = Math.max(0.1, Math.min(1, volume));
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  stopAll() {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
    } catch {}
  }
}

export const cockpitAudio = new A320SoundManager();
