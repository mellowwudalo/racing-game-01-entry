// Keyboard and mouse input: arrows/WASD to drive, Enter to start, R to
// restart, M to mute. The menu is clicked with the mouse.

export function createInput() {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    muted: false,
  };
  const keys = new Set();
  const map = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
  };

  function refresh() {
    input.up = keys.has('ArrowUp') || keys.has('KeyW');
    input.down = keys.has('ArrowDown') || keys.has('KeyS');
    input.left = keys.has('ArrowLeft') || keys.has('KeyA');
    input.right = keys.has('ArrowRight') || keys.has('KeyD');
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(e.code);
    refresh();
    if (e.code === 'KeyM') input.muted = !input.muted;
    if (input.onKey) input.onKey(e.code);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    refresh();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    refresh();
  });

  // Test hooks: let the playtest script drive the car without a keyboard.
  input.press = (code) => {
    keys.add(code);
    refresh();
  };
  input.release = (code) => {
    keys.delete(code);
    refresh();
  };
  input.onKey = null;
  return input;
}
