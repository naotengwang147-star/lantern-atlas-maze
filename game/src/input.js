// Keyboard and mouse: WASD/arrows steer, Shift dashes, P pulses, C chalks,
// and a click on a corridor pathfinds there through the real maze.
const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export function createInput(canvas, handlers) {
  const input = { dir: null, dash: false, held: [] };
  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      const dir = KEY_DIRS[event.code];
      input.held = input.held.filter((item) => item !== dir);
      input.held.push(dir);
      input.dir = dir;
      handlers.onDirection(dir);
    } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.code === 'Space') {
      if (event.code === 'Space') event.preventDefault();
      input.dash = true;
    } else if (event.code === 'KeyP') handlers.onPulse();
    else if (event.code === 'KeyC') handlers.onChalk();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyN') handlers.onNewMaze();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'Enter') handlers.onConfirm();
  });
  window.addEventListener('keyup', (event) => {
    if (KEY_DIRS[event.code]) {
      input.held = input.held.filter((item) => item !== KEY_DIRS[event.code]);
      input.dir = input.held[input.held.length - 1] || null;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.code === 'Space') input.dash = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onClick(x, y);
  });
  return input;
}
