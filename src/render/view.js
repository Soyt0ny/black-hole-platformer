import { playSound } from '../audio/sfx.js';
import { createActors } from './actors.js';
import { createCameraRig } from './cameraRig.js';
import { createLevelView } from './levelView.js';
import { createParticles } from './particles.js';
import { createReplay } from './replay.js';
import { createStage } from './stage.js';

// What each simulation event looks and sounds like.
const EFFECTS = {
  jump: { burst: { count: 6, color: 0xffffff, speed: 2, up: 0.5, life: 0.35 } },
  wallJump: { burst: { count: 10, color: 0xffffff, speed: 3, up: 1, life: 0.35 }, sound: ['wallJump'] },
  block: { burst: { count: 16, color: 0xffd54f, speed: 3, up: 5, gravity: 14, life: 0.6, size: 0.12 }, sound: ['coin', 'bump'] },
  land: { burst: { count: 8, color: 0xd7ccc8, speed: 2.5, up: 0.3, life: 0.35 } },
  coin: { burst: { count: 10, color: 0xffd54f, speed: 3, up: 1, gravity: 4, life: 0.45, size: 0.1 } },
  star: { burst: { count: 40, color: 0xffe14d, speed: 7, up: 2, gravity: 3, life: 1.1, size: 0.18 }, shake: 0.2 },
  shieldBreak: { burst: { count: 36, color: 0x80deea, speed: 7, up: 2, gravity: 8, life: 0.7, size: 0.16 }, shake: 0.45 },
  spring: { burst: { count: 14, color: 0x69f0ae, speed: 4, up: 3, life: 0.5 }, shake: 0.15 },
  stomp: { burst: { count: 18, color: 0xffeb3b, speed: 5, up: 2, life: 0.5 }, shake: 0.25 },
  death: { burst: { count: 34, color: 0xff5252, speed: 7, up: 3, life: 0.7, size: 0.18 }, shake: 0.5 },
  respawn: { burst: { count: 16, color: 0xffffff, speed: 3, up: 2, gravity: 2, life: 0.5 } },
  checkpoint: { burst: { count: 24, color: 0x69f0ae, speed: 4, up: 4, gravity: 6, life: 0.8 } },
  bossStart: { shake: 0.6, sound: ['bossStart', 'doorsClose'] },
  bossLand: { burst: { count: 26, color: 0xbcaaa4, speed: 6, up: 1, life: 0.6, size: 0.2, spread: 2 }, shake: 0.55 },
  bossCrash: { burst: { count: 26, color: 0xffab40, speed: 6, up: 3, life: 0.6, size: 0.2 }, shake: 0.75 },
  bossHit: { burst: { count: 30, color: 0xff5252, speed: 6, up: 3, life: 0.6, size: 0.2 }, shake: 0.45 },
  bossBlock: {},
  bossDefeated: { burst: { count: 90, color: 0xffd54f, speed: 10, up: 5, gravity: 6, life: 1.6, size: 0.25, spread: 3 }, shake: 1 },
  win: { burst: { count: 60, color: 0xce93d8, speed: 7, up: 2, gravity: 0, life: 1.2, size: 0.18, spread: 2 }, shake: 0.4 },
  portalOpen: { burst: { count: 30, color: 0xb388ff, speed: 5, up: 1, gravity: 0, life: 0.8, size: 0.14 } },
  absorbStart: { shake: 0.3 },
};

export function createView(canvas, models, level) {
  const stage = createStage(canvas, level);
  const levelView = createLevelView(stage.scene, models, level);
  const actors = createActors(stage.scene, models, level);
  const particles = createParticles(stage.scene);
  const rig = createCameraRig(stage.camera, level);
  let replay = null;

  return {
    snapCamera: (world) => rig.snapTo(world),
    startReplay(segments) {
      replay = createReplay(stage.scene, models, particles, segments);
      return replay;
    },
    stopReplay() {
      replay?.dispose();
      replay = null;
    },
    handleEvents(world) {
      for (const ev of world.events) {
        const fx = EFFECTS[ev.type];
        if (!fx) continue;
        if (fx.burst && ev.x !== undefined) particles.burst(ev.x, ev.y, fx.burst);
        if (fx.shake) rig.shake(fx.shake);
        (fx.sound ?? [ev.type]).forEach(playSound);
        actors.onEvent(ev);
        if (ev.type === 'respawn') rig.snapTo(world);
      }
      world.events.length = 0;
    },
    frame(world, t, dt) {
      levelView.update(world, t, dt);
      actors.update(world, t, dt, { hidePlayer: Boolean(replay) });
      const p = world.player;
      if (world.goalPortal && Math.random() < dt * (world.mode === 'absorbing' ? 60 : 8)) {
        particles.implode(world.goalPortal.x, world.goalPortal.y, { count: world.mode === 'absorbing' ? 3 : 1 });
      }
      if (p.sliding && world.mode === 'play' && Math.random() < dt * 40) {
        particles.burst(p.wallDir > 0 ? p.x + p.w : p.x, p.y + p.h, { count: 1, color: 0xe0e0e0, speed: 0.6, up: 0.4, gravity: -1, life: 0.4, size: 0.12, spread: 0.3 });
      }
      particles.update(dt);
      let cam;
      if (replay) {
        const g = replay.update(dt);
        cam = rig.update({ player: { x: g.x - 0.35, y: g.y, w: 0.7, h: 0.9, vx: g.vx, facing: g.facing }, fightActive: false, boss: null }, dt);
      } else {
        cam = rig.update(world, dt);
      }
      stage.update(cam, t, dt);
      stage.render();
    },
  };
}
