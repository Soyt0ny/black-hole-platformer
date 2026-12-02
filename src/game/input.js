const LEFT = ['ArrowLeft', 'KeyA'];
const RIGHT = ['ArrowRight', 'KeyD'];
const JUMP = ['Space', 'ArrowUp', 'KeyW'];
export const PAUSE = ['KeyP', 'Escape'];

export function createInput(target = window) {
  const down = new Set();
  let jumpLatched = false;
  const pressHandlers = [];

  target.addEventListener('keydown', (e) => {
    if ([...LEFT, ...RIGHT, ...JUMP].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    if (JUMP.includes(e.code)) jumpLatched = true;
    pressHandlers.forEach((fn) => fn(e.code));
  });
  target.addEventListener('keyup', (e) => down.delete(e.code));
  target.addEventListener('blur', () => down.clear());

  const any = (codes) => codes.some((c) => down.has(c));

  return {
    // A jump press stays latched until one physics step reads it.
    sample() {
      const s = { left: any(LEFT), right: any(RIGHT), jump: any(JUMP), jumpPressed: jumpLatched };
      jumpLatched = false;
      return s;
    },
    clearLatch() {
      jumpLatched = false;
    },
    onPress(fn) {
      pressHandlers.push(fn);
    },
  };
}
