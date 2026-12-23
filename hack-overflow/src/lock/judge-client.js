
function startWorker(answer, drop) {
  const worker = new Worker(new URL('../judge/worker.js', import.meta.url), { type: 'module' });
  worker.addEventListener('message', ({ data }) => answer(data));
  worker.addEventListener('error', () => drop(worker));
  return worker;
}

function settle(waiting, { call, verdict, error }) {
  const { resolve, reject } = waiting.get(call);
  waiting.delete(call);
  if (verdict) resolve(verdict);
  else reject(new Error(error));
}

function failAll(waiting) {
  waiting.forEach(({ reject }) => reject(new Error('the judge stopped')));
  waiting.clear();
}

export function createJudge() {
  const waiting = new Map();
  let worker = null;
  let calls = 0;

  function drop(dead) {
    dead.terminate();
    if (dead === worker) worker = null;
    failAll(waiting);
  }

  function warm() {
    worker ??= startWorker((answer) => settle(waiting, answer), drop);
  }

  function judge({ params, compare, tests, max }, source) {
    warm();
    calls += 1;
    worker.postMessage({ call: calls, problem: { params, compare, tests, max }, source });
    return new Promise((resolve, reject) => { waiting.set(calls, { resolve, reject }); });
  }

  return { warm, judge };
}
