import { judgeProgram } from './index.js';
import { shownVerdict } from './report.js';

function answerTo({ call, problem, source }) {
  try {
    return { call, verdict: shownVerdict(problem, judgeProgram(problem, source)) };
  } catch (error) {
    return { call, error: String(error) };
  }
}

self.onmessage = ({ data }) => self.postMessage(answerTo(data));
