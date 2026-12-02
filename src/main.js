import './style.css';
import levelText from '../levels/level1.txt?raw';
import { createMusic } from './audio/music.js';
import { toggleMute, unlockAudio } from './audio/sfx.js';
import { ZONE_LAVA_X, ZONE_SUNSET_X } from './config.js';
import { createInput, PAUSE } from './game/input.js';
import { countCoins, createWorld } from './game/world.js';
import { parseLevel } from './level/parseLevel.js';
import { loadModels } from './render/models.js';
import { createView } from './render/view.js';
import { createHud } from './ui/hud.js';

const STEP = 1 / 120;
const HITSTOP = { stomp: 0.05, bossHit: 0.12, bossDefeated: 0.25 };

const $ = (id) => document.getElementById(id);
const screens = { loading: $('loading'), title: $('title'), replay: $('replay'), end: $('end'), pause: $('pause') };

function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => { el.hidden = key !== name; });
}

function musicTrack(state, world) {
  if (state !== 'play' && state !== 'won') return state === 'title' ? 'meadow' : 'sunset';
  if (world.fightActive) return 'boss';
  const x = world.player.x;
  return x >= ZONE_LAVA_X ? 'lava' : x >= ZONE_SUNSET_X ? 'sunset' : 'meadow';
}

function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = (t % 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

async function boot() {
  const level = parseLevel(levelText);
  const models = await loadModels((f) => { $('load-fill').style.width = `${f * 100}%`; });
  const view = createView($('game'), models, level);
  const hud = createHud($('hud'));
  const input = createInput();
  const music = createMusic();
  const startCheckpoint = Number(new URLSearchParams(location.search).get('cp') ?? -1);

  let world = null;
  let state = 'title';
  let freeze = 0;
  let replay = null;
  let paused = false;

  function setPaused(value) {
    paused = value;
    input.clearLatch();
    if (value) showScreen('pause');
    else showScreen(null);
  }

  function newRun() {
    paused = false;
    view.stopReplay();
    replay = null;
    world = createWorld(level, { intro: true });
    if (startCheckpoint >= 0) world.startAtCheckpoint(startCheckpoint);
    view.snapCamera(world);
    input.clearLatch();
    state = 'play';
    showScreen(null);
    hud.show(true);
  }

  function startReplay() {
    state = 'replay';
    hud.show(false);
    replay = view.startReplay(world.recorder.segments);
    showScreen('replay');
  }

  function showEnd() {
    view.stopReplay();
    replay = null;
    state = 'end';
    hud.show(false);
    $('end-time').textContent = formatTime(world.time);
    $('end-deaths').textContent = world.deaths;
    const coins = countCoins(world);
    $('end-coins').textContent = `${coins.taken} / ${coins.total}`;
    $('end-star').textContent = world.stars.some((s) => s.taken) ? 'Found' : 'Missed';
    showScreen('end');
  }

  input.onPress((code) => {
    unlockAudio();
    music.start();
    if (code === 'KeyM') toggleMute();
    if (state === 'play' && PAUSE.includes(code)) {
      setPaused(!paused);
      return;
    }
    if (paused) {
      if (code === 'KeyR') {
        setPaused(false);
        newRun();
      }
      return;
    }
    if ((state === 'title' || state === 'end') && (code === 'Space' || code === 'Enter')) newRun();
    else if (state === 'replay' && (code === 'Space' || code === 'Enter')) showEnd();
    else if (state === 'play' && code === 'KeyR') newRun();
  });

  world = createWorld(level);
  world.events.length = 0;
  view.snapCamera(world);
  hud.show(false);
  showScreen('title');
  window.__game = { get world() { return world; }, get state() { return state; } };

  let last = performance.now();
  let acc = 0;
  let t = 0;
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    t += dt;
    if (state === 'play' && !paused) {
      if (freeze > 0) freeze -= dt;
      else acc += dt;
      while (acc >= STEP) {
        world.step(STEP, input.sample());
        acc -= STEP;
        for (const ev of world.events) freeze = Math.max(freeze, HITSTOP[ev.type] ?? 0);
        if (world.mode === 'won') {
          setTimeout(startReplay, 1500);
          state = 'won';
          break;
        }
      }
      if (freeze > 0) acc = 0;
    }
    if (state === 'replay' && replay?.done) showEnd();
    view.handleEvents(world);
    music.setTrack(musicTrack(state, world));
    hud.update(world);
    view.frame(world, t, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  $('loading').innerHTML = `<p class="error">${err.message}</p>`;
  throw err;
});
