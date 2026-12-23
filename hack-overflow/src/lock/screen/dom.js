export function make(doc, tag, look = {}) {
  const { className, text, attrs = {}, children = [] } = look;
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

export function makeButton(doc, act, look = {}) {
  return make(doc, 'button', { ...look, attrs: { type: 'button', 'data-act': act, ...look.attrs } });
}
