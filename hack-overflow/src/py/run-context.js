import { PyError } from './errors.js';
import { nameErrorMessage, unboundLocalMessage } from './error-messages.js';

class RunContext {
constructor(meter,localNames = new Set()) {
this.meter = meter;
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

export { RunContext, getVar, setVar };
