// SI units, except for displayed cm, percentages and minutes. Used unchanged in Node and HTML.

const defaults = {
  run: 7840,
  mu: 0.25,
  start: 0.35,
  effort: 200,
  radius: 16,
  eta: 75,
  drag: 0,
  slope: 10,
  bar: 8,
  inset: 0.4,
  gap: 0.7,
  pace: 0.9,
  power: 55,
  loss: 6,
  bout: 50,
  rest: 10,
  recovery: 15,
  inertia: 50,
  accel: 0.45,
};
function positions(p) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const arm = +(p.bar / 2 - p.inset - i * p.gap).toFixed(4);
    if (arm < 0.5) break;
    out.push(arm);
  }
  return out;
}
function capacity(p, arms, count, w = 0, fitness = 1) {
  if (count > arms.length * 2) return 0;
  let sum = 0;
  for (let j = 0; j < count / 2; j++)
    sum += 2 * Math.min(p.effort * arms[j], w > 0 ? (p.power * fitness) / w : Infinity);
  return sum;
}
function geometry(p) {
  const r = p.radius / 100,
    eta = p.eta / 100,
    arms = positions(p);
  const torque = (f) => (f * r) / eta + p.drag;
  const crew = (f, steady) => {
    for (let n = 2; n <= arms.length * 2; n += 2)
      if (capacity(p, arms, n) >= torque(f) && capacity(p, arms, n) > torque(steady)) return n;
    return 'Stall';
  };
  let d = 0,
    x = 0,
    work = 0,
    rise = 0;
  const legs = [0, 0.04, p.slope / 100, 0.06].map((a, i) => {
    const dx = i ? 125 : p.run - 375,
      dl = dx * Math.hypot(1, a),
      F = (m) => (2650 * 9.81 * (a + m)) / Math.hypot(1, a);
    const steady = F(p.mu),
      restart = F(p.start),
      test = i === 2 && p.force != null ? p.force * 1000 : restart;
    const need = Math.max(steady, test),
      required = crew(need, steady);
    const leg = {
      a,
      dx,
      dl,
      d,
      x,
      F: steady,
      restart,
      need,
      required,
      turning: crew(steady, steady),
      load: torque(steady),
      startTorque: torque(need),
    };
    d += dl;
    x += dx;
    work += steady * dl;
    rise += a * dx;
    return leg;
  });
  const peak = Math.max(...legs.map((l) => l.need));
  // A uniform 8 kg/m bar, additional shaft inertia, and the sled mass reflected to the input.
  return {
    r,
    arms,
    legs,
    d,
    work,
    rise,
    peak,
    demand: torque(peak),
    minimum: crew(peak, Math.max(...legs.map((l) => l.F))),
    J: (8 * p.bar ** 3) / 12 + p.inertia + (2650 * r * r) / eta,
  };
}
function motion(p, g, n, load, fitness) {
  const { r, J, arms } = g,
    outer = arms[0],
    walk = p.pace / outer;
  if (n > arms.length * 2 || capacity(p, arms, n) <= load) return null;
  let w = walk,
    limit = 'Walking limit';
  // Outer operators hit their power limits first. Enumerate saturation intervals.
  if (capacity(p, arms, n, walk, fitness) < load) {
    let remaining = capacity(p, arms, n);
    for (let j = 0; j < n / 2; j++) {
      remaining -= 2 * p.effort * arms[j];
      const residual = load - remaining;
      if (residual <= 0) continue;
      const candidate = (2 * (j + 1) * p.power * fitness) / residual;
      if (j + 1 === n / 2 || candidate <= (p.power * fitness) / (p.effort * arms[j + 1])) {
        w = candidate;
        break;
      }
    }
    limit = 'Power limit';
  }
  // Leave 0.5% below the torque equilibrium to reach cruise in finite time.
  if (limit === 'Power limit') w *= 0.995;
  const alpha0 = Math.min(p.accel / outer, (capacity(p, arms, n) - load) / J);
  let spin = 0,
    theta = 0;
  const steps = 16,
    bins = [];
  for (let b = 0; b < steps; b++) {
    const mid = (w * (b + 0.5)) / steps,
      alpha = Math.min(p.accel / outer, (capacity(p, arms, n, mid, fitness) - load) / J);
    if (alpha <= 0) return null;
    const dt = w / steps / alpha;
    bins.push({ time: spin, angle: theta, v: (b * w) / steps, alpha, dt });
    spin += dt;
    theta += dt * mid;
  }
  return { w, limit, alpha0, spin, theta, bins, v: r * w, outerSpeed: outer * w };
}
function angleAt(m, t) {
  if (t >= m.spin) return m.theta + (t - m.spin) * m.w;
  const b = m.bins.find((k) => t <= k.time + k.dt) || m.bins.at(-1),
    s = t - b.time;
  return b.angle + b.v * s + 0.5 * b.alpha * s * s;
}
function duration(m, angle) {
  if (angle >= m.theta) return m.spin + (angle - m.theta) / m.w;
  const b =
    m.bins.find((k) => angle <= k.angle + k.v * k.dt + 0.5 * k.alpha * k.dt * k.dt) || m.bins.at(-1);
  return b.time + (Math.sqrt(b.v * b.v + 2 * b.alpha * (angle - b.angle)) - b.v) / b.alpha;
}
function simulate(input = {}, count = null, record = true) {
  const p = { ...defaults, ...input },
    g = geometry(p);
  const n = count ?? (g.minimum === 'Stall' ? Math.max(2, g.arms.length * 2) : g.minimum);
  let fitness = 1,
    active = 0,
    move = 0,
    breaks = 0,
    starts = 0,
    stalled = -1,
    worst = 1;
  const valid = n <= g.arms.length * 2;
  for (const [i, l] of g.legs.entries()) {
    l.n = n;
    l.stall = !valid || capacity(p, g.arms, n) < l.startTorque || capacity(p, g.arms, n) <= l.load;
    l.pulls = [];
    l.before = move + breaks;
    l.first = motion(p, g, n, l.load, fitness);
    if (l.stall || !l.first) {
      l.stall = true;
      if (stalled < 0) stalled = i;
    }
    if (stalled >= 0) continue;
    const times = Math.ceil(l.dx / 25);
    for (let j = 0; j < times; j++) {
      const length = Math.min(25, l.dx - j * 25) * Math.hypot(1, l.a);
      const m = j === 0 ? l.first : motion(p, g, n, l.load, fitness);
      const dt = duration(m, length / g.r);
      if (record)
        l.pulls.push({ position: (j * 25) / l.dx, length, before: move + breaks, fitness, m, dt });
      move += dt;
      active += dt;
      starts++;
      fitness = Math.max(0.5, fitness - ((p.loss / 100) * dt) / 3600);
      worst = Math.min(worst, fitness);
      if (active >= p.bout * 60 && !(i === 3 && j === times - 1)) {
        breaks += p.rest * 60;
        fitness = 1 - (1 - fitness) * 2 ** (-p.rest / p.recovery);
        active = 0;
      }
    }
    l.end = move + breaks;
  }
  const hours = stalled < 0 ? (move + breaks) / 3600 : null;
  return {
    ...g,
    n,
    valid,
    stalled,
    move: move / 3600,
    rest: breaks / 3600,
    starts,
    hours,
    personHours: hours == null ? null : n * hours,
    worst,
    margin: capacity(p, g.arms, n) - g.demand,
  };
}
function optimize(input = {}) {
  const p = { ...defaults, ...input };
  let best = null,
    checked = 0;
  // At fixed outer radius and count, moving an inner pair outward cannot reduce
  // torque at any speed. The densest allowed layout dominates wider layouts.
  for (let n = 2; n <= 10; n += 2) {
    for (let step = 0; step <= 55; step++) {
      const inset = +(0.2 + step * 0.1).toFixed(2),
        gap = 0.55;
      if (p.bar / 2 - inset - (n / 2 - 1) * gap < 0.5 - 1e-8) break;
      const m = simulate({ ...p, inset, gap }, n, false);
      checked++;
      if (m.hours != null && (!best || m.personHours < best.personHours))
        best = {
          n,
          inset,
          gap,
          hours: m.hours,
          personHours: m.personHours,
          arms: m.arms.slice(0, n / 2),
        };
    }
  }
  return { best, checked };
}

export const Haul = {
  defaults,
  positions,
  capacity,
  geometry,
  motion,
  angleAt,
  duration,
  simulate,
  optimize,
};
