export const numbers = (text) => text.split(' ').map(Number);
export const numberLists = (text) => text.split(', ').map((part) => numbers(part));
