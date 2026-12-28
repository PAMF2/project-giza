import { Haul as H } from './dynamics.js';
import assert from 'node:assert/strict';
function close(a, b, tolerance = 1e-7) {
  assert(Math.abs(a - b) < tolerance * Math.max(1, Math.abs(b)), a + ' vs ' + b);
}
const base = H.simulate({}, 4),
  six = H.simulate({}, 6);
assert.equal(base.starts, 314);
assert.equal(base.minimum, 4);
assert.deepEqual(six.arms.slice(0, 3), [3.6, 2.9, 2.2]);
assert.equal(Math.ceil(base.peak / H.defaults.effort), 59);
assert.equal(H.simulate({ force: 14 }).minimum, 6);
assert.equal(H.simulate({ force: 0 }).legs[2].need, base.legs[2].F);
assert.equal(H.simulate({ run: 376 }).starts, 16);
assert.equal(H.simulate({ run: 500 }).rise, base.rise);
assert.equal(base.legs.length, 4);
close(base.margin, 116.7219, 1e-5);
close(six.margin - base.margin, 880);
close(base.work, 2650 * 9.81 * (0.25 * 7840 + 25));
close(base.hours, 115.67, 0.00005);
close(six.hours, 77.31, 0.00007);
assert(six.personHours > base.personHours);
assert.equal(H.simulate({ run: 500 }).starts, 20);
assert.equal(H.simulate({ bar: 4, inset: 2 }).minimum, 'Stall');
assert.equal(H.simulate({ bar: 4, inset: 2 }).hours, null);
assert(base.hours > six.hours);
assert.equal(H.simulate({}, 2).hours, null);
assert.equal(H.simulate({ bar: 4 }, 8).hours, null);
assert.equal(H.simulate({ drag: 400 }, 4).hours, null);
assert(H.simulate({ drag: 400 }, 6).hours > six.hours);
assert(H.simulate({ power: 40 }, 4).hours > base.hours);
assert(H.simulate({ loss: 15 }, 4).move > base.move);
assert(H.simulate({ inertia: 3000 }, 4).legs[0].first.spin > base.legs[0].first.spin);
assert(H.simulate({ gap: 0.9 }, 4).margin < base.margin);
assert(H.simulate({ bar: 9 }, 4).margin > base.margin);
assert(H.simulate({ recovery: 5 }, 4).move < base.move);
assert(H.simulate({ accel: 0.1 }, 4).move > base.move);
const fixed = { pace: 0.4, loss: 0, rest: 0, power: 150 };
close(H.simulate(fixed, 4).hours, H.simulate(fixed, 6).hours);
const independent = H.simulate(fixed, 4);
close(independent.hours, (independent.d * 3.6) / 0.16 / 0.4 / 3600 + (314 * 0.4) / 0.45 / 7200);
let checked = 0;
for (const bar of [6, 8, 10, 12])
  for (const power of [30, 55, 100])
    for (const pace of [0.4, 0.9, 1.5])
      for (const effort of [150, 200, 250])
        for (const n of [2, 4, 6, 8, 10]) {
          const p = { ...H.defaults, bar, power, pace, effort },
            g = H.geometry(p);
          for (const l of g.legs) {
            const m = H.motion(p, g, n, l.load, 0.81);
            if (!m) continue;
            const available = (w) =>
              g.arms
                .slice(0, n / 2)
                .reduce((s, r) => s + 2 * r * Math.min(effort, (0.81 * power) / (w * r)), 0);
            let lo = 0,
              hi = pace / g.arms[0];
            for (let i = 0; i < 60; i++) {
              const mid = (lo + hi) / 2;
              if (available(mid) > l.load) lo = mid;
              else hi = mid;
            }
            close(m.w, hi * (m.limit === 'Power limit' ? 0.995 : 1));
            assert(available(m.w) + 1e-6 >= l.load);
            for (const time of [0, 0.01, m.spin / 2, m.spin, 100])
              close(H.duration(m, H.angleAt(m, time)), time);
            checked++;
          }
        }
const { best } = H.optimize();
close(H.simulate({ gap: best.gap, inset: best.inset }, best.n).personHours, best.personHours);
console.log(
  checked,
  'feasible speed checks vs bisection, duration inverses, limit cases and layout replay passed',
);
