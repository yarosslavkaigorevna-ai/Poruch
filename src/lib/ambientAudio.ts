import type { AmbientTrack } from '../constants';

/**
 * Lightweight Web Audio ambient synth engine so friends can listen together
 * even completely offline without relying on fragile external MP3 streams.
 */
export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private chordTimer: number | null = null;
  private isPlaying = false;
  private currentTrack: AmbientTrack | null = null;
  private volume = 0.45;
  private step = 0;

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  play(track: AmbientTrack) {
    this.stop();
    this.ensureContext();
    if (!this.ctx || !this.masterGain) return;

    this.currentTrack = track;
    this.isPlaying = true;
    this.step = 0;

    // Gentle filtered pink/brown noise for rain / sea ambience
    if (track.noiseLevel > 0) {
      const bufferSize = this.ctx.sampleRate * 3;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = output[i];
        output[i] *= 2.8;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = track.id === 'sea-breeze' ? 520 : 1200;

      const nGain = this.ctx.createGain();
      nGain.gain.value = track.noiseLevel;

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start();
      this.noiseSource = noise;
    }

    const triggerChord = () => {
      if (!this.isPlaying || !this.ctx || !this.masterGain || !this.currentTrack) return;
      const now = this.ctx.currentTime;
      const shift = [1, 0.8909, 0.7937, 0.9439][this.step % 4];
      this.step++;

      this.currentTrack.rootFreqs.forEach((base, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = base * shift * (idx === 3 ? 1 : 1);

        filter.type = 'lowpass';
        filter.frequency.value = 900 - idx * 80;

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.09 / (idx + 1.3), now + 0.7 + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now + idx * 0.08);
        osc.stop(now + 4.6);
      });
    };

    triggerChord();
    this.chordTimer = window.setInterval(triggerChord, 4200);
  }

  stop() {
    this.isPlaying = false;
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
      } catch {
        // already stopped
      }
      this.noiseSource = null;
    }
  }

  dispose() {
    this.stop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
