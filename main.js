import { SHOTS } from './shared/constants.js';
import { bus } from './shared/events.js';
import { fresh, load, save, choose, advance, view } from './shared/state.js';
import { makeCast } from './features/cast/index.js';
import { makeWorld } from './features/world/index.js';
import { createCinema } from './features/cinema/index.js';
import { createAudio } from './features/audio/index.js';
import { mount } from './features/ui/index.js';

const canvas = document.getElementById('scene');
const loading = document.getElementById('loading');
const progress = document.getElementById('load-progress');
const loadingLabel = document.getElementById('loading-label');
const muteButton = document.getElementById('mute');
const muteLabel = document.getElementById('mute-label');

let state = load();
let sceneIndex = null;
let heroVisible = true;
let cinema;
const audio = createAudio();

function showScene(i, hero = false) {
  if (!cinema) return;
  sceneIndex = i;
  heroVisible = hero;
  loading.hidden = false;
  loadingLabel.textContent = hero ? 'Preparing the premiere' : 'Preparing the frontier';
  progress.value = 0;
  cinema.show(i, hero).catch((error) => {
    console.error('Scene could not be rendered', error);
    loadingLabel.textContent = 'Scene unavailable · your story is still here';
  });
}

const ui = mount({
  view,
  shot: (i) => SHOTS[i],
  onStart() {
    audio.unlock();
    if (!state) {
      state = fresh();
      save(state);
    }
    ui.render(state);
    showScene(state.i);
    audio.play(state.i, view(state).prose);
  },
  onNew() {
    if (!window.confirm('Start a new campaign? This will erase your saved Golden Eagle progress.')) return;
    audio.unlock();
    state = fresh();
    save(state);
    ui.render(state);
    showScene(state.i);
    audio.play(state.i, view(state).prose);
  },
  onHome() {
    ui.hub(state);
    showScene(0, true);
    audio.stop();
  },
  onMute() {
    audio.unlock();
    const muted = !audio.muted();
    audio.mute(muted);
    muteButton.setAttribute('aria-pressed', String(muted));
    muteButton.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    muteLabel.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
    document.getElementById('mute-icon').textContent = muted ? '◖̸' : '◖';
  },
  onChoice(k) {
    if (!state) return;
    const next = choose(state, k);
    if (next === state) return;
    state = next;
    save(state);
    ui.render(state);
  },
  onContinue() {
    if (!state) return;
    const next = advance(state);
    if (next === state) return;
    state = next;
    save(state);
    ui.render(state);
    showScene(state.i);
    if (state.phase !== 'end') audio.play(state.i, view(state).prose);
    else audio.stop();
  },
  onRestart() {
    if (!window.confirm('Begin the campaign again from the first chapter? Your current ending will be replaced.')) return;
    audio.unlock();
    state = fresh();
    save(state);
    ui.render(state);
    showScene(0);
    audio.play(0, view(state).prose);
  },
});

try {
  cinema = createCinema(canvas, makeCast, makeWorld);
  showScene(0, true);
} catch (error) {
  console.error('The cinematic renderer could not start', error);
  loadingLabel.textContent = 'Cinematic scene unavailable';
}

if (state) ui.hub(state);
else ui.hub(null);

bus.addEventListener('progress', (event) => {
  const detail = event.detail || {};
  if (detail.i !== sceneIndex) return;
  progress.value = Math.max(0, Math.min(1, detail.value || 0));
  if (detail.value >= 1) loading.hidden = true;
});
bus.addEventListener('audio', (event) => {
  const detail = event.detail || {};
  muteButton.setAttribute('aria-pressed', String(Boolean(detail.muted)));
  muteButton.setAttribute('aria-label', detail.muted ? 'Unmute sound' : 'Mute sound');
  muteLabel.textContent = detail.muted ? 'SOUND OFF' : 'SOUND ON';
  document.getElementById('mute-icon').textContent = detail.muted ? '◖̸' : '◖';
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {}), { once: true });
}

window.addEventListener('pagehide', () => {
  audio.stop();
  cinema?.destroy();
}, { once: true });

