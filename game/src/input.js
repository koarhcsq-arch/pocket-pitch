// Keyboard and mouse input, gathered once per frame into the raw shape the world consumes:
// a move direction, sprint, the shoot button's held and released edges, a pass press, and a
// mouse click as a pass toward that point. Also the keys that start, pause and restart.

/** Attach listeners to the window and return the live input state plus per-frame edge reads. */
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
    startPressed: false,
    pausePressed: false,
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.code === 'Enter' || event.code === 'KeyR') state.startPressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') state.pausePressed = true;
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    state.mouseClicked = true;
    state.startPressed = true;
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });

  let shootWasHeld = false;
  let passWasHeld = false;

  /** Read the human's input for this step; pass and click edges fire once per press. */
  function read(shootReady) {
    let mx = 0;
    let my = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) mx -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) mx += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) my -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) my += 1;
    if (mx !== 0 && my !== 0) {
      mx *= Math.SQRT1_2;
      my *= Math.SQRT1_2;
    }
    const shootHeld = keys.has('Space');
    const shootReleased = shootWasHeld && !shootHeld && shootReady;
    shootWasHeld = shootHeld;
    const passHeld = keys.has('KeyJ') || keys.has('KeyX');
    const pass = passHeld && !passWasHeld;
    passWasHeld = passHeld;
    const clicked = state.mouseClicked;
    state.mouseClicked = false;
    return {
      mx,
      my,
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      shootHeld,
      shootReleased,
      pass,
      passTo: clicked ? { x: state.mouseX, y: state.mouseY } : null,
    };
  }

  /** Take (and clear) the start/restart edge: Enter, R or a click. */
  function takeStart() {
    const pressed = state.startPressed;
    state.startPressed = false;
    return pressed;
  }

  /** Take (and clear) the pause edge: P or Escape. */
  function takePause() {
    const pressed = state.pausePressed;
    state.pausePressed = false;
    return pressed;
  }

  return { read, takeStart, takePause };
}
