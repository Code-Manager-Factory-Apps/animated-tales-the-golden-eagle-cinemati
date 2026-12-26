import { SHOTS } from '../../shared/constants.js';
import { emit } from '../../shared/events.js';

const SCORE_URL = new URL('./score.mp3', import.meta.url).href;

const ABBREV_RE = /\b(?:Mr|Mrs|Ms|Dr|St|Sr|Jr|No|vs|etc|e\.g|i\.e|c)\.\s*$/i;

/**
 * Extract 2-4 intact opening sentences from resolved chapter prose.
 * @param {string} prose
 * @returns {string}
 */
export function opening(prose) {
  if (!prose || typeof prose !== 'string') return '';
  const clean = prose.replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  const sentences = [];
  let start = 0;
  const endRe = /[.!?]+["'”’)]*(?=\s+|$)/g;
  let match;

  while ((match = endRe.exec(clean)) !== null) {
    const end = match.index + match[0].length;
    const candidate = clean.slice(start, end).trim();
    if (ABBREV_RE.test(candidate)) continue;
    if (candidate) sentences.push(candidate);
    start = end;
    while (start < clean.length && /\s/.test(clean[start])) start += 1;
    if (sentences.length >= 4) break;
  }

  if (sentences.length === 0) return clean;
  if (sentences.length <= 2) return sentences.join(' ');

  const two = `${sentences[0]} ${sentences[1]}`;
  if (two.length >= 360) return two;

  const three = `${two} ${sentences[2]}`;
  if (sentences.length >= 4 && three.length < 240) {
    return `${three} ${sentences[3]}`;
  }
  return three;
}

function pickVoice(voices) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const english = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
  if (english.length === 0) return null;

  const scoreVoice = (v) => {
    let score = 0;
    const name = (v.name || '').toLowerCase();
    const lang = (v.lang || '').toLowerCase();
    if (lang === 'en-gb') score += 8;
    else if (lang === 'en-us') score += 6;
    if (/(natural|neural|premium|enhanced|studio)/.test(name)) score += 20;
    if (/(daniel|arthur|oliver|ryan|libby|sonia|google uk english male|google us english|samantha|ava|aria|guy)/.test(name)) score += 12;
    if (/google/.test(name)) score += 5;
    if (/microsoft/.test(name)) score += 4;
    if (v.localService) score += 2;
    if (/(espeak|compact|robot)/.test(name)) score -= 15;
    if (v.default) score += 1;
    return score;
  };

  return [...english].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
}

function createNoiseBuffer(ctx) {
  const length = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.96300 * b1 + white * 0.2965164;
    b2 = 0.57000 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
  }
  return buffer;
}

/**
 * Create the game audio controller (orchestral loop, procedural scene FX, speech narration).
 */
