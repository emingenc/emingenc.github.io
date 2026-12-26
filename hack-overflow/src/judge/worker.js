function makeModule({ made, recipes, root, need, part }, name) {
made[name] = {};
try {
recipes[name](made[name], need, part, new URL(name, root).href);
} catch (error) {
delete made[name];
throw error;
}
return made[name];
}
async function fetchPart({ lost, load, parts, recipes, root }, name) {
const again = lost[name] ? `?again=${Date.now()}` : '';
try {
Object.assign(recipes, (await load(new URL(parts[name], root).href + again)).default);
} catch (error) {
lost[name] = true;
throw error;
}
}
function createModules({ recipes, parts, root, load = (address) => import(address) }) {
const game = { recipes, parts, root, load, made: {}, lost: {} };
const coming = {};
game.need = (name) => game.made[name] ?? makeModule(game, name);
game.part = async (name) => {
if (!recipes[name]) await (coming[name] ??= fetchPart(game, name).finally(() => delete coming[name]));
return game.need(name);
};
return { need: game.need, part: game.part };
}
const { need } = createModules({
recipes: {
'src/judge/worker.js': ($out, $need, $part, $here) => {
const { judgeProgram } = $need('src/judge/index.js');
const { lessonOf } = $need('src/judge/lesson.js');
const { shownVerdict } = $need('src/judge/report.js');
function answerTo({ call, problem, source, mistake }) {
try {
if (mistake) return { call, lesson: lessonOf(problem, mistake) };
return { call, verdict: shownVerdict(problem, judgeProgram(problem, source)) };
} catch (error) {
return { call, error: String(error) };
}
}
self.onmessage = ({ data }) => self.postMessage(answerTo(data));
},
'src/judge/report.js': ($out, $need, $part, $here) => {
Object.assign($out, { shownVerdict });
const { pyRepr } = $need('src/py/repr.js');
const LONGEST = 100;
const CUT = '...';
function shortened(text) {
return text.length <= LONGEST ? text : `${text.slice(0, LONGEST - CUT.length)}${CUT}`;
}
function shownValues({ params }, { input, expected, got }) {
const args = params.map((name, index) => `${name} = ${pyRepr(input[index])}`);
return { input: args.join(', '), right: pyRepr(expected), yours: got === undefined ? null : shortened(pyRepr(got)) };
}
function shownFailure(problem, failure) {
const { letter, input, error, row, rule, largest = false } = failure;
const values = input ? shownValues(problem, failure) : { input: null, right: null, yours: null };
return { letter, isLargest: largest, ...values, yours: error ?? values.yours, ...(row && { row, rule }) };
}
function shownVerdict(problem, { passed, of, failure }) {
return { passed, of, failure: failure && shownFailure(problem, failure) };
}
},
'src/py/repr.js': ($out, $need, $part, $here) => {
Object.assign($out, { pyRepr });
const { pyType } = $need('src/py/value-types.js');
const { dictEntries, setValues } = $need('src/py/containers.js');
const SINGLETON_LENGTH = 1;
function pyRepr(value) {
return REPR_BUILDERS[pyType(value)](value);
}
function reprList(value) {
return `[${value.map(pyRepr).join(', ')}]`;
}
function reprTuple(value) {
const inner = value.items.map(pyRepr).join(', ');
const trailing = value.items.length === SINGLETON_LENGTH ? ',' :'';
return `(${inner}${trailing})`;
}
function reprDict(value) {
const parts = dictEntries(value).map(([key,item]) => `${pyRepr(key)}: ${pyRepr(item)}`);
return `{${parts.join(', ')}}`;
}
function reprSet(value) {
const items = setValues(value).map(pyRepr).sort();
return items.length ? `{${items.join(', ')}}` :'set()';
}
function reprSlice(value) {
return `slice(${pyRepr(value.start)}, ${pyRepr(value.stop)}, ${pyRepr(value.step)})`;
}
const DEFAULT_RANGE_STEP = 1;
function reprRange(value) {
return value.step === DEFAULT_RANGE_STEP ? `range(${value.start}, ${value.stop})` :`range(${value.start}, ${value.stop}, ${value.step})`;
}
const HEX_RADIX = 16;
const CONTROL_CHAR_MAX = 0x20;
const DEL_CHAR_CODE = 0x7f;
const BACKSLASH_ESCAPES = { '\\':'\\\\','\n':'\\n','\r':'\\r','\t':'\\t' };
function quoteFor(text) {
return text.includes("'") && !text.includes('"') ? '"' :"'";
}
function hexEscape(code) {
return `\\x${code.toString(HEX_RADIX).padStart(2, '0')}`;
}
function escapeChar(ch,quote) {
if (BACKSLASH_ESCAPES[ch]) return BACKSLASH_ESCAPES[ch];
if (ch === quote) return `\\${quote}`;
const code = ch.codePointAt(0);
return code < CONTROL_CHAR_MAX || code === DEL_CHAR_CODE ? hexEscape(code) :ch;
}
function reprString(text) {
const quote = quoteFor(text);
const body = Array.from(text,(ch) => escapeChar(ch,quote)).join('');
return `${quote}${body}${quote}`;
}
const REPR_BUILDERS = {
NoneType:() => 'None',
bool:(value) => (value ? 'True' :'False'),
int:(value) => String(value),
str:reprString,
list:reprList,
tuple:reprTuple,
dict:reprDict,
set:reprSet,
slice:reprSlice,
range:reprRange,
};
},
'src/py/containers.js': ($out, $need, $part, $here) => {
Object.assign($out, { dictLookup, dictSet, dictHas, dictDelete, dictEntries, setAdd, setHas, setRemove, setValues });
const { hashKey } = $need('src/py/value-types.js');
const { PyError } = $need('src/py/errors.js');
const { unhashableContextMessage } = $need('src/py/error-messages.js');
const DICT_KEY_CONTEXT = 'dict key';
const SET_ELEMENT_CONTEXT = 'set element';
function isAlwaysHashablePrimitive(value) {
const jsType = typeof value;
return jsType === 'number' || jsType === 'string' || jsType === 'boolean';
}
function hashKeyFor(value,contextLabel) {
if (isAlwaysHashablePrimitive(value)) return hashKey(value);
try {
return hashKey(value);
} catch (error) {
if (error instanceof PyError && error.pyClass === 'TypeError') {
throw new PyError('TypeError',unhashableContextMessage(value,contextLabel,error.pyMessage));
}
throw error;
}
}
function dictLookup(dict,key) {
const found = dict.entries.get(hashKeyFor(key,DICT_KEY_CONTEXT));
return found ? { found:true,value:found.value } :{ found:false,value:undefined };
}
function dictSet(dict,key,value) {
dict.entries.set(hashKeyFor(key,DICT_KEY_CONTEXT),{ key,value });
}
function dictHas(dict,key) {
return dict.entries.has(hashKeyFor(key,DICT_KEY_CONTEXT));
}
function dictDelete(dict,key) {
dict.entries.delete(hashKeyFor(key,DICT_KEY_CONTEXT));
}
function dictEntries(dict) {
return Array.from(dict.entries.values()).map((entry) => [entry.key,entry.value]);
}
function setAdd(set,value) {
set.items.set(hashKeyFor(value,SET_ELEMENT_CONTEXT),value);
}
function setHas(set,value) {
return set.items.has(hashKeyFor(value,SET_ELEMENT_CONTEXT));
}
function setRemove(set,value) {
const key = hashKeyFor(value,SET_ELEMENT_CONTEXT);
const had = set.items.has(key);
set.items.delete(key);
return had;
}
function setValues(set) {
return Array.from(set.items.values());
}
},
'src/py/error-messages.js': ($out, $need, $part, $here) => {
Object.assign($out, { binOpTypeMessage, unaryMinusMessage, unaryPlusMessage, compareMessage, containsMessage, stringContainsMessage, notIterableMessage, starredNotIterableMessage, notSubscriptableMessage, noLenMessage, notCallableMessage, noAttributeMessage, itemAssignmentMessage, indexTypeMessage, indexRangeMessage, unhashableContextMessage, unpackMismatchMessage, notEnoughValuesForStarredMessage, extendedSliceSizeMessage, nameErrorMessage, unboundLocalMessage, rangeArgTypeMessage, rangeTooManyArgsMessage, setTooManyArgsMessage, intTooManyArgsMessage, intArgTypeMessage, absArgCountMessage, absArgTypeMessage, sumTooManyArgsMessage, extremeTooFewArgsMessage, extremeEmptyMessage, extremeUnexpectedKeywordMessage, unpackNotIterableMessage, methodArgCountMessage });
const { pyType } = $need('src/py/value-types.js');
const CONCAT_ONLY_TYPES = new Set(['str', 'list', 'tuple']);
function concatMismatchMessage(leftType, rightType) {
return `can only concatenate ${leftType} (not "${rightType}") to ${leftType}`;
}
const NUMERIC_TYPES = new Set(['int', 'bool']);
const REPEATABLE_TYPES = new Set(['str', 'list', 'tuple']);
function sequenceRepeatMismatch(leftType, rightType) {
if (REPEATABLE_TYPES.has(leftType) && !NUMERIC_TYPES.has(rightType)) return rightType;
if (REPEATABLE_TYPES.has(rightType) && !NUMERIC_TYPES.has(leftType)) return leftType;
return null;
}
function unsupportedOperandMessage(op, leftType, rightType) {
return `unsupported operand type(s) for ${op}: '${leftType}' and '${rightType}'`;
}
function binOpTypeMessage(op, left, right) {
const leftType = pyType(left);
const rightType = pyType(right);
if (op === '+' && CONCAT_ONLY_TYPES.has(leftType)) return concatMismatchMessage(leftType, rightType);
const nonIntType = op === '*' ? sequenceRepeatMismatch(leftType, rightType) : null;
if (nonIntType !== null) return `can't multiply sequence by non-int of type '${nonIntType}'`;
return unsupportedOperandMessage(op, leftType, rightType);
}
function unaryMinusMessage(value) {
return `bad operand type for unary -: '${pyType(value)}'`;
}
function unaryPlusMessage(value) {
return `bad operand type for unary +: '${pyType(value)}'`;
}
function compareMessage(op, left, right) {
return `'${op}' not supported between instances of '${pyType(left)}' and '${pyType(right)}'`;
}
function containsMessage(container) {
return `argument of type '${pyType(container)}' is not a container or iterable`;
}
function stringContainsMessage(item) {
return `'in <string>' requires string as left operand, not ${pyType(item)}`;
}
function notIterableMessage(value) {
return `'${pyType(value)}' object is not iterable`;
}
function starredNotIterableMessage(value) {
return `Value after * must be an iterable, not ${pyType(value)}`;
}
function notSubscriptableMessage(value) {
return `'${pyType(value)}' object is not subscriptable`;
}
function noLenMessage(value) {
return `object of type '${pyType(value)}' has no len()`;
}
function notCallableMessage(value) {
return `'${pyType(value)}' object is not callable`;
}
function noAttributeMessage(value, name) {
return `'${pyType(value)}' object has no attribute '${name}'`;
}
function itemAssignmentMessage(value) {
return `'${pyType(value)}' object does not support item assignment`;
}
const INDEX_TYPE_MESSAGES = {
list: (indexType) => `list indices must be integers or slices, not ${indexType}`,
tuple: (indexType) => `tuple indices must be integers or slices, not ${indexType}`,
range: (indexType) => `range indices must be integers or slices, not ${indexType}`,
str: (indexType) => `string indices must be integers, not '${indexType}'`,
};
function indexTypeMessage(kind, indexValue) {
return INDEX_TYPE_MESSAGES[kind](pyType(indexValue));
}
const INDEX_RANGE_MESSAGES = {
list: 'list index out of range',
tuple: 'tuple index out of range',
str: 'string index out of range',
range: 'range object index out of range',
};
const LIST_ASSIGN_RANGE_MESSAGE = 'list assignment index out of range';
function indexRangeMessage(kind, { isAssignment = false } = {}) {
return isAssignment ? LIST_ASSIGN_RANGE_MESSAGE : INDEX_RANGE_MESSAGES[kind];
}
const SLICE_INDEX_TYPE_MESSAGE = 'slice indices must be integers or None or have an __index__ method';
const SLICE_STEP_ZERO_MESSAGE = 'slice step cannot be zero';
function unhashableContextMessage(value, contextLabel, innerMessage) {
return `cannot use '${pyType(value)}' as a ${contextLabel} (${innerMessage})`;
}
function tooManyValuesMessage(expected, got) {
return `too many values to unpack (expected ${expected}, got ${got})`;
}
function notEnoughValuesMessage(expected, got) {
return `not enough values to unpack (expected ${expected}, got ${got})`;
}
function unpackMismatchMessage(expected, got) {
return got > expected ? tooManyValuesMessage(expected, got) : notEnoughValuesMessage(expected, got);
}
function notEnoughValuesForStarredMessage(fixedCount, got) {
return `not enough values to unpack (expected at least ${fixedCount}, got ${got})`;
}
function extendedSliceSizeMessage(gotSize, sliceSize) {
return `attempt to assign sequence of size ${gotSize} to extended slice of size ${sliceSize}`;
}
function nameErrorMessage(name) {
return `name '${name}' is not defined`;
}
function unboundLocalMessage(name) {
return `cannot access local variable '${name}' where it is not associated with a value`;
}
function rangeArgTypeMessage(value) {
return `'${pyType(value)}' object cannot be interpreted as an integer`;
}
const RANGE_TOO_FEW_ARGS_MESSAGE = 'range expected at least 1 argument, got 0';
function rangeTooManyArgsMessage(count) {
return `range expected at most 3 arguments, got ${count}`;
}
function setTooManyArgsMessage(count) {
return `set expected at most 1 argument, got ${count}`;
}
function intTooManyArgsMessage(count) {
return `int expected at most 2 arguments, got ${count}`;
}
function intArgTypeMessage(value) {
return `int() argument must be a string, a bytes-like object or a real number, not '${pyType(value)}'`;
}
function absArgCountMessage(count) {
return `abs() takes exactly one argument (${count} given)`;
}
function absArgTypeMessage(value) {
return `bad operand type for abs(): '${pyType(value)}'`;
}
const SUM_TOO_FEW_ARGS_MESSAGE = 'sum() takes at least 1 positional argument (0 given)';
function sumTooManyArgsMessage(count) {
return `sum() takes at most 2 arguments (${count} given)`;
}
function extremeTooFewArgsMessage(name) {
return `${name} expected at least 1 argument, got 0`;
}
function extremeEmptyMessage(name) {
return `${name}() iterable argument is empty`;
}
function extremeUnexpectedKeywordMessage(name, keywordName) {
return `${name}() got an unexpected keyword argument '${keywordName}'`;
}
const EXTENDED_SLICE_NOT_ITERABLE_MESSAGE = 'must assign iterable to extended slice';
function unpackNotIterableMessage(value) {
return `cannot unpack non-iterable ${pyType(value)} object`;
}
function methodArgCountMessage(qualifiedName, count) {
return `${qualifiedName}() takes exactly one argument (${count} given)`;
}
Object.assign($out, { SLICE_INDEX_TYPE_MESSAGE, SLICE_STEP_ZERO_MESSAGE, RANGE_TOO_FEW_ARGS_MESSAGE, SUM_TOO_FEW_ARGS_MESSAGE, EXTENDED_SLICE_NOT_ITERABLE_MESSAGE });
},
'src/py/value-types.js': ($out, $need, $part, $here) => {
Object.assign($out, { pyRangeItem, pyRangeValues, pyType, pyTruthy, hashKey });
const { PyError } = $need('src/py/errors.js');
const NONE = Object.freeze({ pyNone:true });
class PyTuple {
constructor(items) {
this.items = items;
}
}
function assignBounds(instance,bounds) {
instance.start = bounds.start;
instance.stop = bounds.stop;
instance.step = bounds.step;
}
class PySlice {
constructor(start,stop,step) {
assignBounds(this,{ start,stop,step });
}
}
class PyDict {
constructor() {
this.entries = new Map();
}
}
class PySet {
constructor() {
this.items = new Map();
}
}
class PyBuiltinFunction {
constructor(name) {
this.name = name;
}
}
function pyRangeLength(start,stop,step) {
if (step > 0) return stop > start ? Math.ceil((stop - start) / step) :0;
return stop < start ? Math.ceil((start - stop) / -step) :0;
}
class PyRange {
constructor(start,stop,step) {
assignBounds(this,{ start,stop,step });
this.length = pyRangeLength(start,stop,step);
}
}
function pyRangeItem(range,at) {
return range.start + at * range.step;
}
function pyRangeValues(range) {
const values = [];
for (let at = 0; at < range.length; at += 1) values.push(pyRangeItem(range,at));
return values;
}
const TYPE_NAME = Symbol('type');
Object.entries({
tuple:PyTuple,dict:PyDict,set:PySet,slice:PySlice,range:PyRange,builtin_function_or_method:PyBuiltinFunction,
}).forEach(([name,type]) => { type.prototype[TYPE_NAME] = name; });
const PRIMITIVE_TYPE_NAMES = { boolean:'bool',number:'int',string:'str' };
function pyType(value) {
const primitive = PRIMITIVE_TYPE_NAMES[typeof value];
if (primitive) return primitive;
if (Array.isArray(value)) return 'list';
if (value === NONE) return 'NoneType';
const name = value && value[TYPE_NAME];
if (!name) throw new PyError('TypeError');
return name;
}
const TRUTHY_CHECKS = {
NoneType:() => false,
bool:(value) => value,
int:(value) => value !== 0,
str:(value) => value.length > 0,
list:(value) => value.length > 0,
tuple:(value) => value.items.length > 0,
dict:(value) => value.entries.size > 0,
set:(value) => value.items.size > 0,
slice:() => true,
range:(value) => value.length > 0,
builtin_function_or_method:() => true,
};
function pyTruthy(value) {
if (typeof value === 'boolean') return value;
return TRUTHY_CHECKS[pyType(value)](value);
}
const HASH_BUILDERS = {
NoneType:() => 'N',
bool:(value) => (value ? 1 : 0),
int:(value) => value,
str:(value) => `s:${value}`,
tuple:(value) => `t:${value.items.map(hashKey).join(',')}`,
slice:(value) => `l:${hashKey(value.start)}:${hashKey(value.stop)}:${hashKey(value.step)}`,
builtin_function_or_method:(value) => `b:${value.name}`,
};
function hashKey(value) {
const jsType = typeof value;
if (jsType === 'number') return value;
if (jsType === 'boolean') return value ? 1 :0;
const type = pyType(value);
const build = HASH_BUILDERS[type];
if (!build) throw new PyError('TypeError',`unhashable type: '${type}'`);
return build(value);
}
Object.assign($out, { NONE, PyTuple, PySlice, PyDict, PySet, PyRange, PyBuiltinFunction });
},
'src/py/errors.js': ($out, $need, $part, $here) => {
const ERROR_CLASSES = Object.freeze([
'TypeError','KeyError','IndexError','ValueError','AttributeError','NameError',
'UnboundLocalError','ZeroDivisionError','RuntimeError',
]);
class PyError extends Error {
constructor(pyClass,message) {
super(message ?? pyClass);
this.pyClass = pyClass;
this.pyMessage = message ?? null;
}
}
class TimeLimitExceeded extends Error {}
class PyReturn {
constructor(value) {
this.value = value;
}
}
Object.assign($out, { PyError, TimeLimitExceeded, PyReturn, ERROR_CLASSES });
},
'src/judge/lesson.js': ($out, $need, $part, $here) => {
Object.assign($out, { lessonOf });
const { pyRepr } = $need('src/py/repr.js');
const { compileProgram, runProgram, SMALL_STEPS } = $need('src/judge/index.js');
const { matches } = $need('src/judge/compare.js');
const { sourceOf } = $need('src/judge/source.js');
const MOST_MOMENTS = 2000;
const NAME = /[a-z_]\w*/gi;
const IS_TEST = /^(if|elif|while)\b/;
const IS_FOR = /^for\b/;
const IS_ELSE = /^else\b/;
const lineOf = ({ slots }, slot) => ({ slot, depth: slots[slot][0], text: slots[slot][1] });
const inOrder = (problem, order) => order.map((slot) => lineOf(problem, slot));
const rightOrder = ({ slots }) => [...slots.keys()];
const rightLines = (problem) => inOrder(problem, rightOrder(problem));
const withLine = (problem, { slot, text }) => rightLines(problem).map((line) => (line.slot === slot ? { ...line, text } : line));
const programOf = ({ params }, lines) => compileProgram(sourceOf(params, lines));
const placesOf = (lines) => [null, null, ...lines.flatMap(({ slot, text }) => text.split('\n').map((row, at) => ({ slot, at })))];
const shownArgs = ({ params }, input) => new Map(params.map((name, index) => [name, pyRepr(input[index])]));
const shownScope = (scope) => new Map([...scope].map(([name, value]) => [name, pyRepr(value)]));
function watched(problem, lines, input) {
const places = placesOf(lines);
const moments = [];
const watch = ({ line }, scope) => {
if (moments.length < MOST_MOMENTS) moments.push({ ...places[line], vars: shownScope(scope) });
};
return { moments, run: runProgram(programOf(problem, lines), input, { most: SMALL_STEPS, watch }) };
}
function changedNames(one, two) {
const names = new Set([...one.vars.keys(), ...two.vars.keys()]);
return [...names].filter((name) => one.vars.get(name) !== two.vars.get(name));
}
const isSame = (one, two) => one.slot === two?.slot && one.at === two.at && changedNames(one, two).length === 0;
function firstChange(mine, other) {
const at = mine.findIndex((one, index) => !isSame(one, other[index]));
return at < 0 ? mine.length : at;
}
const listed = (vars, names) => names.filter((name) => vars.has(name)).map((name) => `${name} = ${vars.get(name)}`).join(', ');
function endOf({ letter, got, error }) {
if (letter === 'T') return 'never ends';
return error ?? `gives ${pyRepr(got)}`;
}
function readBy(text, vars, args) {
if (IS_FOR.test(text)) return '';
return listed(vars, [...new Set(text.match(NAME))].filter((name) => vars.get(name) !== args.get(name)));
}
const hasBody = (text) => !text.endsWith(':');
function wayOf(moments, { text, slot, next }) {
if (IS_ELSE.test(text)) return 'takes this case too';
if (!IS_TEST.test(text)) return '';
const last = moments[moments.indexOf(next) - 1];
if (last.slot !== slot) return 'is not asked again';
const isInside = hasBody(text) ? last.at > 0 : next.slot === slot + 1 && next.at === 0;
return `says ${isInside ? 'True' : 'False'}`;
}
function effectOf({ moments, run }, { text, slot, next, before, changed }) {
if (!next) return endOf(run);
if (changed.length > 0) return listed(next.vars, changed) || 'does nothing';
const [way, values] = [wayOf(moments, { text, slot, next }), listed(next.vars, changedNames(before, next))];
return (hasBody(text) ? values || way : way || values) || 'does nothing';
}
function withoutSlot({ moments }, slot) {
return moments.filter((one) => one.slot !== slot);
}
function placeBefore(moments, { slot, next }) {
const past = moments.slice(0, next ? moments.indexOf(next) : moments.length);
const start = past.findLastIndex((one) => one.slot !== slot);
return past[start + 1] ?? past[start];
}
function lineMoment(problem, { slot, text }, input) {
const mine = watched(problem, withLine(problem, { slot, text }), input);
const other = watched(problem, rightLines(problem), input);
const [outside, wanted] = [mine, other].map((one) => withoutSlot(one, slot));
const at = firstChange(outside, wanted);
const next = outside[at];
const before = placeBefore(mine.moments, { slot, next });
const changed = next && wanted[at] ? changedNames(next, wanted[at]) : [];
return {
line: text, before: readBy(text, before.vars, shownArgs(problem, input)),
yours: effectOf(mine, { text, slot, next, before, changed }),
right: effectOf(other, { text: problem.slots[slot][1], slot, next: wanted[at], before, changed }),
};
}
function orderMoment(problem, { order, right, early }, input) {
const mine = watched(problem, inOrder(problem, order), input);
const other = watched(problem, inOrder(problem, right), input);
const at = firstChange(mine.moments, other.moments);
const now = mine.moments[at] ?? mine.moments.at(-1);
const { slot, vars } = now;
if (slot !== early) return { line: problem.slots[early][1], before: '', yours: '', right: null };
const next = mine.moments.slice(at + 1).find((one) => one.slot !== slot || one.at === 0);
const [, text] = problem.slots[slot];
return {
line: text, before: readBy(text, vars, shownArgs(problem, input)),
yours: effectOf(mine, { text, slot, next, before: now, changed: next ? changedNames(now, next) : [] }), right: null,
};
}
function smallestFailure({ compare, tests }, func) {
const isFailed = ([input, expected]) => {
const { letter, got } = runProgram(func, input, { most: SMALL_STEPS });
return letter !== 'D' || !matches(compare, got, expected);
};
const sizeOf = ([input]) => pyRepr(input).length;
return tests.filter(isFailed).sort((one, two) => sizeOf(one) - sizeOf(two))[0];
}
function isWrong(problem, order) {
const func = programOf(problem, inOrder(problem, order));
return Boolean(func && smallestFailure(problem, func));
}
function firstEarly(problem, order) {
let right = rightOrder(problem);
for (const [index, slot] of order.entries()) {
const moved = right.filter((one) => one !== slot).toSpliced(index, 0, slot);
const func = programOf(problem, inOrder(problem, moved));
if (!func) return { order, right, early: slot };
if (smallestFailure(problem, func)) return { order: moved, right, early: slot };
right = moved;
}
return { order, right, early: null };
}
function lessonWith(problem, { lines, momentIn }) {
const func = programOf(problem, lines);
const failed = func && smallestFailure(problem, func);
if (!failed) return null;
const [input, expected] = failed;
return {
input: listed(shownArgs(problem, input), problem.params), ...momentIn(input),
end: endOf(runProgram(func, input, { most: SMALL_STEPS })), wanted: pyRepr(expected),
};
}
function lessonOf(problem, mistake) {
if (!mistake.order) return lessonWith(problem, { lines: withLine(problem, mistake), momentIn: (input) => lineMoment(problem, mistake, input) });
if (!isWrong(problem, mistake.order)) return null;
const early = firstEarly(problem, mistake.order);
return lessonWith(problem, { lines: inOrder(problem, early.order), momentIn: (input) => orderMoment(problem, early, input) });
}
},
'src/judge/source.js': ($out, $need, $part, $here) => {
Object.assign($out, { sourceOf });
const TAB = '    ';
function sourceOf(params, lines) {
const rows = lines.flatMap(({ depth, text }) => text.split('\n').map((row) => TAB.repeat(depth) + row));
return [`def solve(${params.join(', ')}):`, ...rows, ''].join('\n');
}
},
'src/judge/compare.js': ($out, $need, $part, $here) => {
Object.assign($out, { sameValue, matches });
const { pyType } = $need('src/py/value-types.js');
const { pyEquals } = $need('src/py/compare.js');
const { pyRepr } = $need('src/py/repr.js');
const PAIR_LENGTH = 2;
function sameValue(got,wanted) {
if (pyType(got) !== pyType(wanted)) return false;
if (Array.isArray(wanted)) {
return got.length === wanted.length && got.every((item,i) => sameValue(item,wanted[i]));
}
return pyEquals(got,wanted);
}
function isIntPair(got) {
return Array.isArray(got) && got.length === PAIR_LENGTH && got.every((item) => pyType(item) === 'int');
}
function numericSort(values) {
return [...values].sort((left,right) => left - right);
}
function pairAnyOrder(got,wanted) {
return isIntPair(got) && pyEquals(numericSort(got),numericSort(wanted));
}
function reprSorted(values) {
return values.map((value) => pyRepr(value)).sort();
}
function unordered(got,wanted) {
if (!Array.isArray(got) || !Array.isArray(wanted) || got.length !== wanted.length) return false;
const gotSorted = reprSorted(got);
const wantedSorted = reprSorted(wanted);
return gotSorted.every((repr,i) => repr === wantedSorted[i]);
}
const COMPARATORS = { pair_any_order:pairAnyOrder,unordered };
function matches(compare,got,wanted) {
const comparator = COMPARATORS[compare];
return comparator ? comparator(got,wanted) :sameValue(got,wanted);
}
},
'src/py/compare.js': ($out, $need, $part, $here) => {
Object.assign($out, { pyEquals, pyOrder, pyContains });
const { pyType, PyDict } = $need('src/py/value-types.js');
const { dictLookup, dictEntries, dictHas, setHas, setValues } = $need('src/py/containers.js');
const { PyError } = $need('src/py/errors.js');
const { compareMessage, containsMessage, stringContainsMessage } = $need('src/py/error-messages.js');
function numeric(type) {
return type === 'int' || type === 'bool';
}
function listEquals(left,right) {
return left.length === right.length && left.every((item,index) => pyEquals(item,right[index]));
}
function tupleEquals(left,right) {
return listEquals(left.items,right.items);
}
function sameEntry(dict,key,value) {
const found = dictLookup(dict,key);
return found.found && pyEquals(value,found.value);
}
function dictEquals(left,right) {
if (left.entries.size !== right.entries.size) return false;
return dictEntries(left).every(([key,value]) => sameEntry(right,key,value));
}
function setEquals(left,right) {
return left.items.size === right.items.size && setValues(left).every((item) => setHas(right,item));
}
function sliceEquals(left,right) {
return pyEquals(left.start,right.start) && pyEquals(left.stop,right.stop) && pyEquals(left.step,right.step);
}
const EQUALITY_BY_TYPE = { list:listEquals,tuple:tupleEquals,dict:dictEquals,set:setEquals,slice:sliceEquals };
function pyEquals(left,right) {
const leftType = pyType(left);
const rightType = pyType(right);
if (numeric(leftType) && numeric(rightType)) return Number(left) === Number(right);
if (leftType !== rightType) return false;
const compare = EQUALITY_BY_TYPE[leftType];
return compare ? compare(left,right) :left === right;
}
const NUMERIC_OPS = {
'<':(left,right) => left < right,'>':(left,right) => left > right,
'<=':(left,right) => left <= right,'>=':(left,right) => left >= right,
};
const SIGN_OPS = {
'<':(sign) => sign < 0,'>':(sign) => sign > 0,'<=':(sign) => sign <= 0,'>=':(sign) => sign >= 0,
};
function isSubset(left,right) {
return setValues(left).every((item) => setHas(right,item));
}
const SET_OPS = {
'<=':(left,right) => isSubset(left,right),
'<':(left,right) => isSubset(left,right) && left.items.size !== right.items.size,
'>=':(left,right) => isSubset(right,left),
'>':(left,right) => isSubset(right,left) && left.items.size !== right.items.size,
};
function elementSign(left,right) {
if (pyEquals(left,right)) return 0;
return pyOrder('<',left,right) ? -1 :1;
}
function lexCompare(leftItems,rightItems) {
const shortest = Math.min(leftItems.length,rightItems.length);
for (let index = 0; index < shortest; index += 1) {
const sign = elementSign(leftItems[index],rightItems[index]);
if (sign !== 0) return sign;
}
return Math.sign(leftItems.length - rightItems.length);
}
function numericOrder(op,left,right) {
return NUMERIC_OPS[op](Number(left),Number(right));
}
function strOrder(op,left,right) {
return NUMERIC_OPS[op](left,right);
}
function listOrder(op,left,right) {
return SIGN_OPS[op](lexCompare(left,right));
}
function tupleOrder(op,left,right) {
return SIGN_OPS[op](lexCompare(left.items,right.items));
}
function setOrder(op,left,right) {
return SET_OPS[op](left,right);
}
const SAME_TYPE_ORDERS = { str:strOrder,list:listOrder,tuple:tupleOrder,set:setOrder };
function orderFamily(leftType,rightType) {
if (numeric(leftType) && numeric(rightType)) return numericOrder;
return leftType === rightType ? SAME_TYPE_ORDERS[leftType] :undefined;
}
function pyOrder(op,left,right) {
const family = orderFamily(pyType(left),pyType(right));
if (!family) throw new PyError('TypeError',compareMessage(op,left,right));
return family(op,left,right);
}
function containsInStr(item,text) {
if (pyType(item) !== 'str') throw new PyError('TypeError',stringContainsMessage(item));
return text.includes(item);
}
function setContains(item,container) {
if (pyType(item) !== 'set') return setHas(container,item);
return setValues(container).some((element) => pyEquals(item,element));
}
function withinRangeBounds(value,range) {
return range.step > 0
? value >= range.start && value < range.stop
:value <= range.start && value > range.stop;
}
function rangeContains(item,range) {
const type = pyType(item);
if (type !== 'int' && type !== 'bool') return false;
const value = Number(item);
return withinRangeBounds(value,range) && (value - range.start) % range.step === 0;
}
function numericEquals(item,element) {
const type = typeof element;
return (type === 'number' || type === 'boolean') && Number(item) === Number(element);
}
function sequenceContains(item,items) {
if (typeof item === 'number' || typeof item === 'boolean') {
for (let i = 0; i < items.length; i += 1) if (numericEquals(item,items[i])) return true;
return false;
}
return items.some((element) => pyEquals(item,element));
}
const CONTAINS_TESTS = {
list:(item,container) => sequenceContains(item,container),
tuple:(item,container) => sequenceContains(item,container.items),
str:containsInStr,
dict:(item,container) => dictHas(container,item),
set:setContains,
range:rangeContains,
};
function pyContains(item,container) {
if (container instanceof PyDict) return dictHas(container,item);
const test = CONTAINS_TESTS[pyType(container)];
if (!test) throw new PyError('TypeError',containsMessage(container));
return test(item,container);
}
},
'src/judge/index.js': ($out, $need, $part, $here) => {
Object.assign($out, { runProgram, compileProgram, judgeProgram });
const { parseModule } = $need('src/py/parse.js');
const { callFunction } = $need('src/py/run.js');
const { Meter } = $need('src/py/meter.js');
const { pyDeepCopy } = $need('src/py/copy.js');
const { PyError, TimeLimitExceeded } = $need('src/py/errors.js');
const { brokenRow } = $need('src/judge/broken-row.js');
const { matches } = $need('src/judge/compare.js');
const { hashResult } = $need('src/judge/hash.js');
const { maxTestArgs } = $need('src/judge/max-tests.js');
const SMALL_STEPS = 20000;
const STEP_ROOM = 8;
function failedRun(error, meter) {
if (error instanceof TimeLimitExceeded) return { letter: 'T', steps: meter.ops };
if (error instanceof PyError) return { letter: 'R', steps: meter.ops, error: `${error.pyClass}: ${error.pyMessage}` };
throw error;
}
function runProgram(func, args, { most, watch = null }) {
const meter = new Meter(most);
try {
const got = callFunction(func, args.map(pyDeepCopy), { meter, watch });
return { letter: 'D', steps: meter.ops, got };
} catch (error) {
return failedRun(error, meter);
}
}
function compileProgram(source) {
const parsed = parseModule(source);
return parsed.ok ? parsed.body[0] : null;
}
function judged(run, right) {
if (run.letter !== 'D') return run;
return { ...run, letter: right(run.got) ? 'P' : 'W' };
}
function smallTest(problem, func, [input, expected]) {
const run = judged(runProgram(func, input, { most: SMALL_STEPS }), (got) => matches(problem.compare, got, expected));
return { ...run, input, expected };
}
function largestTest(problem, func) {
const { args, steps, hash } = problem.max;
const run = runProgram(func, maxTestArgs(args), { most: steps * STEP_ROOM });
return { ...judged(run, (got) => hashResult(problem.compare, got) === hash), largest: true };
}
function* resultsOf(problem, func) {
for (const test of problem.tests) yield smallTest(problem, func, test);
yield largestTest(problem, func);
}
function judgeProgram(problem, source) {
const of = problem.tests.length + 1;
const parsed = parseModule(source);
if (!parsed.ok) return { passed: 0, of, failure: { letter: 'S', ...brokenRow(source, parsed.line) } };
let passed = 0;
for (const result of resultsOf(problem, parsed.body[0])) {
if (result.letter !== 'P') return { passed, of, failure: result };
passed += 1;
}
return { passed, of, failure: null };
}
Object.assign($out, { SMALL_STEPS, STEP_ROOM });
},
'src/judge/max-tests.js': ($out, $need, $part, $here) => {
Object.assign($out, { maxTestArgs, resolveMaxArg });
const DEFAULT_STEP = 1;
const DEFAULT_START = 0;
const DEFAULT_REVERSE = false;
function genRange({ start,stop,step = DEFAULT_STEP }) {
const values = [];
for (let value = start; step > 0 ? value < stop :value > stop; value += step) values.push(value);
return values;
}
function genSawtooth({ size,top,period }) {
const values = [];
for (let i = 0; i < size; i += 1) values.push(top - (i % period));
return values;
}
function genTextCycle({ size,first,count,reverse = DEFAULT_REVERSE }) {
let text = '';
for (let i = 0; i < size; i += 1) text += String.fromCharCode(first + (i % count));
return reverse ? Array.from(text).reverse().join('') :text;
}
function genTextRepeat({ parts }) {
return parts.map(([text,times]) => text.repeat(times)).join('');
}
function genCycleList({ items,size }) {
const values = [];
for (let i = 0; i < size; i += 1) values.push(items[i % items.length]);
return values;
}
function genRepeat({ value,size }) {
return new Array(size).fill(value);
}
function genGridRange({ rows,cols,start = DEFAULT_START,step = DEFAULT_STEP }) {
const grid = [];
for (let row = 0; row < rows; row += 1) {
const line = [];
for (let col = 0; col < cols; col += 1) line.push(start + (row * cols + col) * step);
grid.push(line);
}
return grid;
}
function genRotate({ of,by }) {
const values = resolveMaxArg(of);
return values.slice(by).concat(values.slice(0,by));
}
function genConcat({ parts }) {
const values = parts.map(resolveMaxArg);
return typeof values[0] === 'string' ? values.join('') :values.flat(1);
}
function genConst({ value }) {
return value;
}
const MAX_ARG_GENERATORS = {
range:genRange,
sawtooth:genSawtooth,
text_cycle:genTextCycle,
text_repeat:genTextRepeat,
cycle_list:genCycleList,
repeat:genRepeat,
grid_range:genGridRange,
rotate:genRotate,
concat:genConcat,
const:genConst,
};
function resolveMaxArg(argSpec) {
return MAX_ARG_GENERATORS[argSpec.gen](argSpec);
}
function maxTestArgs(argSpecs) {
return argSpecs.map(resolveMaxArg);
}
Object.assign($out, { MAX_ARG_GENERATORS });
},
'src/judge/hash.js': ($out, $need, $part, $here) => {
Object.assign($out, { hashResult });
const { pyRepr } = $need('src/py/repr.js');
const OFFSET = 2166136261;
const PRIME = 16777619;
function hashText(text) {
let hash = OFFSET;
for (let at = 0; at < text.length; at += 1) hash = Math.imul(hash ^ text.charCodeAt(at), PRIME) >>> 0;
return hash;
}
function byRepr(left, right) {
const [first, second] = [pyRepr(left), pyRepr(right)];
if (first === second) return 0;
return first < second ? -1 : 1;
}
function hashResult(compare, value) {
const free = compare !== 'exact' && Array.isArray(value);
return hashText(JSON.stringify(free ? [...value].sort(byRepr) : value));
}
},
'src/judge/broken-row.js': ($out, $need, $part, $here) => {
Object.assign($out, { brokenRow });
const depthOf = (row) => row.length - row.trimStart().length;
const isOpener = (row) => row.trimEnd().endsWith(':');
const tooDeepAt = (rows, end) => rows.findIndex((row, at) => at > 0 && at < end && depthOf(row) > depthOf(rows[at - 1]) && !isOpener(rows[at - 1]));
function brokenRow(source, line) {
const rows = source.split('\n');
const [above, row] = [rows[line - 2] ?? '', rows[line - 1] ?? ''];
if (isOpener(above) && depthOf(row) <= depthOf(above)) return { row: above.trim(), rule: 'below' };
if (row.trim() === '') return { row: above.trim(), rule: null };
if (/^(else|elif)\b/.test(row.trim())) return { row: row.trim(), rule: 'if' };
const deep = tooDeepAt(rows, line);
if (deep > 0) return { row: rows[deep].trim(), rule: 'above' };
return { row: row.trim(), rule: depthOf(row) < depthOf(above) ? 'level' : null };
}
},
'src/py/copy.js': ($out, $need, $part, $here) => {
Object.assign($out, { pyDeepCopy });
const { pyType, PyTuple, PyDict, PySet } = $need('src/py/value-types.js');
const { dictEntries, dictSet, setValues, setAdd } = $need('src/py/containers.js');
function copyList(value) {
return value.map(pyDeepCopy);
}
function copyTuple(value) {
return new PyTuple(value.items.map(pyDeepCopy));
}
function copyDict(value) {
const fresh = new PyDict();
for (const [key,item] of dictEntries(value)) dictSet(fresh,pyDeepCopy(key),pyDeepCopy(item));
return fresh;
}
function copySet(value) {
const fresh = new PySet();
for (const item of setValues(value)) setAdd(fresh,pyDeepCopy(item));
return fresh;
}
const DEEP_COPIERS = { list:copyList,tuple:copyTuple,dict:copyDict,set:copySet };
function pyDeepCopy(value) {
const copy = DEEP_COPIERS[pyType(value)];
return copy ? copy(value) :value;
}
},
'src/py/meter.js': ($out, $need, $part, $here) => {
const { TimeLimitExceeded } = $need('src/py/errors.js');
class Meter {
constructor(budget) {
this.ops = 0;
this.budget = budget;
}
charge(amount) {
this.ops += amount;
if (this.ops > this.budget) throw new TimeLimitExceeded();
}
}
Object.assign($out, { Meter });
},
'src/py/run.js': ($out, $need, $part, $here) => {
Object.assign($out, { callFunction });
const { NONE } = $need('src/py/value-types.js');
const { RunContext, setVar } = $need('src/py/run-context.js');
const { execBody } = $need('src/py/run-stmt.js');
const { PyError, PyReturn, TimeLimitExceeded } = $need('src/py/errors.js');
const { INTERNAL_ERROR_CLASS } = $need('src/py/arith.js');
const { collectLocalNames } = $need('src/py/scope.js');
function bindParams(funcNode,args,ctx) {
funcNode.params.forEach((name,i) => setVar(ctx,name,args[i]));
}
function asInternalError(signal) {
return new PyError(INTERNAL_ERROR_CLASS,`internal error: ${signal.message ?? signal}`);
}
function runBody(funcNode,ctx) {
execBody(funcNode.body,ctx);
return NONE;
}
function callFunction(funcNode,args,run) {
try {
const ctx = new RunContext(run.meter,collectLocalNames(funcNode.body),run.watch);
bindParams(funcNode,args,ctx);
return runBody(funcNode,ctx);
} catch (signal) {
if (signal instanceof PyReturn) return signal.value;
if (signal instanceof PyError || signal instanceof TimeLimitExceeded) throw signal;
throw asInternalError(signal);
}
}
},
'src/py/scope.js': ($out, $need, $part, $here) => {
Object.assign($out, { collectLocalNames });
const NESTED_BODY_KEYS = ['body', 'orelse'];
const BLOCK_TYPES = new Set(['If', 'For', 'While']);
function addAssignedNames(target, names) {
if (target.type === 'Name') { names.add(target.id); return; }
if (target.type === 'Tuple') { target.elts.forEach((element) => addAssignedNames(element, names)); return; }
if (target.type === 'Starred') addAssignedNames(target.value, names);
}
function addFromStatement(node, names) {
if (node.type === 'Assign') node.targets.forEach((target) => addAssignedNames(target, names));
else if (node.type === 'AnnAssign' || node.type === 'AugAssign') addAssignedNames(node.target, names);
else if (node.type === 'For') addAssignedNames(node.target, names);
}
function addFromBlock(node, names) {
NESTED_BODY_KEYS.forEach((key) => { if (node[key]) addFromBody(node[key], names); });
}
function addFromBody(statements, names) {
statements.forEach((node) => {
addFromStatement(node, names);
if (BLOCK_TYPES.has(node.type)) addFromBlock(node, names);
});
}
function collectLocalNames(statements) {
const names = new Set();
addFromBody(statements, names);
return names;
}
},
'src/py/arith.js': ($out, $need, $part, $here) => {
Object.assign($out, { applyBinOp, negateValue, posateValue, guardIntMagnitude, isNumericType, repeatResultSize });
const { pyType, PyTuple } = $need('src/py/value-types.js');
const { PyError } = $need('src/py/errors.js');
const { binOpTypeMessage, unaryMinusMessage, unaryPlusMessage } = $need('src/py/error-messages.js');
const MAX_INT_MAGNITUDE = Number.MAX_SAFE_INTEGER;
const ZERO_DIVISION_MESSAGE = 'division by zero';
const INTERNAL_ERROR_CLASS = 'InternalError';
function isNumericType(type) {
return type === 'int' || type === 'bool';
}
function guardIntMagnitude(value) {
if (typeof value === 'number' && Math.abs(value) > MAX_INT_MAGNITUDE) {
throw new PyError(INTERNAL_ERROR_CLASS,'integer too large for this judge');
}
return value;
}
function requireNumericPair(op,left,right) {
if (!isNumericType(pyType(left)) || !isNumericType(pyType(right))) {
throw new PyError('TypeError',binOpTypeMessage(op,left,right));
}
}
function requireNonZeroDivisor(right) {
if (Number(right) === 0) throw new PyError('ZeroDivisionError',ZERO_DIVISION_MESSAGE);
}
function repeatList(list,count) {
return Array.from({ length:list.length * Math.max(count,0) },(_,at) => list[at % list.length]);
}
function repeatCount(value) {
return isNumericType(pyType(value)) ? Number(value) :null;
}
function addValues(left,right) {
const lt = pyType(left);
const rt = pyType(right);
if (isNumericType(lt) && isNumericType(rt)) return guardIntMagnitude(Number(left) + Number(right));
if (lt === 'str' && rt === 'str') return left + right;
if (lt === 'list' && rt === 'list') return [...left,...right];
if (lt === 'tuple' && rt === 'tuple') return new PyTuple([...left.items,...right.items]);
throw new PyError('TypeError',binOpTypeMessage('+',left,right));
}
function subValues(left,right) {
requireNumericPair('-',left,right);
return guardIntMagnitude(Number(left) - Number(right));
}
function sequenceAndCount(sequenceType,left,right) {
if (pyType(left) === sequenceType && repeatCount(right) !== null) return [left,repeatCount(right)];
if (pyType(right) === sequenceType && repeatCount(left) !== null) return [right,repeatCount(left)];
return null;
}
function mulValues(left,right) {
if (isNumericType(pyType(left)) && isNumericType(pyType(right))) return guardIntMagnitude(Number(left) * Number(right));
const list = sequenceAndCount('list',left,right);
if (list) return repeatList(list[0],list[1]);
const tuple = sequenceAndCount('tuple',left,right);
if (tuple) return new PyTuple(repeatList(tuple[0].items,tuple[1]));
const str = sequenceAndCount('str',left,right);
if (str) return str[1] > 0 ? str[0].repeat(str[1]) :'';
throw new PyError('TypeError',binOpTypeMessage('*',left,right));
}
function repeatResultSize(left,right) {
const list = sequenceAndCount('list',left,right);
if (list) return list[0].length * Math.max(list[1],0);
const tuple = sequenceAndCount('tuple',left,right);
if (tuple) return tuple[0].items.length * Math.max(tuple[1],0);
const str = sequenceAndCount('str',left,right);
if (str) return str[0].length * Math.max(str[1],0);
return null;
}
function floorDivValues(left,right) {
requireNumericPair('//',left,right);
requireNonZeroDivisor(right);
return guardIntMagnitude(Math.floor(Number(left) / Number(right)));
}
function modValues(left,right) {
requireNumericPair('%',left,right);
requireNonZeroDivisor(right);
const leftNum = Number(left);
const rightNum = Number(right);
return guardIntMagnitude(leftNum - Math.floor(leftNum / rightNum) * rightNum);
}
const BIN_OPS = { '+':addValues,'-':subValues,'*':mulValues,'//':floorDivValues,'%':modValues };
function applyBinOp(op,left,right) {
return BIN_OPS[op](left,right);
}
function negateValue(value) {
if (!isNumericType(pyType(value))) throw new PyError('TypeError',unaryMinusMessage(value));
return guardIntMagnitude(-Number(value));
}
function posateValue(value) {
if (!isNumericType(pyType(value))) throw new PyError('TypeError',unaryPlusMessage(value));
return guardIntMagnitude(Number(value));
}
Object.assign($out, { INTERNAL_ERROR_CLASS });
},
'src/py/run-stmt.js': ($out, $need, $part, $here) => {
Object.assign($out, { execBody, execStatement, headerTest });
const { NONE, pyType, pyTruthy } = $need('src/py/value-types.js');
const { evaluateExpr, applyBinOp } = $need('src/py/run-expr.js');
const { assignTargets, storeTarget } = $need('src/py/run-assign.js');
const { evalSubscriptKey } = $need('src/py/run-subscript.js');
const { extendList } = $need('src/py/run-iterable.js');
const { PyReturn, PyError } = $need('src/py/errors.js');
const { execFor, execWhile } = $need('src/py/run-loop.js');
const { INTERNAL_ERROR_CLASS, repeatResultSize } = $need('src/py/arith.js');
const { augAddCost } = $need('src/py/op-cost.js');
function execExprStmt(node,ctx) {
evaluateExpr(node.value,ctx);
}
function execReturn(node,ctx) {
throw new PyReturn(node.value ? evaluateExpr(node.value,ctx) :NONE);
}
function execAssign(node,ctx) {
assignTargets(node.targets,evaluateExpr(node.value,ctx),ctx);
}
const AUG_TO_BIN = { '+=':'+','-=':'-','*=':'*','//=':'//','%=':'%' };
function augAddResult(current,rhs) {
if (pyType(current) === 'list') { extendList(current,rhs); return current; }
return applyBinOp('+',current,rhs);
}
function augGrowth(op,current,rhs) {
if (op === '+=') return augAddCost(current,rhs);
return op === '*=' ? repeatResultSize(current,rhs) ?? 0 :0;
}
function execAugAssign(node,ctx) {
const current = evaluateExpr(node.target,ctx);
const rhs = evaluateExpr(node.value,ctx);
ctx.meter.charge(augGrowth(node.op,current,rhs));
const result = node.op === '+=' ? augAddResult(current,rhs) :applyBinOp(AUG_TO_BIN[node.op],current,rhs);
storeTarget(node.target,result,ctx);
}
function execAnnSubscriptTarget(target,ctx) {
evaluateExpr(target.object,ctx);
evalSubscriptKey(target.slice,ctx);
}
function execAnnAssign(node,ctx) {
if (node.value) { assignTargets([node.target],evaluateExpr(node.value,ctx),ctx); return; }
if (node.target.type === 'Subscript') execAnnSubscriptTarget(node.target,ctx);
}
function headerTest(node,ctx) {
return pyTruthy(evaluateExpr(node.test,ctx));
}
function execIf(node,ctx) {
execBody(headerTest(node,ctx) ? node.body :node.orelse,ctx);
}
function execStatement(node,ctx) {
switch (node.type) {
case 'ExprStmt':execExprStmt(node,ctx); return;
case 'Return':execReturn(node,ctx); return;
case 'Assign':execAssign(node,ctx); return;
case 'AugAssign':execAugAssign(node,ctx); return;
case 'AnnAssign':execAnnAssign(node,ctx); return;
case 'If':execIf(node,ctx); return;
case 'For':execFor(node,ctx); return;
case 'While':execWhile(node,ctx); return;
default:throw new PyError(INTERNAL_ERROR_CLASS,`unsupported statement: ${node.type}`);
}
}
function execBody(statements,ctx) {
for (let i = 0; i < statements.length; i += 1) {
ctx.meter.charge(1);
if (ctx.watch) ctx.watch(statements[i],ctx.scope);
execStatement(statements[i],ctx);
}
}
},
'src/py/op-cost.js': ($out, $need, $part, $here) => {
Object.assign($out, { containsCost, methodCost, builtinCost, sliceResultCost, augAddCost, joinCost });
const { pyType } = $need('src/py/value-types.js');
const { pySize, hasPySize } = $need('src/py/size.js');
const LINEAR_METHODS = new Set(['count','index','remove','insert']);
const SEQUENCE_TYPES = new Set(['list','tuple','str']);
const ITERABLE_BUILTINS = new Set(['min','max','sum','any','all','list','set','tuple','sorted']);
function containsCost(container) {
return SEQUENCE_TYPES.has(pyType(container)) ? pySize(container) :1;
}
const GROWTH_METHODS = new Set(['extend']);
function methodCost(receiver,name,positionalArgs) {
if (GROWTH_METHODS.has(name) && pyType(receiver) === 'list') {
const [argument] = positionalArgs;
return hasPySize(argument) ? pySize(argument) :1;
}
const isSequence = SEQUENCE_TYPES.has(pyType(receiver));
const linear = LINEAR_METHODS.has(name) && isSequence;
const popped = name === 'pop' && positionalArgs.length > 0 && pyType(receiver) === 'list';
return linear || popped ? pySize(receiver) :1;
}
function augAddCost(current,addend) {
if (!SEQUENCE_TYPES.has(pyType(current))) return 0;
return hasPySize(addend) ? pySize(addend) :1;
}
function joinCost(left,right) {
const type = pyType(left);
return SEQUENCE_TYPES.has(type) && type === pyType(right) ? pySize(left) + pySize(right) :0;
}
function sortedCost(size) {
return size > 1 ? size * Math.ceil(Math.log2(size)) :size;
}
function takesSingleIterableArg(name,positionalArgs) {
return name === 'sum' ? positionalArgs.length >= 1 :positionalArgs.length === 1;
}
function builtinCost(name,positionalArgs) {
if (!ITERABLE_BUILTINS.has(name) || !takesSingleIterableArg(name,positionalArgs)) return 1;
const [argument] = positionalArgs;
const size = hasPySize(argument) ? pySize(argument) :1;
return name === 'sorted' ? sortedCost(size) :size;
}
function sliceResultCost(result) {
return pySize(result);
}
},
'src/py/size.js': ($out, $need, $part, $here) => {
Object.assign($out, { pySize, hasPySize });
const { pyType } = $need('src/py/value-types.js');
const { PyError } = $need('src/py/errors.js');
const { noLenMessage } = $need('src/py/error-messages.js');
const SIZE_OF = {
str:(value) => value.length,
list:(value) => value.length,
tuple:(value) => value.items.length,
dict:(value) => value.entries.size,
set:(value) => value.items.size,
range:(value) => value.length,
};
function hasPySize(value) {
return Boolean(SIZE_OF[pyType(value)]);
}
function pySize(value) {
const measure = SIZE_OF[pyType(value)];
if (!measure) throw new PyError('TypeError',noLenMessage(value));
return measure(value);
}
},
'src/py/run-loop.js': ($out, $need, $part, $here) => {
Object.assign($out, { execFor, execWhile });
const { PyTuple, PyRange, pyRangeItem, pyType } = $need('src/py/value-types.js');
const { dictEntries } = $need('src/py/containers.js');
const { evaluateExpr } = $need('src/py/run-expr.js');
const { storeTarget } = $need('src/py/run-assign.js');
const { PyEnumerate } = $need('src/py/run-builtins.js');
const { execBody, headerTest } = $need('src/py/run-stmt.js');
const { PyError } = $need('src/py/errors.js');
const { notIterableMessage } = $need('src/py/error-messages.js');
function listCursor(list) {
return { length:() => list.length,item:(at) => list[at] };
}
function tupleCursor(tuple) {
return { length:() => tuple.items.length,item:(at) => tuple.items[at] };
}
function strCursor(text) {
return { length:() => text.length,item:(at) => text[at] };
}
function rangeCursor(range) {
return { length:() => range.length,item:(at) => pyRangeItem(range,at) };
}
function enumerateCursor(en) {
const inner = sourceCursor(en.target);
return { length:inner.length,item:(at) => new PyTuple([at,inner.item(at)]) };
}
const DICT_MUTATED_MESSAGE = 'dictionary changed size during iteration';
function dictCursor(dict) {
const keys = dictEntries(dict).map(([key]) => key);
const initialSize = dict.entries.size;
const length = () => {
if (dict.entries.size !== initialSize) throw new PyError('RuntimeError',DICT_MUTATED_MESSAGE);
return keys.length;
};
return { length,item:(at) => keys[at] };
}
const SEQUENCE_CURSORS = { list:listCursor,tuple:tupleCursor,str:strCursor,dict:dictCursor };
function refuseSetIteration() {
throw new PyError('InternalError','iterating a set is not supported');
}
function sourceCursor(value) {
if (value instanceof PyRange) return rangeCursor(value);
if (value instanceof PyEnumerate) return enumerateCursor(value);
const type = pyType(value);
if (type === 'set') return refuseSetIteration();
const cursor = SEQUENCE_CURSORS[type];
if (!cursor) throw new PyError('TypeError',notIterableMessage(value));
return cursor(value);
}
function runIterations(node,cursor,ctx) {
for (let at = 0; at < cursor.length(); at += 1) {
ctx.meter.charge(1);
storeTarget(node.target,cursor.item(at),ctx);
execBody(node.body,ctx);
}
}
function execFor(node,ctx) {
const source = evaluateExpr(node.iterable,ctx);
runIterations(node,sourceCursor(source),ctx);
execBody(node.orelse,ctx);
}
function execWhile(node,ctx) {
while (headerTest(node,ctx)) {
ctx.meter.charge(1);
execBody(node.body,ctx);
if (ctx.watch) ctx.watch(node,ctx.scope);
}
execBody(node.orelse,ctx);
}
},
'src/py/run-builtins.js': ($out, $need, $part, $here) => {
const { PySet, PyRange, pyType } = $need('src/py/value-types.js');
const { pySize } = $need('src/py/size.js');
const { pyOrder } = $need('src/py/compare.js');
const { pyRepr } = $need('src/py/repr.js');
const { iterableItems } = $need('src/py/run-iterable.js');
const { setAdd } = $need('src/py/containers.js');
const { applyBinOp, isNumericType } = $need('src/py/arith.js');
const { PyError } = $need('src/py/errors.js');
const { rangeArgTypeMessage, RANGE_TOO_FEW_ARGS_MESSAGE, rangeTooManyArgsMessage, setTooManyArgsMessage, intTooManyArgsMessage, intArgTypeMessage, absArgCountMessage, absArgTypeMessage, SUM_TOO_FEW_ARGS_MESSAGE, sumTooManyArgsMessage, extremeTooFewArgsMessage, extremeEmptyMessage, extremeUnexpectedKeywordMessage } = $need('src/py/error-messages.js');
class PyEnumerate {
constructor(target) {
this.target = target;
}
}
function callLen(positional) {
return pySize(positional[0]);
}
function requireRangeInt(value) {
const type = pyType(value);
if (type !== 'int' && type !== 'bool') throw new PyError('TypeError',rangeArgTypeMessage(value));
return Number(value);
}
function rangeArgsFromThree(positional) {
const step = requireRangeInt(positional[2]);
if (step === 0) throw new PyError('ValueError','range() arg 3 must not be zero');
return { start:requireRangeInt(positional[0]),stop:requireRangeInt(positional[1]),step };
}
const RANGE_MAX_ARGS = 3;
function rangeArgs(positional) {
if (positional.length === 0) throw new PyError('TypeError',RANGE_TOO_FEW_ARGS_MESSAGE);
if (positional.length === 1) return { start:0,stop:requireRangeInt(positional[0]),step:1 };
if (positional.length === 2) return { start:requireRangeInt(positional[0]),stop:requireRangeInt(positional[1]),step:1 };
if (positional.length === RANGE_MAX_ARGS) return rangeArgsFromThree(positional);
throw new PyError('TypeError',rangeTooManyArgsMessage(positional.length));
}
function callRange(positional) {
const { start,stop,step } = rangeArgs(positional);
return new PyRange(start,stop,step);
}
function callEnumerate(positional) {
return new PyEnumerate(positional[0]);
}
function callSet(positional) {
if (positional.length > 1) throw new PyError('TypeError',setTooManyArgsMessage(positional.length));
const made = new PySet();
if (positional.length === 1) iterableItems(positional[0]).forEach((item) => setAdd(made,item));
return made;
}
function pickExtreme(items,better,name) {
if (items.length === 0) throw new PyError('ValueError',extremeEmptyMessage(name));
let current = items[0];
for (let index = 1; index < items.length; index += 1) {
if (better(items[index],current)) current = items[index];
}
return current;
}
function extremeArgs(positional) {
return positional.length === 1 ? iterableItems(positional[0]) :positional;
}
function requireExtremeArgs(name,positional,keyword) {
if (positional.length === 0) throw new PyError('TypeError',extremeTooFewArgsMessage(name));
if (keyword.length > 0) throw new PyError('TypeError',extremeUnexpectedKeywordMessage(name,keyword[0].name));
}
function callExtreme({ better,name,positional,keyword }) {
requireExtremeArgs(name,positional,keyword);
return pickExtreme(extremeArgs(positional),better,name);
}
function pyLess(left,right) {
return typeof left === 'number' && typeof right === 'number' ? left < right :pyOrder('<',left,right);
}
function pyGreater(left,right) {
return typeof left === 'number' && typeof right === 'number' ? left > right :pyOrder('>',left,right);
}
function callMin(positional,keyword) {
return callExtreme({ better:pyLess,name:'min',positional,keyword });
}
function callMax(positional,keyword) {
return callExtreme({ better:pyGreater,name:'max',positional,keyword });
}
const INT_LITERAL_RE = /^[+-]?[0-9]+$/;
function invalidIntLiteral(original) {
return new PyError('ValueError',`invalid literal for int() with base 10: ${pyRepr(original)}`);
}
function intFromString(text) {
const trimmed = text.trim();
if (!INT_LITERAL_RE.test(trimmed)) throw invalidIntLiteral(text);
return Number(trimmed);
}
function callInt(positional) {
if (positional.length === 0) return 0;
if (positional.length > 1) throw new PyError('TypeError',intTooManyArgsMessage(positional.length));
const [value] = positional;
const type = pyType(value);
if (isNumericType(type)) return Number(value);
if (type === 'str') return intFromString(value);
throw new PyError('TypeError',intArgTypeMessage(value));
}
function callAbs(positional) {
if (positional.length !== 1) throw new PyError('TypeError',absArgCountMessage(positional.length));
const [value] = positional;
if (!isNumericType(pyType(value))) throw new PyError('TypeError',absArgTypeMessage(value));
return Math.abs(Number(value));
}
function sumStart(positional) {
return positional.length > 1 ? positional[1] :0;
}
function callSum(positional) {
if (positional.length < 1) throw new PyError('TypeError',SUM_TOO_FEW_ARGS_MESSAGE);
if (positional.length > 2) throw new PyError('TypeError',sumTooManyArgsMessage(positional.length));
const items = iterableItems(positional[0]);
return items.reduce((total,item) => applyBinOp('+',total,item),sumStart(positional));
}
const BUILTINS = {
len:callLen,range:callRange,enumerate:callEnumerate,set:callSet,min:callMin,max:callMax,
int:callInt,sum:callSum,abs:callAbs,
};
Object.assign($out, { BUILTINS, PyEnumerate });
},
'src/py/run-iterable.js': ($out, $need, $part, $here) => {
Object.assign($out, { iterableItems, starredItems, itemsOrThrow, extendList });
const { pyType, pyRangeValues } = $need('src/py/value-types.js');
const { dictEntries, setValues } = $need('src/py/containers.js');
const { PyError } = $need('src/py/errors.js');
const { notIterableMessage, starredNotIterableMessage } = $need('src/py/error-messages.js');
const ITERABLE_ITEMS = {
list:(value) => value,
tuple:(value) => value.items,
str:(value) => Array.from(value),
dict:(value) => dictEntries(value).map(([key]) => key),
set:(value) => setValues(value),
range:(value) => pyRangeValues(value),
};
function itemsOrThrow(value,buildMessage) {
const items = ITERABLE_ITEMS[pyType(value)];
if (!items) throw new PyError('TypeError',buildMessage(value));
return items(value);
}
function iterableItems(value) {
return itemsOrThrow(value,notIterableMessage);
}
function extendList(list,value) {
const items = iterableItems(value);
const { length } = items;
for (let at = 0; at < length; at += 1) list.push(items[at]);
}
function starredItems(value) {
return itemsOrThrow(value,starredNotIterableMessage);
}
},
'src/py/run-assign.js': ($out, $need, $part, $here) => {
Object.assign($out, { storeTarget, assignTargets });
const { pyType } = $need('src/py/value-types.js');
const { dictSet } = $need('src/py/containers.js');
const { sliceWindow, sliceIndexList } = $need('src/py/run-slice.js');
const { iterableItems } = $need('src/py/run-iterable.js');
const { evaluateExpr } = $need('src/py/run-expr.js');
const { evalSubscriptKey, evalPySlice, boundIndex } = $need('src/py/run-subscript.js');
const { setVar } = $need('src/py/run-context.js');
const { PyError } = $need('src/py/errors.js');
const { itemAssignmentMessage, unpackMismatchMessage, notEnoughValuesForStarredMessage, extendedSliceSizeMessage, EXTENDED_SLICE_NOT_ITERABLE_MESSAGE, unpackNotIterableMessage } = $need('src/py/error-messages.js');
function itemsForAssign(value,message) {
try {
return iterableItems(value);
} catch (error) {
if (error instanceof PyError && error.pyClass === 'TypeError') throw new PyError('TypeError',message);
throw error;
}
}
function storeListIndex(list,node,write) {
const at = boundIndex(evaluateExpr(node.slice,write.ctx),list.length,{ kind:'list',isAssignment:true });
list[at] = write.value;
}
function storeListSlice(list,sliceNode,write) {
const window = sliceWindow(evalPySlice(sliceNode,write.ctx),list.length);
const items = itemsForAssign(write.value,EXTENDED_SLICE_NOT_ITERABLE_MESSAGE);
if (window.step === 1) {
list.splice(window.start,Math.max(0,window.stop - window.start),...items);
return;
}
const indices = sliceIndexList(window);
if (items.length !== indices.length) {
throw new PyError('ValueError',extendedSliceSizeMessage(items.length,indices.length));
}
indices.forEach((at,k) => { list[at] = items[k]; });
}
function storeList(list,node,write) {
if (node.slice.type === 'Slice') storeListSlice(list,node.slice,write);
else storeListIndex(list,node,write);
}
function storeSubscript(target,write) {
const object = evaluateExpr(target.object,write.ctx);
const kind = pyType(object);
if (kind === 'dict') { dictSet(object,evalSubscriptKey(target.slice,write.ctx),write.value); return; }
if (kind === 'list') { storeList(object,target,write); return; }
evalSubscriptKey(target.slice,write.ctx);
throw new PyError('TypeError',itemAssignmentMessage(object));
}
function storeTupleFlat(target,items,write) {
if (items.length !== target.elts.length) {
throw new PyError('ValueError',unpackMismatchMessage(target.elts.length,items.length));
}
target.elts.forEach((element,i) => storeTarget(element,items[i],write.ctx));
}
function starIndexOf(target) {
return target.elts.findIndex((element) => element.type === 'Starred');
}
function storeTupleStarred(target,items,write) {
const starIndex = starIndexOf(target);
const fixedCount = target.elts.length - 1;
if (items.length < fixedCount) {
throw new PyError('ValueError',notEnoughValuesForStarredMessage(fixedCount,items.length));
}
const before = target.elts.slice(0,starIndex);
const after = target.elts.slice(starIndex + 1);
const starCount = items.length - fixedCount;
before.forEach((element,i) => storeTarget(element,items[i],write.ctx));
storeTarget(target.elts[starIndex].value,items.slice(starIndex,starIndex + starCount),write.ctx);
after.forEach((element,i) => storeTarget(element,items[starIndex + starCount + i],write.ctx));
}
function storeTuple(target,write) {
const items = itemsForAssign(write.value,unpackNotIterableMessage(write.value));
if (starIndexOf(target) === -1) storeTupleFlat(target,items,write);
else storeTupleStarred(target,items,write);
}
const TARGET_STORERS = {
Subscript:storeSubscript,
Tuple:storeTuple,
};
function storeTarget(target,value,ctx) {
if (target.type === 'Name') { setVar(ctx,target.id,value); return; }
TARGET_STORERS[target.type](target,{ value,ctx });
}
function assignTargets(targets,value,ctx) {
targets.forEach((target) => storeTarget(target,value,ctx));
}
},
'src/py/run-context.js': ($out, $need, $part, $here) => {
Object.assign($out, { getVar, setVar });
const { PyError } = $need('src/py/errors.js');
const { nameErrorMessage, unboundLocalMessage } = $need('src/py/error-messages.js');
class RunContext {
constructor(meter,localNames = new Set(),watch = null) {
this.meter = meter;
this.watch = watch;
this.scope = new Map();
this.localNames = localNames;
}
}
function getVar(ctx,name) {
if (ctx.scope.has(name)) return ctx.scope.get(name);
if (ctx.localNames.has(name)) throw new PyError('UnboundLocalError',unboundLocalMessage(name));
throw new PyError('NameError',nameErrorMessage(name));
}
function setVar(ctx,name,value) {
ctx.scope.set(name,value);
}
Object.assign($out, { RunContext });
},
'src/py/run-subscript.js': ($out, $need, $part, $here) => {
Object.assign($out, { evaluateSubscript, evalPySlice, evalSubscriptKey, boundIndex });
const { NONE, PySlice, pyRangeItem, pyType } = $need('src/py/value-types.js');
const { dictLookup } = $need('src/py/containers.js');
const { pySize } = $need('src/py/size.js');
const { sliceSequence } = $need('src/py/run-slice.js');
const { sliceResultCost } = $need('src/py/op-cost.js');
const { evaluateExpr } = $need('src/py/run-expr.js');
const { pyRepr } = $need('src/py/repr.js');
const { PyError } = $need('src/py/errors.js');
const { notSubscriptableMessage, indexTypeMessage, indexRangeMessage } = $need('src/py/error-messages.js');
const SEQUENCE_KINDS = new Set(['list','tuple','str']);
function evalSlicePart(node,ctx) {
return node === null ? NONE :evaluateExpr(node,ctx);
}
function evalPySlice(node,ctx) {
return new PySlice(evalSlicePart(node.lower,ctx),evalSlicePart(node.upper,ctx),evalSlicePart(node.step,ctx));
}
function evalSubscriptKey(sliceNode,ctx) {
return sliceNode.type === 'Slice' ? evalPySlice(sliceNode,ctx) :evaluateExpr(sliceNode,ctx);
}
function readDict(object,node,ctx) {
const key = evalSubscriptKey(node.slice,ctx);
const { found,value } = dictLookup(object,key);
if (!found) throw new PyError('KeyError',pyRepr(key));
return value;
}
function isIndexType(value) {
return pyType(value) === 'int' || pyType(value) === 'bool';
}
function boundIndex(index,length,{ kind,isAssignment = false }) {
if (!isIndexType(index)) throw new PyError('TypeError',indexTypeMessage(kind,index));
const at = Number(index) < 0 ? Number(index) + length :Number(index);
if (at < 0 || at >= length) throw new PyError('IndexError',indexRangeMessage(kind,{ isAssignment }));
return at;
}
const SEQUENCE_READERS = {
list:(object,at) => object[at],
tuple:(object,at) => object.items[at],
str:(object,at) => object[at],
};
function readSliceOfSequence(object,sliceNode,ctx) {
const result = sliceSequence(object,evalPySlice(sliceNode,ctx));
ctx.meter.charge(sliceResultCost(result));
return result;
}
function readSequenceIndex(object,node,ctx) {
const kind = pyType(object);
const at = boundIndex(evaluateExpr(node.slice,ctx),pySize(object),{ kind });
return SEQUENCE_READERS[kind](object,at);
}
function readSequence(object,node,ctx) {
return node.slice.type === 'Slice' ? readSliceOfSequence(object,node.slice,ctx) :readSequenceIndex(object,node,ctx);
}
function readRangeIndex(object,node,ctx) {
const at = boundIndex(evaluateExpr(node.slice,ctx),object.length,{ kind:'range' });
return pyRangeItem(object,at);
}
function readList(list,node,ctx) {
if (node.slice.type === 'Slice') return readSliceOfSequence(list,node.slice,ctx);
const index = evaluateExpr(node.slice,ctx);
if (typeof index === 'number' && index >= 0 && index < list.length) return list[index];
return list[boundIndex(index,list.length,{ kind:'list' })];
}
function evaluateSubscript(node,ctx) {
const object = evaluateExpr(node.object,ctx);
if (Array.isArray(object)) return readList(object,node,ctx);
const kind = pyType(object);
if (kind === 'dict') return readDict(object,node,ctx);
if (kind === 'range') return readRangeIndex(object,node,ctx);
if (SEQUENCE_KINDS.has(kind)) return readSequence(object,node,ctx);
evalSubscriptKey(node.slice,ctx);
throw new PyError('TypeError',notSubscriptableMessage(object));
}
},
'src/py/run-expr.js': ($out, $need, $part, $here) => {
Object.assign($out, { evaluateExpr });
const { NONE, PyTuple, PyDict, PyBuiltinFunction, pyType, pyTruthy } = $need('src/py/value-types.js');
const { dictSet } = $need('src/py/containers.js');
const { pyEquals, pyOrder, pyContains } = $need('src/py/compare.js');
const { containsCost, joinCost } = $need('src/py/op-cost.js');
const { getVar } = $need('src/py/run-context.js');
const { evaluateCall } = $need('src/py/run-call.js');
const { BUILTINS } = $need('src/py/run-builtins.js');
const { evaluateSubscript, evalPySlice } = $need('src/py/run-subscript.js');
const { applyBinOp, negateValue, posateValue, INTERNAL_ERROR_CLASS, repeatResultSize } = $need('src/py/arith.js');
const { PyError } = $need('src/py/errors.js');
const { starredItems } = $need('src/py/run-iterable.js');
const NAME_CONSTANTS = { True:true,False:false,None:NONE };
function isBareBuiltinName(id,ctx) {
return Boolean(BUILTINS[id]) && !ctx.scope.has(id) && !ctx.localNames.has(id);
}
function evalName(node,ctx) {
const value = ctx.scope.get(node.id);
if (value !== undefined) return value;
if (isBareBuiltinName(node.id,ctx)) return new PyBuiltinFunction(node.id);
return getVar(ctx,node.id);
}
function evalNameConstant(node) {
return NAME_CONSTANTS[node.value];
}
function evaluateElements(elts,ctx) {
const items = [];
for (const elt of elts) {
if (elt.type === 'Starred') items.push(...starredItems(evaluateExpr(elt.value,ctx)));
else items.push(evaluateExpr(elt,ctx));
}
return items;
}
function evalList(node,ctx) {
return evaluateElements(node.elts,ctx);
}
function evalTuple(node,ctx) {
return new PyTuple(evaluateElements(node.elts,ctx));
}
function evalDict(node,ctx) {
const dict = new PyDict();
for (let i = 0; i < node.keys.length; i += 1) {
const key = evaluateExpr(node.keys[i],ctx);
dictSet(dict,key,evaluateExpr(node.values[i],ctx));
}
return dict;
}
function evalBoolOp(node,ctx) {
const left = evaluateExpr(node.left,ctx);
const stopHere = node.op === 'and' ? !pyTruthy(left) :pyTruthy(left);
return stopHere ? left :evaluateExpr(node.right,ctx);
}
function evalUnaryNot(node,ctx) {
return !pyTruthy(evaluateExpr(node.value,ctx));
}
function evalUnaryMinus(node,ctx) {
return negateValue(evaluateExpr(node.value,ctx));
}
function evalUnaryPlus(node,ctx) {
return posateValue(evaluateExpr(node.value,ctx));
}
function newSequenceSize(op,left,right) {
if (op === '+') return joinCost(left,right);
return op === '*' ? repeatResultSize(left,right) ?? 0 :0;
}
function evalBinOp(node,ctx) {
const left = evaluateExpr(node.left,ctx);
const right = evaluateExpr(node.right,ctx);
if (!areNumbers(left,right)) ctx.meter.charge(newSequenceSize(node.op,left,right));
return applyBinOp(node.op,left,right);
}
function areNumbers(left,right) {
return typeof left === 'number' && typeof right === 'number';
}
const COMPARATORS = {
'==':(left,right) => (areNumbers(left,right) ? left === right :pyEquals(left,right)),
'!=':(left,right) => (areNumbers(left,right) ? left !== right :!pyEquals(left,right)),
'<':(left,right) => (areNumbers(left,right) ? left < right :pyOrder('<',left,right)),
'<=':(left,right) => (areNumbers(left,right) ? left <= right :pyOrder('<=',left,right)),
'>':(left,right) => (areNumbers(left,right) ? left > right :pyOrder('>',left,right)),
'>=':(left,right) => (areNumbers(left,right) ? left >= right :pyOrder('>=',left,right)),
in:(left,right) => pyContains(left,right),
'not in':(left,right) => !pyContains(left,right),
};
function compareLink(op,operands,ctx) {
const [left,right] = operands;
if (op === 'in' || op === 'not in') ctx.meter.charge(containsCost(right));
return COMPARATORS[op](left,right);
}
function evalCompareChain(node,ctx) {
let current = evaluateExpr(node.left,ctx);
for (let i = 0; i < node.ops.length; i += 1) {
const next = evaluateExpr(node.comparators[i],ctx);
if (!compareLink(node.ops[i],[current,next],ctx)) return false;
current = next;
}
return true;
}
function evaluateRareExpr(node,ctx) {
switch (node.type) {
case 'Str':return node.value;
case 'NameConstant':return evalNameConstant(node);
case 'List':return evalList(node,ctx);
case 'Tuple':return evalTuple(node,ctx);
case 'Dict':return evalDict(node,ctx);
case 'UnaryNot':return evalUnaryNot(node,ctx);
case 'UnaryPlus':return evalUnaryPlus(node,ctx);
case 'Slice':return evalPySlice(node,ctx);
default:throw new PyError(INTERNAL_ERROR_CLASS,`unsupported expression: ${node.type}`);
}
}
function evaluateExpr(node,ctx) {
switch (node.type) {
case 'Name':return evalName(node,ctx);
case 'Num':return node.value;
case 'Compare':return evalCompareChain(node,ctx);
case 'BinOp':return evalBinOp(node,ctx);
case 'Subscript':return evaluateSubscript(node,ctx);
case 'Call':return evaluateCall(node,ctx);
case 'BoolOp':return evalBoolOp(node,ctx);
case 'UnaryMinus':return evalUnaryMinus(node,ctx);
default:return evaluateRareExpr(node,ctx);
}
}
Object.assign($out, { applyBinOp });
},
'src/py/run-call.js': ($out, $need, $part, $here) => {
Object.assign($out, { evaluateCall });
const { BUILTINS } = $need('src/py/run-builtins.js');
const { findMethod } = $need('src/py/run-methods.js');
const { builtinCost, methodCost } = $need('src/py/op-cost.js');
const { evaluateExpr } = $need('src/py/run-expr.js');
const { starredItems } = $need('src/py/run-iterable.js');
const { PyError } = $need('src/py/errors.js');
const { notCallableMessage } = $need('src/py/error-messages.js');
const NO_KEYWORDS = Object.freeze([]);
function evalArgs(node,ctx) {
const positional = [];
for (const arg of node.args) {
if (arg.type === 'Starred') positional.push(...starredItems(evaluateExpr(arg.value,ctx)));
else positional.push(evaluateExpr(arg,ctx));
}
const keyword = node.keywords.length ? node.keywords.map((kw) => ({ name:kw.name,value:evaluateExpr(kw.value,ctx) })) :NO_KEYWORDS;
return { positional,keyword };
}
function evaluateBuiltinCall(node,ctx) {
const { positional,keyword } = evalArgs(node,ctx);
ctx.meter.charge(builtinCost(node.func.id,positional));
return BUILTINS[node.func.id](positional,keyword);
}
function evaluateMethodCall(node,ctx) {
const receiver = evaluateExpr(node.func.object,ctx);
const { positional } = evalArgs(node,ctx);
const method = findMethod(receiver,node.func.name);
ctx.meter.charge(methodCost(receiver,node.func.name,positional));
return method(receiver,positional);
}
function evaluateOtherCall(node,ctx) {
const func = evaluateExpr(node.func,ctx);
evalArgs(node,ctx);
throw new PyError('TypeError',notCallableMessage(func));
}
function isBuiltinCall(node,ctx) {
if (node.func.type !== 'Name' || !BUILTINS[node.func.id]) return false;
return !ctx.scope.has(node.func.id) && !ctx.localNames.has(node.func.id);
}
function evaluateCall(node,ctx) {
if (isBuiltinCall(node,ctx)) return evaluateBuiltinCall(node,ctx);
if (node.func.type === 'Attribute') return evaluateMethodCall(node,ctx);
return evaluateOtherCall(node,ctx);
}
},
'src/py/run-methods.js': ($out, $need, $part, $here) => {
Object.assign($out, { findMethod });
const { NONE, pyType } = $need('src/py/value-types.js');
const { dictLookup, dictDelete, setAdd, setRemove } = $need('src/py/containers.js');
const { pyEquals } = $need('src/py/compare.js');
const { pyRepr } = $need('src/py/repr.js');
const { PyError } = $need('src/py/errors.js');
const { extendList } = $need('src/py/run-iterable.js');
const { noAttributeMessage, methodArgCountMessage } = $need('src/py/error-messages.js');
const LIST_INDEX_NOT_FOUND_MESSAGE = 'list.index(x): x not in list';
const POP_FROM_EMPTY_MESSAGE = 'pop from empty list';
const POP_INDEX_OUT_OF_RANGE_MESSAGE = 'pop index out of range';
const EXACTLY_ONE_ARG = 1;
function requireOneArg(qualifiedName,args) {
if (args.length !== EXACTLY_ONE_ARG) throw new PyError('TypeError',methodArgCountMessage(qualifiedName,args.length));
}
function listAppend(receiver,args) {
requireOneArg('list.append',args);
receiver.push(args[0]);
return NONE;
}
function listExtend(receiver,args) {
requireOneArg('list.extend',args);
extendList(receiver,args[0]);
return NONE;
}
function popIndex(receiver,args) {
const raw = args.length > 0 ? Number(args[0]) :-1;
return raw < 0 ? raw + receiver.length :raw;
}
function listPop(receiver,args) {
if (receiver.length === 0) throw new PyError('IndexError',POP_FROM_EMPTY_MESSAGE);
const index = popIndex(receiver,args);
if (index < 0 || index >= receiver.length) throw new PyError('IndexError',POP_INDEX_OUT_OF_RANGE_MESSAGE);
return receiver.splice(index,1)[0];
}
function sameListItem(item,target) {
return typeof item === 'number' && typeof target === 'number' ? item === target :pyEquals(item,target);
}
function listCount(receiver,args) {
requireOneArg('list.count',args);
let count = 0;
for (let index = 0; index < receiver.length; index += 1) {
if (sameListItem(receiver[index],args[0])) count += 1;
}
return count;
}
function listIndex(receiver,args) {
for (let index = 0; index < receiver.length; index += 1) {
if (sameListItem(receiver[index],args[0])) return index;
}
throw new PyError('ValueError',LIST_INDEX_NOT_FOUND_MESSAGE);
}
function setAddMethod(receiver,args) {
setAdd(receiver,args[0]);
return NONE;
}
function setRemoveMethod(receiver,args) {
if (!setRemove(receiver,args[0])) throw new PyError('KeyError',pyRepr(args[0]));
return NONE;
}
function dictGet(receiver,args) {
const { found,value } = dictLookup(receiver,args[0]);
if (found) return value;
return args.length > 1 ? args[1] :NONE;
}
function dictPop(receiver,args) {
const { found,value } = dictLookup(receiver,args[0]);
if (found) { dictDelete(receiver,args[0]); return value; }
if (args.length > 1) return args[1];
throw new PyError('KeyError',pyRepr(args[0]));
}
function countSubstring(text,sub) {
if (sub.length === 0) return text.length + 1;
let count = 0;
let index = 0;
for (let found = text.indexOf(sub,index); found !== -1; found = text.indexOf(sub,index)) {
count += 1;
index = found + sub.length;
}
return count;
}
function strCount(receiver,args) {
return countSubstring(receiver,args[0]);
}
const ALNUM_RE = /^[\p{L}\p{N}]+$/u;
function strIsalnum(receiver) {
return ALNUM_RE.test(receiver);
}
function strLower(receiver) {
return receiver.toLowerCase();
}
const METHODS = {
list:{ append:listAppend,extend:listExtend,pop:listPop,count:listCount,index:listIndex },
set:{ add:setAddMethod,remove:setRemoveMethod },
dict:{ get:dictGet,pop:dictPop },
str:{ count:strCount,isalnum:strIsalnum,lower:strLower },
};
function findMethod(receiver,name) {
const group = METHODS[pyType(receiver)];
const method = group && group[name];
if (!method) throw new PyError('AttributeError',noAttributeMessage(receiver,name));
return method;
}
},
'src/py/run-slice.js': ($out, $need, $part, $here) => {
Object.assign($out, { sliceSequence, sliceWindow, sliceIndexList });
const { NONE, PyTuple, pyType } = $need('src/py/value-types.js');
const { pySize } = $need('src/py/size.js');
const { PyError } = $need('src/py/errors.js');
const { SLICE_INDEX_TYPE_MESSAGE, SLICE_STEP_ZERO_MESSAGE } = $need('src/py/error-messages.js');
function sliceBound(value) {
if (value === NONE) return null;
const kind = pyType(value);
if (kind === 'int' || kind === 'bool') return Number(value);
throw new PyError('TypeError',SLICE_INDEX_TYPE_MESSAGE);
}
function sliceStep(value) {
const step = sliceBound(value);
if (step === 0) throw new PyError('ValueError',SLICE_STEP_ZERO_MESSAGE);
return step === null ? 1 :step;
}
function clamp(value,low,high) {
return Math.max(low,Math.min(value,high));
}
function boundsFor(geometry) {
return geometry.step < 0
? { low:-1,high:geometry.length - 1 }
:{ low:0,high:geometry.length };
}
function boundedIndex(value,geometry,bounds) {
const adjusted = value < 0 ? value + geometry.length :value;
return clamp(adjusted,bounds.low,bounds.high);
}
function normalizeBound(value,geometry,fallback) {
const bound = sliceBound(value);
return bound === null ? fallback :boundedIndex(bound,geometry,boundsFor(geometry));
}
function sliceWindow(pySlice,length) {
const step = sliceStep(pySlice.step);
const geometry = { length,step };
const start = normalizeBound(pySlice.start,geometry,step < 0 ? length - 1 :0);
const stop = normalizeBound(pySlice.stop,geometry,step < 0 ? -1 :length);
return { start,stop,step };
}
function ascendingIndices(window) {
const indices = [];
for (let index = window.start; index < window.stop; index += window.step) indices.push(index);
return indices;
}
function descendingIndices(window) {
const indices = [];
for (let index = window.start; index > window.stop; index += window.step) indices.push(index);
return indices;
}
function sliceIndexList(window) {
return window.step > 0 ? ascendingIndices(window) :descendingIndices(window);
}
const REBUILD_BY_TYPE = {
list:(object,indices) => indices.map((index) => object[index]),
tuple:(object,indices) => new PyTuple(indices.map((index) => object.items[index])),
str:(object,indices) => indices.map((index) => object[index]).join(''),
};
function sliceSequence(object,pySlice) {
const window = sliceWindow(pySlice,pySize(object));
const plainCopy = Array.isArray(object) || typeof object === 'string';
if (window.step === 1 && plainCopy) return object.slice(window.start,window.stop);
return REBUILD_BY_TYPE[pyType(object)](object,sliceIndexList(window));
}
},
'src/py/parse.js': ($out, $need, $part, $here) => {
Object.assign($out, { parseModule });
const { tokenize, TOKEN_TYPES, current, advance, atKeyword, atType, atOp, expectType, expectOp, expectKeyword, parseFail, nodeAt } = $need('src/py/lex.js');
const { parseTest, parseTestListStarExpr, parseExprListTarget } = $need('src/py/expr.js');
function isSimpleTarget(node) {
return node.type === 'Name' || node.type === 'Subscript';
}
function targetFail(node,message) {
parseFail(node,message);
}
function validateSimpleElement(element) {
if (element.type === 'Starred') { validateSimpleElement(element.value); return; }
if (!isSimpleTarget(element)) targetFail(element,`cannot assign to ${element.type}`);
}
function validateTarget(node) {
if (node.type === 'Tuple') {
const starCount = node.elts.filter((element) => element.type === 'Starred').length;
if (starCount > 1) targetFail(node,'multiple starred expressions in assignment');
node.elts.forEach(validateSimpleElement);
return node;
}
if (!isSimpleTarget(node)) targetFail(node,`cannot assign to ${node.type}`);
return node;
}
function validateAnnTarget(node) {
if (node.type === 'Tuple') targetFail(node,'only single target (not tuple) can be annotated');
if (!isSimpleTarget(node)) targetFail(node,'illegal target for annotation');
}
function validateAugTarget(node) {
if (!isSimpleTarget(node)) targetFail(node,'illegal target for augmented assignment');
}
function parseStatementsUntil(parser,endType) {
const statements = [];
while (current(parser).type !== endType) statements.push(parseStatement(parser));
return statements;
}
function parseStatement(parser) {
const tok = current(parser);
const compound = tok.type === TOKEN_TYPES.NAME ? COMPOUND_STATEMENTS[tok.value] :undefined;
return compound ? compound(parser) :parseSimpleLine(parser);
}
function parseSuite(parser) {
if (!atType(parser,TOKEN_TYPES.NEWLINE)) return [parseSimpleLine(parser)];
advance(parser);
expectType(parser,TOKEN_TYPES.INDENT);
const body = parseStatementsUntil(parser,TOKEN_TYPES.DEDENT);
expectType(parser,TOKEN_TYPES.DEDENT);
return body;
}
function parseOptionalElse(parser) {
if (!atKeyword(parser,'else')) return [];
advance(parser);
expectOp(parser,':');
return parseSuite(parser);
}
function parseParamList(parser) {
expectOp(parser,'(');
const params = [];
while (!atOp(parser,')')) {
params.push(expectType(parser,TOKEN_TYPES.NAME).value);
if (atOp(parser,',')) advance(parser);
}
advance(parser);
return params;
}
function parseFunctionDef(parser) {
const start = current(parser);
advance(parser);
const name = expectType(parser,TOKEN_TYPES.NAME).value;
const params = parseParamList(parser);
expectOp(parser,':');
const body = parseSuite(parser);
return nodeAt(start,{ type:'FunctionDef',name,params,body });
}
function parseForStmt(parser) {
const start = current(parser);
advance(parser);
const target = validateTarget(parseExprListTarget(parser));
expectKeyword(parser,'in');
const iterable = parseTestListStarExpr(parser);
expectOp(parser,':');
const body = parseSuite(parser);
return nodeAt(start,{ type:'For',target,iterable,body,orelse:parseOptionalElse(parser) });
}
function parseTested(parser,type,parseRest) {
const start = current(parser);
advance(parser);
const test = parseTest(parser);
expectOp(parser,':');
const body = parseSuite(parser);
return nodeAt(start,{ type,test,body,orelse:parseRest(parser) });
}
function parseWhileStmt(parser) {
return parseTested(parser,'While',parseOptionalElse);
}
function parseElifOrElse(parser) {
return atKeyword(parser,'elif') ? [parseIfStmt(parser)] :parseOptionalElse(parser);
}
function parseIfStmt(parser) {
return parseTested(parser,'If',parseElifOrElse);
}
const COMPOUND_STATEMENTS = { def:parseFunctionDef,for:parseForStmt,while:parseWhileStmt,if:parseIfStmt };
const AUG_ASSIGN_OPS = new Set(['+=','-=','*=','//=','%=']);
function parseSimpleLine(parser) {
const statement = parseSimpleStatement(parser);
expectType(parser,TOKEN_TYPES.NEWLINE);
return statement;
}
function parseSimpleStatement(parser) {
if (atKeyword(parser,'return')) return parseReturnStmt(parser);
return parseExprLedStatement(parser);
}
function parseReturnStmt(parser) {
const start = current(parser);
advance(parser);
const value = atType(parser,TOKEN_TYPES.NEWLINE) ? null :parseTestListStarExpr(parser);
return nodeAt(start,{ type:'Return',value });
}
function parseExprLedStatement(parser) {
const start = current(parser);
const first = parseTestListStarExpr(parser);
if (atOp(parser,':')) return parseAnnAssign(parser,start,first);
if (atOp(parser,'=')) return parseAssign(parser,start,first);
const tok = current(parser);
if (tok.type === TOKEN_TYPES.OP && AUG_ASSIGN_OPS.has(tok.value)) return parseAugAssign(parser,start,first);
return nodeAt(start,{ type:'ExprStmt',value:first });
}
function parseAssign(parser,start,first) {
const targets = [];
let group = first;
while (atOp(parser,'=')) {
advance(parser);
targets.push(validateTarget(group));
group = parseTestListStarExpr(parser);
}
return nodeAt(start,{ type:'Assign',targets,value:group });
}
function parseAnnValue(parser) {
advance(parser);
return parseTestListStarExpr(parser);
}
function parseAnnAssign(parser,start,target) {
validateAnnTarget(target);
advance(parser);
const annotation = parseTest(parser);
const value = atOp(parser,'=') ? parseAnnValue(parser) :null;
return nodeAt(start,{ type:'AnnAssign',target,annotation,value });
}
function parseAugAssign(parser,start,target) {
validateAugTarget(target);
const op = current(parser).value;
advance(parser);
const value = parseTestListStarExpr(parser);
return nodeAt(start,{ type:'AugAssign',target,op,value });
}
function runParser(tokens) {
try {
const body = parseStatementsUntil({ tokens,pos:0 },TOKEN_TYPES.ENDMARKER);
return { ok:true,body };
} catch (caught) {
return { ok:false,line:caught.line,col:caught.col,message:caught.message };
}
}
function parseModule(source) {
const lexed = tokenize(source);
if (lexed.error) return { ok:false,line:lexed.error.line,col:lexed.error.col,message:lexed.error.message };
return runParser(lexed.tokens);
}
},
'src/py/expr.js': ($out, $need, $part, $here) => {
Object.assign($out, { parseTest, parseTestListStarExpr, parseExprListTarget });
const { TOKEN_TYPES, KEYWORDS, peek, current, advance, tokenIsKeyword, tokenIsOp, atKeyword, atOp, expectType, expectOp, parseFail, nodeAt, describeToken } = $need('src/py/lex.js');
function parseTest(parser) {
return parseOrTest(parser);
}
function parseStarrableTest(parser) {
if (!atOp(parser,'*')) return parseTest(parser);
const start = current(parser);
advance(parser);
return nodeAt(start,{ type:'Starred',value:parseTest(parser) });
}
function rejectBareStarred(node) {
if (node.type === 'Starred') parseFail(node,"can't use starred expression here");
return node;
}
function parseOrTest(parser) {
let node = parseAndTest(parser);
while (atKeyword(parser,'or')) {
advance(parser);
node = nodeAt(node,{ type:'BoolOp',op:'or',left:node,right:parseAndTest(parser) });
}
return node;
}
function parseAndTest(parser) {
let node = parseNotTest(parser);
while (atKeyword(parser,'and')) {
advance(parser);
node = nodeAt(node,{ type:'BoolOp',op:'and',left:node,right:parseNotTest(parser) });
}
return node;
}
function parseNotTest(parser) {
if (!atKeyword(parser,'not')) return parseComparison(parser);
const start = current(parser);
advance(parser);
return nodeAt(start,{ type:'UnaryNot',value:parseNotTest(parser) });
}
function parseIsTail(parser) {
advance(parser);
if (!atKeyword(parser,'not')) return 'is';
advance(parser);
return 'is not';
}
const COMPARE_OPS = new Set(['<','>','==','!=','<=','>=']);
function tryParseCompareOp(parser) {
const tok = current(parser);
if (tok.type === TOKEN_TYPES.OP && COMPARE_OPS.has(tok.value)) { advance(parser); return tok.value; }
if (atKeyword(parser,'in')) { advance(parser); return 'in'; }
if (atKeyword(parser,'not') && tokenIsKeyword(peek(parser,1),'in')) { advance(parser); advance(parser); return 'not in'; }
if (atKeyword(parser,'is')) return parseIsTail(parser);
return null;
}
function collectComparisons(parser,ops,comparators) {
let op = tryParseCompareOp(parser);
while (op !== null) {
ops.push(op);
comparators.push(parseArithExpr(parser));
op = tryParseCompareOp(parser);
}
}
function parseComparison(parser) {
const node = parseArithExpr(parser);
const ops = [];
const comparators = [];
collectComparisons(parser,ops,comparators);
return ops.length === 0 ? node :nodeAt(node,{ type:'Compare',left:node,ops,comparators });
}
const ADD_OPS = new Set(['+','-']);
function isOpIn(parser,opSet) {
const tok = current(parser);
return tok.type === TOKEN_TYPES.OP && opSet.has(tok.value);
}
function parseArithExpr(parser) {
let node = parseTerm(parser);
while (isOpIn(parser,ADD_OPS)) {
const op = current(parser).value;
advance(parser);
node = nodeAt(node,{ type:'BinOp',op,left:node,right:parseTerm(parser) });
}
return node;
}
const TERM_OPS = new Set(['*','//','%']);
function parseTerm(parser) {
let node = parseFactor(parser);
while (isOpIn(parser,TERM_OPS)) {
const op = current(parser).value;
advance(parser);
node = nodeAt(node,{ type:'BinOp',op,left:node,right:parseFactor(parser) });
}
return node;
}
function parseFactor(parser) {
if (atOp(parser,'-')) {
const start = current(parser);
advance(parser);
return nodeAt(start,{ type:'UnaryMinus',value:parseFactor(parser) });
}
if (atOp(parser,'+')) {
const start = current(parser);
advance(parser);
return nodeAt(start,{ type:'UnaryPlus',value:parseFactor(parser) });
}
return parsePower(parser);
}
function parsePower(parser) {
let node = parseAtom(parser);
while (startsTrailer(parser)) node = parseTrailer(parser,node);
return node;
}
function startsTrailer(parser) {
return atOp(parser,'.') || atOp(parser,'(') || atOp(parser,'[');
}
function parseTrailer(parser,node) {
if (atOp(parser,'.')) return parseAttributeTrailer(parser,node);
if (atOp(parser,'(')) return parseCallTrailer(parser,node);
return parseSubscriptTrailer(parser,node);
}
function parseAttributeTrailer(parser,node) {
advance(parser);
const name = expectType(parser,TOKEN_TYPES.NAME).value;
return nodeAt(node,{ type:'Attribute',object:node,name });
}
function tryParseKeywordArg(parser) {
const tok = current(parser);
if (tok.type !== TOKEN_TYPES.NAME || KEYWORDS.has(tok.value)) return null;
if (!tokenIsOp(peek(parser,1),'=')) return null;
advance(parser);
advance(parser);
return nodeAt(tok,{ type:'Keyword',name:tok.value,value:parseTest(parser) });
}
function parseOneArgument(parser,positional,keyword) {
const asKeyword = tryParseKeywordArg(parser);
if (asKeyword) { keyword.push(asKeyword); return; }
const argument = parseStarrableTest(parser);
if (keyword.length > 0 && argument.type !== 'Starred') {
parseFail(current(parser),'positional argument follows keyword argument');
}
positional.push(argument);
}
function parseArgList(parser) {
const positional = [];
const keyword = [];
while (!atOp(parser,')')) {
parseOneArgument(parser,positional,keyword);
if (!atOp(parser,',')) break;
advance(parser);
}
return { positional,keyword };
}
function parseCallTrailer(parser,node) {
advance(parser);
const args = parseArgList(parser);
expectOp(parser,')');
return nodeAt(node,{ type:'Call',func:node,args:args.positional,keywords:args.keyword });
}
function sliceBoundEnds(parser) {
return atOp(parser,':') || atOp(parser,']') || atOp(parser,',');
}
function parseOptionalStep(parser) {
if (!atOp(parser,':')) return null;
advance(parser);
return sliceBoundEnds(parser) ? null :parseTest(parser);
}
function parseSliceFrom(parser,start,lower) {
advance(parser);
const upper = sliceBoundEnds(parser) ? null :parseTest(parser);
const step = parseOptionalStep(parser);
return nodeAt(start,{ type:'Slice',lower,upper,step });
}
function parseSubscriptItem(parser) {
const start = current(parser);
if (atOp(parser,':')) return parseSliceFrom(parser,start,null);
const first = parseTest(parser);
return atOp(parser,':') ? parseSliceFrom(parser,start,first) :first;
}
function parseSubscriptTrailer(parser,node) {
advance(parser);
const { parts,trailingComma } = parseCommaList(parser,']',parseSubscriptItem);
expectOp(parser,']');
const asTuple = parts.length > 1 || trailingComma;
const slice = asTuple ? nodeAt(node,{ type:'Tuple',elts:parts }) :parts[0];
return nodeAt(node,{ type:'Subscript',object:node,slice });
}
function parseNameConstant(parser) {
const tok = current(parser);
advance(parser);
return nodeAt(tok,{ type:'NameConstant',value:tok.value });
}
function parseNameAtom(parser) {
const tok = current(parser);
advance(parser);
return nodeAt(tok,{ type:'Name',id:tok.value });
}
function parseNumberAtom(parser) {
const tok = current(parser);
advance(parser);
return nodeAt(tok,{ type:'Num',value:Number(tok.value) });
}
function parseStringAtom(parser) {
const tok = current(parser);
advance(parser);
return nodeAt(tok,{ type:'Str',value:tok.value });
}
function parseParenForm(parser) {
const start = current(parser);
advance(parser);
if (atOp(parser,')')) { advance(parser); return nodeAt(start,{ type:'Tuple',elts:[] }); }
const { parts,trailingComma } = parseCommaList(parser,')',parseStarrableTest);
expectOp(parser,')');
if (parts.length === 1 && !trailingComma) return rejectBareStarred(parts[0]);
return nodeAt(start,{ type:'Tuple',elts:parts });
}
function parseListDisplay(parser) {
const start = current(parser);
advance(parser);
if (atOp(parser,']')) { advance(parser); return nodeAt(start,{ type:'List',elts:[] }); }
const { parts } = parseCommaList(parser,']',parseStarrableTest);
expectOp(parser,']');
return nodeAt(start,{ type:'List',elts:parts });
}
function parseDictEntry(parser,keys,values) {
keys.push(parseTest(parser));
expectOp(parser,':');
values.push(parseTest(parser));
}
function parseDictEntries(parser) {
const keys = [];
const values = [];
parseDictEntry(parser,keys,values);
while (atOp(parser,',')) {
advance(parser);
if (atOp(parser,'}')) break;
parseDictEntry(parser,keys,values);
}
return { keys,values };
}
function parseDictDisplay(parser) {
const start = current(parser);
advance(parser);
if (atOp(parser,'}')) { advance(parser); return nodeAt(start,{ type:'Dict',keys:[],values:[] }); }
const { keys,values } = parseDictEntries(parser);
expectOp(parser,'}');
return nodeAt(start,{ type:'Dict',keys,values });
}
const ATOM_KEYWORDS = new Set(['True','False','None']);
function parseAtom(parser) {
const tok = current(parser);
if (tok.type === TOKEN_TYPES.NAME && ATOM_KEYWORDS.has(tok.value)) return parseNameConstant(parser);
if (tok.type === TOKEN_TYPES.NAME && !KEYWORDS.has(tok.value)) return parseNameAtom(parser);
if (tok.type === TOKEN_TYPES.NUMBER) return parseNumberAtom(parser);
if (tok.type === TOKEN_TYPES.STRING) return parseStringAtom(parser);
if (atOp(parser,'(')) return parseParenForm(parser);
if (atOp(parser,'[')) return parseListDisplay(parser);
if (atOp(parser,'{')) return parseDictDisplay(parser);
return parseFail(tok,tok.value ? `unexpected token '${tok.value}'` : `unexpected ${describeToken(tok)}`);
}
function parseCommaList(parser,closer,parseItem) {
const parts = [parseItem(parser)];
let trailingComma = false;
while (atOp(parser,',')) {
advance(parser);
trailingComma = true;
if (atOp(parser,closer)) break;
parts.push(parseItem(parser));
trailingComma = false;
}
return { parts,trailingComma };
}
const TEST_START_KEYWORDS = new Set(['not','True','False','None']);
const TEST_START_OPS = new Set(['(','[','{','-','+']);
function canStartTest(token) {
if (token.type === TOKEN_TYPES.NAME) return TEST_START_KEYWORDS.has(token.value) || !KEYWORDS.has(token.value);
if (token.type === TOKEN_TYPES.NUMBER || token.type === TOKEN_TYPES.STRING) return true;
return token.type === TOKEN_TYPES.OP && TEST_START_OPS.has(token.value);
}
function wrapTestList(start,parts,trailingComma) {
if (parts.length === 1 && !trailingComma) return rejectBareStarred(parts[0]);
return nodeAt(start,{ type:'Tuple',elts:parts });
}
function canStartStarrableTest(token) {
return (token.type === TOKEN_TYPES.OP && token.value === '*') || canStartTest(token);
}
function parseTestListStarExpr(parser) {
const start = current(parser);
const parts = [parseStarrableTest(parser)];
let trailingComma = false;
while (atOp(parser,',')) {
advance(parser);
trailingComma = true;
if (!canStartStarrableTest(current(parser))) break;
parts.push(parseStarrableTest(parser));
trailingComma = false;
}
return wrapTestList(start,parts,trailingComma);
}
function parseExprListTarget(parser) {
const start = current(parser);
const parts = [parseArithExpr(parser)];
let trailingComma = false;
while (atOp(parser,',')) {
advance(parser);
trailingComma = true;
if (!canStartTest(current(parser))) break;
parts.push(parseArithExpr(parser));
trailingComma = false;
}
return wrapTestList(start,parts,trailingComma);
}
},
'src/py/lex.js': ($out, $need, $part, $here) => {
Object.assign($out, { tokenize, peek, current, advance, tokenIsKeyword, tokenIsOp, atKeyword, atType, atOp, expectType, expectOp, expectKeyword, parseFail, nodeAt, describeToken });
const TOKEN_TYPES = {
NAME:'NAME',
NUMBER:'NUMBER',
STRING:'STRING',
OP:'OP',
NEWLINE:'NEWLINE',
INDENT:'INDENT',
DEDENT:'DEDENT',
ENDMARKER:'ENDMARKER',
};
const KEYWORDS = new Set([
'def','for','in','while','if','elif','else','return',
'and','or','not','is','True','False','None',
]);
const OPERATORS = [
'//=','%=','*=','==','!=','<=','>=','+=','-=','//','%',
'(',')','[',']','{','}',',',':','.','=','<','>','+','-','*',
];
const OPEN_BRACKETS = new Set(['(','[','{']);
const CLOSE_BRACKETS = new Set([')',']','}']);
function isDigitChar(ch) {
return ch >= '0' && ch <= '9';
}
function isNameStartChar(ch) {
return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}
function isNameChar(ch) {
return isNameStartChar(ch) || isDigitChar(ch);
}
function createLexer(source) {
return {
source,
pos:0,
line:1,
lineStart:0,
parenDepth:0,
indentStack:[0],
tokens:[],
error:null,
};
}
function currentChar(lexer) {
return lexer.source[lexer.pos];
}
function currentColumn(lexer) {
return lexer.pos - lexer.lineStart;
}
function topIndent(lexer) {
return lexer.indentStack[lexer.indentStack.length - 1];
}
function fail(lexer,message) {
if (!lexer.error) lexer.error = { line:lexer.line,col:currentColumn(lexer),message };
}
function advanceOverNewline(lexer) {
lexer.pos += 1;
lexer.line += 1;
lexer.lineStart = lexer.pos;
}
function pushToken(lexer,token) {
lexer.tokens.push({ line:lexer.line,col:token.col,type:token.type,value:token.value });
}
function measureLeadingSpaces(lexer) {
let count = 0;
while (currentChar(lexer) === ' ') {
lexer.pos += 1;
count += 1;
}
return count;
}
function handleLineStart(lexer) {
for (;;) {
const spaces = measureLeadingSpaces(lexer);
const ch = currentChar(lexer);
if (ch === undefined) return;
if (ch !== '\n') { applyIndent(lexer,spaces); return; }
advanceOverNewline(lexer);
}
}
function applyIndent(lexer,spaces) {
const top = topIndent(lexer);
if (spaces > top) { lexer.indentStack.push(spaces); pushToken(lexer,indentToken(lexer,TOKEN_TYPES.INDENT)); return; }
if (spaces < top) popDedents(lexer,spaces);
}
function popDedents(lexer,spaces) {
while (spaces < topIndent(lexer)) {
lexer.indentStack.pop();
pushToken(lexer,indentToken(lexer,TOKEN_TYPES.DEDENT));
}
if (spaces !== topIndent(lexer)) fail(lexer,'unindent does not match any outer indentation level');
}
function indentToken(lexer,type) {
return { type,value:'',col:currentColumn(lexer) };
}
function scanName(lexer) {
const col = currentColumn(lexer);
const start = lexer.pos;
while (isNameChar(currentChar(lexer))) lexer.pos += 1;
pushToken(lexer,{ type:TOKEN_TYPES.NAME,value:lexer.source.slice(start,lexer.pos),col });
}
function scanNumber(lexer) {
const col = currentColumn(lexer);
const start = lexer.pos;
while (isDigitChar(currentChar(lexer))) lexer.pos += 1;
const value = lexer.source.slice(start,lexer.pos);
if (value.length > 1 && value[0] === '0') { fail(lexer,'leading zeros in decimal integer literals are not permitted'); return; }
pushToken(lexer,{ type:TOKEN_TYPES.NUMBER,value,col });
}
function consumeStringChar(lexer) {
if (currentChar(lexer) !== '\\') { const ch = currentChar(lexer); lexer.pos += 1; return ch; }
lexer.pos += 1;
const escaped = currentChar(lexer);
lexer.pos += 1;
return escaped;
}
function scanString(lexer,quote) {
const col = currentColumn(lexer);
lexer.pos += 1;
let value = '';
while (currentChar(lexer) !== quote) {
if (currentChar(lexer) === undefined || currentChar(lexer) === '\n') { fail(lexer,'unterminated string literal'); return; }
value += consumeStringChar(lexer);
}
lexer.pos += 1;
pushToken(lexer,{ type:TOKEN_TYPES.STRING,value,col });
}
function matchOperator(lexer) {
for (const op of OPERATORS) {
if (lexer.source.startsWith(op,lexer.pos)) return op;
}
return null;
}
function scanOperator(lexer) {
const col = currentColumn(lexer);
const op = matchOperator(lexer);
if (op === null) { fail(lexer,`unexpected character '${currentChar(lexer)}'`); return; }
if (CLOSE_BRACKETS.has(op) && lexer.parenDepth === 0) { fail(lexer,`unmatched '${op}'`); return; }
pushToken(lexer,{ type:TOKEN_TYPES.OP,value:op,col });
lexer.pos += op.length;
if (OPEN_BRACKETS.has(op)) lexer.parenDepth += 1;
if (CLOSE_BRACKETS.has(op)) lexer.parenDepth -= 1;
}
function scanToken(lexer) {
const ch = currentChar(lexer);
if (ch === ' ') { lexer.pos += 1; return; }
if (isDigitChar(ch)) { scanNumber(lexer); return; }
if (isNameStartChar(ch)) { scanName(lexer); return; }
if (ch === "'" || ch === '"') { scanString(lexer,ch); return; }
scanOperator(lexer);
}
function endPhysicalLine(lexer) {
if (lexer.parenDepth === 0) pushToken(lexer,{ type:TOKEN_TYPES.NEWLINE,value:'',col:currentColumn(lexer) });
if (currentChar(lexer) === '\n') advanceOverNewline(lexer);
}
function scanLine(lexer) {
while (currentChar(lexer) !== undefined && currentChar(lexer) !== '\n') {
scanToken(lexer);
if (lexer.error) return;
}
endPhysicalLine(lexer);
}
function finishTokens(lexer) {
if (lexer.error) return;
if (lexer.parenDepth > 0) { fail(lexer,'bracket was never closed'); return; }
while (topIndent(lexer) > 0) {
lexer.indentStack.pop();
pushToken(lexer,indentToken(lexer,TOKEN_TYPES.DEDENT));
}
pushToken(lexer,indentToken(lexer,TOKEN_TYPES.ENDMARKER));
}
function tokenize(source) {
const lexer = createLexer(source);
while (currentChar(lexer) !== undefined && !lexer.error) {
if (lexer.parenDepth === 0) handleLineStart(lexer);
if (lexer.error || currentChar(lexer) === undefined) break;
scanLine(lexer);
}
finishTokens(lexer);
return { tokens:lexer.tokens,error:lexer.error };
}
function peek(parser,ahead) {
return parser.tokens[parser.pos + ahead];
}
function current(parser) {
return peek(parser,0);
}
function advance(parser) {
parser.pos += 1;
}
function tokenIsKeyword(token,word) {
return token !== undefined && token.type === TOKEN_TYPES.NAME && token.value === word;
}
function tokenIsOp(token,value) {
return token !== undefined && token.type === TOKEN_TYPES.OP && token.value === value;
}
function atKeyword(parser,word) {
return tokenIsKeyword(current(parser),word);
}
function atType(parser,type) {
return current(parser).type === type;
}
function atOp(parser,value) {
return tokenIsOp(current(parser),value);
}
function describeToken(tok) {
if (tok.value) return `'${tok.value}'`;
if (tok.type === TOKEN_TYPES.NEWLINE) return 'end of line';
if (tok.type === TOKEN_TYPES.ENDMARKER) return 'end of input';
return 'an indentation change';
}
function expectType(parser,type) {
const tok = current(parser);
if (tok.type !== type) parseFail(tok,`expected ${type}, found ${describeToken(tok)}`);
advance(parser);
return tok;
}
function expectOp(parser,value) {
if (!atOp(parser,value)) parseFail(current(parser),`expected '${value}'`);
advance(parser);
}
function expectKeyword(parser,word) {
if (!atKeyword(parser,word)) parseFail(current(parser),`expected '${word}'`);
advance(parser);
}
function parseFail(place,message) {
throw { line:place.line,col:place.col,message };
}
function nodeAt(place,fields) {
return { line:place.line,col:place.col,...fields };
}
Object.assign($out, { TOKEN_TYPES, KEYWORDS });
},
},
parts: {},
root: new URL('../../', import.meta.url).href,
});
need('src/judge/worker.js');
