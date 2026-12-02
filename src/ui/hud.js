import { BOSS_HP } from '../config.js';
import { countCoins } from '../game/world.js';

// The in-level HUD uses shapes only, no words or numbers.
export function createHud(root) {
  root.innerHTML = `
    <div class="hud-coins"><span class="coin-icon"></span><div class="bar"><div class="fill"></div></div><span class="star-slot"></span></div>
    <div class="hud-boss">${'<span class="pip"></span>'.repeat(BOSS_HP)}</div>
    <div class="hud-progress"><div class="progress-fill"></div></div>`;
  const fill = root.querySelector('.fill');
  const star = root.querySelector('.star-slot');
  const bossBar = root.querySelector('.hud-boss');
  const pips = [...root.querySelectorAll('.pip')];
  const progressFill = root.querySelector('.progress-fill');

  return {
    show(visible) {
      root.hidden = !visible;
    },
    update(world) {
      const { taken, total } = countCoins(world);
      fill.style.width = `${(taken / Math.max(1, total)) * 100}%`;
      const starTaken = world.stars.some((s) => s.taken);
      star.classList.toggle('got', world.shield);
      star.classList.toggle('used', starTaken && !world.shield);
      const b = world.boss;
      bossBar.classList.toggle('on', Boolean(b) && (world.fightActive || b.state === 'dead') && !world.exitOpen);
      if (b) pips.forEach((p, i) => p.classList.toggle('lost', i >= b.hp));
      // Level progress, shapes only: player x from spawn to goal, clamped 0..1.
      const s = world.level.spawn;
      const g = world.level.goal;
      const span = Math.max(1, g.x - s.x);
      const progress = Math.min(1, Math.max(0, (world.player.x - s.x) / span));
      progressFill.style.width = `${progress * 100}%`;
    },
  };
}
