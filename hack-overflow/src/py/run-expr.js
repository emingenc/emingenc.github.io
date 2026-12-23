import { NONE, PyTuple, PyDict, PyBuiltinFunction, pyType, pyTruthy } from './value-types.js';
import { dictSet } from './containers.js';
import { pyEquals, pyOrder, pyContains } from './compare.js';
import { containsCost, joinCost } from './op-cost.js';
import { getVar } from './run-context.js';
import { evaluateCall } from './run-call.js';
import { BUILTINS } from './run-builtins.js';
import { evaluateSubscript, evalPySlice } from './run-subscript.js';
import { applyBinOp, negateValue, posateValue, INTERNAL_ERROR_CLASS, repeatResultSize } from './arith.js';
import { PyError } from './errors.js';
import { starredItems } from './run-iterable.js';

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

export { evaluateExpr, applyBinOp };
