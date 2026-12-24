const HOOKS = ['step', 'floor', 'aim', 'over', 'hear'];
export const inTurn = (...views) => Object.fromEntries(HOOKS.map((hook) => [hook, (...args) => {
for (const view of views) view[hook]?.(...args);
}]));
