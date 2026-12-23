import content from '../content.gen.js';
import { createCatalog } from '../logic/context.js';
import { act } from '../logic/run.js';

const catalog = createCatalog(content);

function respond(id,payload) {
self.postMessage({ id,...payload });
}
function runAct(run,optionId) {
return { ok:true,run:act(catalog,run,optionId) };
}
self.onmessage = function (event) {
const { id,run,optionId } = event.data;
try {
respond(id,runAct(run,optionId));
} catch (error) {
respond(id,{ ok:false,error:error && error.message ? error.message :String(error) });
}
};
