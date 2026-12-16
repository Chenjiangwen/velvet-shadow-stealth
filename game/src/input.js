// input.js — keyboard for the thief, mouse for pebbles and menus.
// WASD / arrows move, Shift crouches (slow, quiet, harder to see),
// hold Space to run (fast, loud), click throws a pebble where you
// aim, R restarts the wing, M mutes, Esc back to the menu.

export function attachInput(canvas, game, hooks) {
  const keys = {
    left: false, right: false, up: false, down: false,
    sneak: false, run: false,
  };
  const mouse = { x: 640, y: 400, inside: false };

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ShiftLeft: 'sneak', ShiftRight: 'sneak', KeyC: 'sneak',
    Space: 'run',
  };

  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) {
      keys[KEYMAP[e.code]] = true;
      e.preventDefault();
    }
    if (e.repeat) return;
    game.sound.ensure();
    if (e.code === 'KeyM') {
      game.sound.muted = !game.sound.muted;
      game.say(game.sound.muted ? 'Sound off.' : 'Sound on.', 1.6);
    }
    if (e.code === 'KeyR' && (game.state === 'playing' || game.state === 'caught')) {
      hooks.restart();
    }
    if (e.code === 'Escape') hooks.toMenu();
    if (e.code === 'Enter' || e.code === 'NumpadEnter') hooks.confirm();
    if (/^Digit[1-5]$/.test(e.code)) hooks.pickLevel(Number(e.code.slice(5)) - 1);
  });

  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false;
  });

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const pos = toCanvas(e);
    mouse.x = pos.x; mouse.y = pos.y; mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });

  canvas.addEventListener('mousedown', (e) => {
    game.sound.ensure();
    const pos = toCanvas(e);
    hooks.click(pos.x, pos.y);
  });

  return { keys, mouse };
}
