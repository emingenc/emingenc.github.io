import { startLock } from '../logic/index.js';
import { BUILD_PHASE } from '../logic/run-phase.js';

function withoutUndefined(fields) {
const defined = {};
for (const key of Object.keys(fields)) {
if (fields[key] !== undefined) defined[key] = fields[key];
}
return defined;
}
function carriedHistoryOf(history) {
const { submitted,visibleFails,revealed } = history || {};
return withoutUndefined({ submitted,visibleFails,revealed });
}
function newLockRun(catalog,spec) {
const lock = startLock(catalog,spec.key,spec.attempt);
return { phase:BUILD_PHASE,lock:{ ...lock,...carriedHistoryOf(spec.history) } };
}
function lockHistory(run) {
const { submitted,visibleFails,revealed } = run.lock;
return { submitted:submitted || [],visibleFails,revealed };
}

export { newLockRun, lockHistory };
