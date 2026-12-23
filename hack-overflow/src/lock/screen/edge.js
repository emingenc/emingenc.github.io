import { mark } from './dom.js';
const REST = 12;
export function watchEdge({ ResizeObserver }, node, inner) {
const look = () => mark(node, 'data-more', node.scrollHeight - node.clientHeight - node.scrollTop > REST);
node.addEventListener('scroll', look, { passive: true });
const sizes = new ResizeObserver(look);
for (const part of [node, ...inner]) sizes.observe(part);
}
