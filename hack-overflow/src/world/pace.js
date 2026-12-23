const RATIO = { most: 1.5, least: 0.75, cut: 0.75 };
const LOOK = { frames: 45, slow: 0.0215, gain: 0.9, calm: 8 };
function lower(pace, mean) {
const ratio = Math.max(pace.least, pace.ratio * RATIO.cut);
if (ratio >= pace.ratio) return;
if (pace.raised) pace.most = ratio;
Object.assign(pace, { ratio, trial: { ratio: pace.ratio, mean } });
}
function raise(pace) {
pace.calm += 1;
if (pace.calm < LOOK.calm || pace.ratio >= pace.most) return;
Object.assign(pace, { ratio: Math.min(pace.most, pace.ratio / RATIO.cut), raised: true, calm: 0 });
}
function judge(pace, mean) {
const { trial } = pace;
pace.trial = null;
if (trial && mean > trial.mean * LOOK.gain) {
Object.assign(pace, { ratio: trial.ratio, least: trial.ratio, calm: 0 });
} else if (mean > LOOK.slow) {
pace.calm = 0;
lower(pace, mean);
} else raise(pace);
}
export function createPace(win) {
const most = Math.min(RATIO.most, win.devicePixelRatio || 1);
const pace = { ratio: most, most, least: RATIO.least, raised: false, trial: null, calm: 0, seconds: 0, frames: 0 };
return {
ratio: () => pace.ratio,
step(seconds) {
if (!seconds) return;
pace.seconds += seconds;
pace.frames += 1;
if (pace.frames < LOOK.frames) return;
judge(pace, pace.seconds / pace.frames);
Object.assign(pace, { seconds: 0, frames: 0 });
},
};
}
