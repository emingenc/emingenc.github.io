import { rimPoint, segmentDistance } from '../../core/geometry.js';
import { createFoe } from './foe/index.js';
import { createHero } from './hero/index.js';
import { createSpider } from './spider/index.js';
import { unitOf, wayTo } from './ways.js';

function struckPath({ x, y, paths }) {
  const gapOf = ({ from, head }) => segmentDistance([x, y], { from, to: head ?? from });
  return paths && [...paths].sort((one, other) => gapOf(one) - gapOf(other))[0];
}

export function blowWay({ hero }, event) {
  const path = struckPath(event);
  return path ? [-path.dir[0], -path.dir[1]] : wayTo([event.x, event.y], [hero.x, hero.y]);
}

function strikerOf(room, { x, y, by }) {
  const placeOf = by === 'foe' ? (foe) => [foe.x, foe.y] : (spider) => rimPoint(room.rim, spider.at);
  const gapOf = (one) => Math.hypot(...wayTo([x, y], placeOf(one)));
  return [...(by === 'foe' ? room.foes : room.spiders)].sort((one, other) => gapOf(one) - gapOf(other))[0];
}

const blowOf = (room, event) => ({
  way: unitOf(blowWay(room, event), [0, 0]), who: struckPath(event)?.who ?? 'hero', striker: strikerOf(room, event),
});

function createBodies(room) {
  return {
    hero: createHero(room, 'hero'),
    twin: room.twin ? createHero(room, 'twin') : null,
    foes: new Map(room.foes.map((foe) => [foe, createFoe(room, foe)])),
    spiders: new Map(room.spiders.map((spider) => [spider, createSpider(room, spider)])),
    blow: null,
  };
}

const allOf = ({ hero, twin, foes, spiders }) => [hero, twin, ...foes.values(), ...spiders.values()].filter(Boolean);

export function createActors() {
  const rooms = new WeakMap();
  const bodiesOf = (room) => {
    if (!rooms.has(room)) rooms.set(room, createBodies(room));
    return rooms.get(room);
  };
  return {
    bodiesOf,
    hear(room, event) {
      const bodies = bodiesOf(room);
      if (event.type === 'hit') bodies.blow = blowOf(room, event);
      for (const body of allOf(bodies)) body.hear(event);
    },
    step(room, seconds, sight) {
      for (const body of allOf(bodiesOf(room))) body.step(seconds, sight);
    },
  };
}
