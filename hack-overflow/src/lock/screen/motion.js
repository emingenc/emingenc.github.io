const EXIT_MS = 160;

export function enterScreen(root, { calm }) {
  if (!calm) root.classList.add('lock-enter');
}

export function leaveScreen(root, { calm, win }) {
  if (calm || !root.getAnimations) {
    root.remove();
    return () => {};
  }
  root.classList.remove('lock-enter');
  root.classList.add('lock-leaving');
  root.setAttribute('inert', '');
  const timer = win.setTimeout(() => root.remove(), EXIT_MS);
  return () => {
    win.clearTimeout(timer);
    root.remove();
  };
}

export function createTimers(win) {
  const waiting = new Set();
  function later(delay, run) {
    if (delay <= 0) {
      run();
      return;
    }
    const timer = win.setTimeout(() => {
      waiting.delete(timer);
      run();
    }, delay);
    waiting.add(timer);
  }
  function stop() {
    for (const timer of waiting) win.clearTimeout(timer);
    waiting.clear();
  }
  return { later, stop };
}
