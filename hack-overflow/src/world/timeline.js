import { hold } from '../view/cast/springs.js';
export const partAt = (age, { from, takes }) => hold((age - from) / takes, 0, 1);
