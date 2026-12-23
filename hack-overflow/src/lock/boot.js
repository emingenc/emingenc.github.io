import content from '../content.gen.js';
import { createCatalog } from '../logic/context.js';
import { judgeAct, warmJudgeWorker } from '../ui/judge-client.js';
import { createLockScreen } from './lock-screen.js';

export function bootLock(host) {
  warmJudgeWorker();
  return createLockScreen({ ...host, catalog: createCatalog(content), judge: judgeAct });
}