export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let duckGain = null;
  let musicGain = null;
  let fxGain = null;
  let noiseBuffer = null;

  let scoreBuffer = null;
  let scoreLoading = null;
  let scoreSource = null;

  let fxCleanup = null;
  let activeSoundType = null;

  let isMuted = false;
  let isSpeaking = false;
  let needsTap = true;
  let unlocked = false;

  let playToken = 0;
  let pending = null;
  let currentUtterance = null;
  let selectedVoice = null;

  const synth = typeof globalThis !== 'undefined' ? globalThis.speechSynthesis : null;

  function emitState() {
    emit('audio', {
      muted: isMuted,
      speaking: isSpeaking,
      needsTap,
    });
  }

  function refreshVoices() {
    if (!synth || typeof synth.getVoices !== 'function') return;
    const picked = pickVoice(synth.getVoices());
    if (picked) selectedVoice = picked;
  }

  if (synth) {
    refreshVoices();
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', refreshVoices);
    } else {
      synth.onvoiceschanged = refreshVoices;
    }
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    duckGain = ctx.createGain();
    musicGain = ctx.createGain();
    fxGain = ctx.createGain();

    masterGain.gain.value = isMuted ? 0 : 1;
    duckGain.gain.value = 1;
    musicGain.gain.value = 0.42;
    fxGain.gain.value = 0.36;

    musicGain.connect(duckGain);
    fxGain.connect(duckGain);
    duckGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    noiseBuffer = createNoiseBuffer(ctx);
    return ctx;
  }

  function setDuck(ducked) {
    if (!ctx || !duckGain) return;
    const now = ctx.currentTime;
    duckGain.gain.cancelScheduledValues(now);
    duckGain.gain.setValueAtTime(duckGain.gain.value, now);
    duckGain.gain.linearRampToValueAtTime(ducked ? 0.28 : 1.0, now + (ducked ? 0.22 : 0.55));
  }

  function cancelSpeech() {
    if (synth && typeof synth.cancel === 'function') {
      try {
        synth.cancel();
      } catch {
        // Ignore speechSynthesis cancel errors in restricted environments.
      }
    }
    currentUtterance = null;
    if (isSpeaking) {
      isSpeaking = false;
      setDuck(false);
    }
  }

  function loadScore() {
    if (scoreBuffer) return Promise.resolve(scoreBuffer);
    if (scoreLoading) return scoreLoading;
    const audioCtx = ensureContext();
    if (!audioCtx || typeof globalThis.fetch !== 'function') return Promise.resolve(null);

    scoreLoading = globalThis.fetch(SCORE_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => (buf ? audioCtx.decodeAudioData(buf) : null))
      .then((decoded) => {
        scoreBuffer = decoded;
        return decoded;
      })
      .catch(() => null)
      .finally(() => {
        scoreLoading = null;
      });

    return scoreLoading;
  }

  function startScoreLoop(token) {
    const audioCtx = ensureContext();
    if (!audioCtx || !musicGain || scoreSource) return;

    if (scoreBuffer) {
      const src = audioCtx.createBufferSource();
      src.buffer = scoreBuffer;
      src.loop = true;
      src.connect(musicGain);
      src.start(0);
      scoreSource = src;
      return;
    }

    loadScore().then((decoded) => {
      if (!decoded || token !== playToken || !pending || scoreSource) return;
      if (!ctx || ctx.state !== 'running') return;
      const src = ctx.createBufferSource();
      src.buffer = decoded;
      src.loop = true;
      src.connect(musicGain);
      src.start(0);
      scoreSource = src;
    });
  }

  function stopScoreLoop() {
    if (!scoreSource) return;
    try {
      scoreSource.stop();
    } catch {
      // Already stopped.
    }
    try {
      scoreSource.disconnect();
    } catch {
      // Ignore disconnect errors.
    }
    scoreSource = null;
  }

  function stopFx() {
    if (fxCleanup) {
      try {
        fxCleanup();
      } catch {
        // Ignore cleanup errors.
      }
      fxCleanup = null;
    }
    activeSoundType = null;
  }

  function startFx(soundType) {
    const audioCtx = ensureContext();
    if (!audioCtx || !fxGain || !noiseBuffer) return;
    if (activeSoundType === soundType && fxCleanup) return;
    stopFx();
    activeSoundType = soundType;

    const nodes = [];
    const timers = [];
    const bus = audioCtx.createGain();
    bus.gain.setValueAtTime(0.001, audioCtx.currentTime);
    bus.gain.linearRampToValueAtTime(1.0, audioCtx.currentTime + 0.6);
    bus.connect(fxGain);
    nodes.push(bus);

    const addNoise = (type, freq, q, gainVal) => {
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      const filter = audioCtx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const g = audioCtx.createGain();
      g.gain.value = gainVal;
      src.connect(filter);
      filter.connect(g);
      g.connect(bus);
      src.start(0, Math.random() * 1.5);
      nodes.push(src, filter, g);
      return { src, filter, g };
    };

    if (soundType === 'rain') {
      addNoise('bandpass', 1200, 0.7, 0.52);
      addNoise('lowpass', 160, 0.8, 0.35);
      const lfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 220;
      const wash = addNoise('bandpass', 650, 1.1, 0.2);
      lfo.connect(lfoGain);
      lfoGain.connect(wash.filter.frequency);
      lfo.start();
      nodes.push(lfo, lfoGain);
    } else if (soundType === 'camp') {
      addNoise('bandpass', 280, 0.9, 0.25);
      const fire = addNoise('highpass', 1800, 0.7, 0.08);
      const id = globalThis.setInterval(() => {
        if (!ctx || ctx.state !== 'running') return;
        const now = ctx.currentTime;
        fire.g.gain.setTargetAtTime(0.05 + Math.random() * 0.16, now, 0.04);
      }, 140);
      timers.push(id);
    } else if (soundType === 'battle') {
      addNoise('bandpass', 850, 0.8, 0.28);
      addNoise('lowpass', 140, 0.7, 0.32);
      const id = globalThis.setInterval(() => {
        if (!ctx || ctx.state !== 'running' || isMuted) return;
        const now = ctx.currentTime;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(72, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
        g.gain.setValueAtTime(0.28, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(g);
        g.connect(bus);
        osc.start(now);
        osc.stop(now + 0.48);
      }, 1500);
      timers.push(id);
    } else if (soundType === 'triumph') {
      addNoise('bandpass', 420, 0.8, 0.12);
      for (const freq of [146.83, 220.0, 293.66]) {
        const osc = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        filter.type = 'lowpass';
        filter.frequency.value = 520;
        g.gain.value = 0.09;
        osc.connect(filter);
        filter.connect(g);
        g.connect(bus);
        osc.start();
        nodes.push(osc, filter, g);
      }
    } else {
      // 'wind' default
      const gust = addNoise('bandpass', 380, 1.4, 0.36);
      addNoise('lowpass', 150, 0.7, 0.22);
      const lfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(gust.filter.frequency);
      lfo.start();
      nodes.push(lfo, lfoGain);
    }

    fxCleanup = () => {
      for (const id of timers) globalThis.clearInterval(id);
      for (const n of nodes) {
        if (typeof n.stop === 'function') {
          try {
            n.stop();
          } catch {
            // Ignore already stopped nodes.
          }
        }
        try {
          n.disconnect();
        } catch {
          // Ignore disconnect errors.
        }
      }
    };
  }

  function speak(text, token) {
    if (!text || isMuted || !synth || typeof globalThis.SpeechSynthesisUtterance !== 'function') {
      return;
    }

    refreshVoices();
    const utterance = new globalThis.SpeechSynthesisUtterance(text);
    utterance.lang = selectedVoice?.lang || 'en-GB';
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = 0.94;
    utterance.pitch = 0.96;
    utterance.volume = 1;

    utterance.onstart = () => {
      if (token !== playToken || isMuted) return;
      isSpeaking = true;
      setDuck(true);
      emitState();
    };

    const finish = () => {
      if (token !== playToken) return;
      if (currentUtterance === utterance) currentUtterance = null;
      if (isSpeaking) {
        isSpeaking = false;
        setDuck(false);
        emitState();
      }
    };

    utterance.onend = () => {
      if (token !== playToken) return;
      if (pending) pending.speakPending = false;
      finish();
    };
    utterance.onerror = (ev) => {
      if (token !== playToken) return;
      if (ev?.error === 'not-allowed') {
        needsTap = true;
        if (pending) pending.speakPending = true;
      } else if (pending) {
        pending.speakPending = false;
      }
      finish();
    };

    currentUtterance = utterance;
    try {
      synth.speak(utterance);
    } catch {
      currentUtterance = null;
      needsTap = true;
      if (pending) pending.speakPending = true;
      emitState();
    }
  }

  function startPlayback(token, shouldSpeak = true) {
    if (!pending) return;
    const shot = SHOTS[pending.i] || SHOTS[0];
    const soundType = shot?.sound || 'wind';

    startScoreLoop(token);
    startFx(soundType);

    if (shouldSpeak && !isMuted && pending.speakPending) {
      const text = opening(pending.prose);
      if (text) speak(text, token);
      else pending.speakPending = false;
    }
  }

  function unlock() {
    const audioCtx = ensureContext();
    unlocked = true;
    needsTap = false;

    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().then(() => {
        if (audioCtx.state === 'running') {
          needsTap = false;
          if (pending && !isMuted && !scoreSource) {
            startScoreLoop(playToken);
            const shot = SHOTS[pending.i] || SHOTS[0];
            startFx(shot?.sound || 'wind');
          }
          emitState();
        }
      }).catch(() => {
        needsTap = true;
        emitState();
      });
    }

    if (pending && !isMuted) {
      playToken += 1;
      const token = playToken;
      const shouldSpeak = pending.speakPending;
      cancelSpeech();
      startPlayback(token, shouldSpeak);
    }

    emitState();
  }

  function play(i, prose) {
    playToken += 1;
    const token = playToken;
    pending = { i, prose: prose || '', speakPending: true };
    cancelSpeech();

    const audioCtx = ensureContext();
    const canRun = unlocked || (audioCtx && audioCtx.state === 'running');

    if (!canRun) {
      needsTap = true;
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().then(() => {
          if (token !== playToken) return;
          if (audioCtx.state === 'running') {
            unlocked = true;
            needsTap = false;
            startPlayback(token, pending?.speakPending ?? false);
            emitState();
          }
        }).catch(() => {});
      }
      emitState();
      return;
    }

    needsTap = false;
    startPlayback(token, true);
    emitState();
  }

  function mute(bool) {
    isMuted = Boolean(bool);
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(isMuted ? 0 : 1, now);
    }

    if (isMuted) {
      playToken += 1;
      if (pending) pending.speakPending = false;
      cancelSpeech();
    } else if (unlocked && pending) {
      const shot = SHOTS[pending.i] || SHOTS[0];
      startScoreLoop(playToken);
      startFx(shot?.sound || 'wind');
    }

    emitState();
  }

  function stop() {
    playToken += 1;
    pending = null;
    cancelSpeech();
    stopScoreLoop();
    stopFx();
    emitState();
  }

  function muted() {
    return isMuted;
  }

  return {
    unlock,
    play,
    mute,
    stop,
    muted,
  };
}
