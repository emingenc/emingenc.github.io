import content from '../content.gen.js';
import { createJudge } from './judge-client.js';
import { createScreen } from './screen.js';

const SHEET = new URL('../../styles/cut/lock.css', import.meta.url).href;

function addSheet(doc) {
  const link = doc.createElement('link');
  link.setAttribute('rel', 'stylesheet');
  link.setAttribute('href', SHEET);
  return new Promise((resolve, reject) => {
    link.addEventListener('load', resolve);
    link.addEventListener('error', () => {
      link.remove();
      reject(new Error('The sheet of the lock did not load.'));
    });
    doc.head.append(link);
  });
}

export async function bootLock(host) {
  await addSheet(host.win.document);
  const judge = createJudge();
  judge.warm();
  return createScreen({ ...host, content, judge });
}
