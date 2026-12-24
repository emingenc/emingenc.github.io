import { BOARD, BOARD_FRAME } from '../core/board.js';
import { BUTTON_ROW, TOP_LINE, wordScale } from '../view/layout.js';
import { boxOf } from '../view/scene/pen.js';
const STRIP = 56;
export function marginsOf(stage) {
const { width, height } = stage.size;
const scale = wordScale(stage.size);
const top = TOP_LINE * scale;
const map = boxOf(stage, BOARD_FRAME, BOARD);
const strip = { left: 0, top, width };
return {
free: [{ left: 0, top, width: map.left, height: height - top - BUTTON_ROW }, { ...strip, height: map.top - top }],
last: { ...strip, height: STRIP * scale },
};
}
