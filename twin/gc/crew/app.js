import { Haul } from './dynamics.js';
import { initView } from './view.js';
try {
  initView();
} catch (error) {
  console.warn('3D unavailable. Using the 2D diagram.', error);
}

const $ = (id) => document.getElementById(id),
  specs = [
    ['mu', 'Moving friction', 0, 1, 0.001, ''],
    ['start', 'Starting friction', 0, 1, 0.001, ''],
    ['effort', 'Effort per person', 1, 500, 1, 'N'],
    ['radius', 'Winding radius', 16, 50, 0.01, 'cm'],
    ['eta', 'Drive efficiency', 1, 100, 0.1, '%'],
    ['drag', 'Extra post drag', 0, 3000, 0.1, 'N·m'],
    ['slope', 'Ascent grade', 0, 30, 0.01, '%'],
    ['power', 'Power per person', 10, 150, 1, 'W', 'movement'],
    ['pace', 'Outer speed limit', 0.1, 1.8, 0.01, 'm/s', 'movement'],
    ['bar', 'Full bar length', 4, 12, 0.1, 'm', 'layout'],
    ['inset', 'End inset', 0.2, 5.5, 0.05, 'm', 'layout'],
    ['gap', 'Pair spacing', 0.55, 1.5, 0.05, 'm', 'layout'],
    ['loss', 'Power loss per hour', 0, 30, 0.5, '%', 'fatigue'],
    ['bout', 'Work interval', 10, 180, 1, 'min', 'fatigue'],
    ['rest', 'Rest per break', 0, 60, 1, 'min', 'fatigue'],
    ['recovery', 'Recovery half-time', 1, 90, 1, 'min', 'fatigue'],
    ['accel', 'Outer acceleration limit', 0.05, 2, 0.05, 'm/s²', 'dynamics'],
    ['inertia', 'Added shaft inertia', 0, 5000, 1, 'kg·m²', 'dynamics'],
  ];
const custom = {};
let run = Haul.defaults.run;
function edit(id, callback, restore, optional = false) {
  const input = $(id);
  const valid = () => input.value !== '' && input.validity.valid;
  const check = () => {
    let missing = input.value === '' && !input.validity.badInput;
    if (optional && missing) {
      input.setCustomValidity('');
      callback(null);
      return;
    }
    input.setCustomValidity('');
    if (valid()) {
      callback(input.valueAsNumber);
      return;
    }
    const msg =
      id === 'ops'
        ? 'Choose 2, 4, 6, 8 or 10 operators.'
        : 'Enter a value from ' + input.min + ' to ' + input.max + ' in steps of ' + input.step + '.';
    input.setCustomValidity(msg);
  };
  input.addEventListener('input', check);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      if (input.reportValidity()) input.blur();
    }
    if (e.key === 'Escape') {
      input.value = restore();
      input.setCustomValidity('');
      input.blur();
    }
  });
  input.addEventListener('focus', () => input.select());
  input.addEventListener('blur', () => {
    if (!input.validity.valid) {
      input.value = restore();
      input.setCustomValidity('');
    }
    if (input.value !== '') input.value = restore();
  });
}
function setField(id, value) {
  const el = $(id);
  if (document.activeElement === el) return;
  el.setCustomValidity('');
  el.value = value;
}
function change() {
  $('case').value = 'custom';
  update();
}
for (const [id, title, min, max, step, unit, section = 'controls'] of specs) {
  const value = Haul.defaults[id];
  $(section).insertAdjacentHTML(
    'beforeend',
    `<div class="control"><div class="row"><label for="${id}v">${title}</label><div class="entry"><input type="number" id="${id}v" min="${min}" max="${max}" step="${step}" value="${value}" inputmode="decimal" title="${min} – ${max} ${unit}"><span>${unit}</span></div></div><input id="${id}" aria-label="${title} slider" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></div>`,
  );
  function modify(v) {
    $(id).value = v;
    if (+$('start').value < +$('mu').value) $(id === 'start' ? 'mu' : 'start').value = v;
    change();
  }
  $(id).oninput = () => modify($(id).value);
  edit(id + 'v', modify, () => $(id).value);
}
for (const id of ['ops', 'direct', 'force']) {
  edit(
    id,
    (value) => {
      custom[id] = value;
      change();
    },
    () => custom[id] ?? '',
    true,
  );
}
edit(
  'runKm',
  (v) => {
    run = Math.round(v * 1000);
    change();
  },
  () => run / 1000,
);
$('distance').onchange = () => {
  run = +$('distance').value;
  change();
};
$('auto').onclick = () => {
  for (const id of ['ops', 'direct', 'force']) custom[id] = null;
  change();
};
function showTime(h) {
  return h == null ? 'Stall' : h.toFixed(2) + ' h';
}
function update() {
  const p = { run, force: custom.force };
  for (const [id] of specs) {
    setField(id + 'v', $(id).value);
    p[id] = +$(id).value;
  }
  setField('runKm', run / 1000);
  $('distance').value = [500, 7840].includes(run) ? String(run) : 'other';
  sim = Haul.simulate(p, custom.ops);
  Object.assign(sim, { run, g: p.slope / 100, params: p });
  const { legs, r, n, d, arms, peak, minimum, margin, hours, move, rest, personHours } = sim;
  const pull = Math.ceil(peak / p.effort),
    directMargin = (custom.direct ?? pull) * p.effort - peak;
  for (const [id, auto] of [
    ['ops', minimum],
    ['direct', pull],
    ['force', (legs[2].restart / 1000).toFixed(2)],
  ]) {
    setField(id, custom[id] ?? '');
    $(id).placeholder = String(auto);
    $(id + 'Hint').textContent =
      custom[id] == null ? 'Auto' : (id === 'force' ? 'Model ' : 'Need ') + auto;
  }
  $('auto').disabled = ['ops', 'direct', 'force'].every((id) => custom[id] == null);
  $('rows').innerHTML = legs
    .map(
      (l, i) =>
        '<tr class="' +
        (l.stall ? 'stalled' : '') +
        '">' +
        [
          labels[i],
          l.dx + ' m',
          +(l.a * 100).toFixed(2) + '%',
          (l.F / 1000).toFixed(2) + ' kN',
          l.turning,
          l.required + (l.stall ? ' ✕' : ''),
        ]
          .map((v) => '<td>' + v + '</td>')
          .join('') +
        '</tr>',
    )
    .join('');
  const where = labels[legs.findIndex((l) => l.need === peak)];
  $('readout').textContent =
    where +
    ' sets the peak at ' +
    (peak / 1000).toFixed(2) +
    ' kN. Restart requires ' +
    sim.demand.toFixed(0) +
    ' N·m.';
  $('note').textContent =
    (sim.valid
      ? 'Bar ' +
        (margin >= 0 ? 'has ' : 'falls short by ') +
        Math.abs(margin).toFixed(1) +
        ' N·m' +
        (margin >= 0 ? ' to spare.' : '.')
      : 'Only ' + arms.length * 2 + ' people fit. Increase bar length or reduce spacing.') +
    ' Direct pull ' +
    (directMargin >= 0 ? 'has ' : 'falls short by ') +
    (Math.abs(directMargin) / 1000).toFixed(2) +
    ' kN' +
    (directMargin >= 0 ? ' to spare.' : '.');
  $('arms').textContent =
    'Pair radii from the shaft   ' +
    (arms
      .slice(0, n / 2)
      .map((v) => v.toFixed(2))
      .join('  /  ') || 'No pairs fit') +
    ' m';
  $('work').textContent =
    'Route length ' +
    d.toFixed(1) +
    ' m with ' +
    sim.rise.toFixed(1) +
    ' m rise. Sled work ' +
    (sim.work / 1e6).toFixed(2) +
    ' MJ. The time estimate includes modeled breaks, with no allowance for rigging, relocation or overnight stops.';
  $('hours').textContent = showTime(hours);
  $('energy').textContent = hours == null ? '—' : personHours.toFixed(1) + ' h';
  $('walk').textContent = sim.valid ? ((d * arms[0]) / r / 1000).toFixed(1) + ' km' : '—';
  $('breakdown').textContent =
    hours == null
      ? 'Stall at ' +
        labels[sim.stalled] +
        '. ' +
        (sim.valid ? 'Increase torque to complete the route.' : 'The selected crew cannot fit.')
      : n +
        ' operators  ·  ' +
        move.toFixed(2) +
        ' h moving  +  ' +
        rest.toFixed(2) +
        ' h rest  ·  ' +
        sim.starts +
        ' starts';
  const trials = [2, 4, 6, 8, 10].map((k) => (k === n ? sim : Haul.simulate(p, k, false)));
  $('compare').innerHTML = trials
    .map(
      (t) =>
        '<tr class="' +
        (t.n === n ? 'chosen' : '') +
        '"><td><button data-n="' +
        t.n +
        '" aria-label="Try ' +
        t.n +
        ' operators">' +
        t.n +
        '</button></td><td>' +
        (t.valid ? showTime(t.hours) : 'No room') +
        '</td><td>' +
        (t.hours == null ? '—' : t.personHours.toFixed(1)) +
        '</td><td>' +
        (t.valid ? t.margin.toFixed(0) + ' N·m' : '—') +
        '</td></tr>',
    )
    .join('');
  syncFriendly(trials);
  const four = trials[1],
    six = trials[2];
  $('difference').textContent =
    four.hours != null && six.hours != null
      ? Math.abs(four.hours - six.hours) < 0.01
        ? 'Four and six take about the same time. Check the walking limit.'
        : 'Six operators take ' +
          Math.abs(four.hours - six.hours).toFixed(2) +
          ' h ' +
          (four.hours > six.hours ? 'less' : 'more') +
          ' than four and use ' +
          Math.abs(six.personHours - four.personHours).toFixed(1) +
          ' ' +
          (six.personHours > four.personHours ? 'more' : 'fewer') +
          ' person-hours.'
      : 'Select a crew that fits and clears every restart.';
  $('best').textContent = 'Search balanced pairs for the lowest total person-hours.';
  $('apply').hidden = true;
  $('inertiaInfo').textContent =
    'Equivalent inertia ' + sim.J.toFixed(1) + ' kg·m² with bar and reflected sled mass.';
  $('fatigueInfo').textContent =
    'Lowest modeled power: ' + (100 * sim.worst).toFixed(1) + '% of fresh power.';
  seek(detail ? times[slot()] : 0);
  play(true);
  last = performance.now();
}
$('compare').onclick = (e) => {
  const k = e.target.dataset.n;
  if (k) {
    custom.ops = +k;
    change();
  }
};
$('find').onclick = () => {
  const { best, checked } = Haul.optimize(sim.params);
  latestLayout = best;
  $('best').textContent = best
    ? checked +
      ' layouts tested. ' +
      best.n +
      ' operators at ' +
      best.arms.join(' / ') +
      ' m per side give ' +
      best.personHours.toFixed(2) +
      ' person-hours over ' +
      showTime(best.hours) +
      '.'
    : 'No tested layout clears the whole route.';
  $('apply').hidden = !best;
  if (best)
    $('apply').onclick = () => {
      custom.ops = best.n;
      $('gap').value = best.gap;
      $('inset').value = best.inset;
      change();
    };
};
function preset(v) {
  for (const [id] of specs) $(id).value = Haul.defaults[id];
  for (const id of ['ops', 'direct', 'force']) custom[id] = null;
  if (v !== 'base') {
    const test = cases.find((k) => k.key === v);
    $(test.id).value = test.value;
    $(test.id).closest('details').open = true;
  }
  update();
}
$('case').onchange = (e) => preset(e.target.value);
$('reset').onclick = () => {
  run = Haul.defaults.run;
  $('case').value = 'base';
  preset('base');
};
const cases = [
  { label: 'Walking speed · 0.55 m/s', value: 0.55, id: 'pace', key: 'pace' },
  { label: 'Human power · 40 W/person', value: 40, id: 'power', key: 'power' },
  { label: 'Worker positions · 0.9 m', value: 0.9, id: 'gap', key: 'gap' },
  { label: 'Crossbar length · 9 m', value: 9, id: 'bar', key: 'bar' },
  { label: 'Fatigue · 15 % per active hour', value: 15, id: 'loss', key: 'loss' },
  { label: 'Break · 15 min', value: 15, id: 'rest', key: 'rest' },
  { label: 'Shaft inertia · 3,000 kg·m²', value: 3000, id: 'inertia', key: 'inertia' },
  { label: 'Post drag · 400 N·m', value: 400, id: 'drag', key: 'drag' },
  { label: 'Starting friction · 0.42', value: 0.42, id: 'start', key: 'surface' },
  { label: 'Winding · 20 cm', value: 20, id: 'radius', key: 'drum' },
  { label: 'Post drag · 300 N·m', value: 300, id: 'drag', key: 'sand' },
];
let detail = false,
  playing = true,
  phase = 0,
  local = 0,
  sim,
  last = performance.now(),
  changed = true;
const labels = ['Floodplain', 'Apron', 'Ascent', 'Base approach'],
  times = [0, 16, 24, 32, 40];
const slot = () => (phase < 16 ? 0 : Math.min(3, 1 + Math.floor((phase - 16) / 8)));
function play(on) {
  playing = on;
  $('go').textContent = on ? 'Pause' : 'Play';
  changed = true;
}
function seek(x) {
  phase = x;
  local = 0;
  changed = true;
}
function mode(on) {
  detail = on;
  local = 0;
  $('routeBtn').setAttribute('aria-pressed', !on);
  $('detailBtn').setAttribute('aria-pressed', on);
  $('hint').textContent = on
    ? 'A repeating pull of up to 2 m. At 1× the bar accelerates in model time. Choose a stage to compare speeds.'
    : 'Diagram with compressed distance and time. The final slopes are enlarged. Select a stage or drag to orbit.';
  window.haulView?.mode(+on);
  play(true);
}
$('routeBtn').onclick = () => mode(false);
$('detailBtn').onclick = () => mode(true);
$('home').onclick = () => window.haulView?.home();
$('go').onclick = () => {
  if (phase === 40) seek(0);
  play(!playing);
};
$('rerun').onclick = () => {
  update();
  if (window.haulView) window.haulView.home();
};
$('seek').oninput = (e) => {
  seek(+e.target.value / 1000);
  play(false);
};
$('jumps').innerHTML = labels.map((s, i) => '<button>' + s + '</button>').join('');
Array.from($('jumps').children).forEach(
  (el, i) =>
    (el.onclick = () => {
      seek(times[i]);
      play(true);
    }),
);
function frame(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000) * +$('speed').value);
  last = now;
  if (playing || changed) {
    const { legs, r, g, run, arms } = sim;
    if (playing) {
      if (detail) local += dt;
      else phase = Math.min(40, phase + dt);
    }
    let i = slot(),
      leg = legs[i];
    if (leg.stall) {
      phase = times[i];
      local = 0;
      play(false);
    }
    if (phase >= 40 && !detail) play(false);
    const t = (phase - times[i]) / (times[i + 1] - times[i]),
      x = leg.x + t * leg.dx,
      d = leg.d + t * leg.dl;
    const pull = leg.pulls[Math.min(leg.pulls.length - 1, Math.floor((t * leg.dx) / 25))];
    const m = pull?.m ?? leg.first;
    let travel = 0,
      elapsed = null;
    if (m && !leg.stall) {
      if (pull)
        elapsed =
          (pull.before + Haul.duration(m, Math.max(0, ((t - pull.position) * leg.dl) / r))) / 3600;
      if (detail) {
        const cycle = Haul.duration(m, Math.min(2, pull?.length ?? 2) / r);
        travel = Haul.angleAt(m, local % cycle) * r;
      }
    }
    $('stage').textContent =
      labels[i] +
      '  ·  ' +
      Number((leg.a * 100).toFixed(2)) +
      '%  ·  ' +
      (!leg.stall ? (leg.F / 1000).toFixed(2) + ' kN' : 'STALL');
    $('km').textContent = (x / 1000).toFixed(3) + ' / ' + (run / 1000).toFixed(3) + ' km';
    $('read').textContent = leg.stall
      ? sim.valid
        ? 'Insufficient torque'
        : 'No room for crew'
      : detail
        ? leg.n + ' at bar  ·  ' + travel.toFixed(2) + ' m pull'
        : (phase === 40 && sim.hours != null ? 'Arrived  ·  ' : '') +
          (elapsed == null ? 'Isolated stage' : elapsed.toFixed(2) + ' h elapsed') +
          '  ·  ' +
          Math.floor(d / (2 * Math.PI * r)).toLocaleString('en-US') +
          ' turns';
    $('motion').textContent =
      m && !leg.stall
        ? m.limit +
          '  ·  Outer pace ' +
          m.outerSpeed.toFixed(3) +
          ' m/s  ·  Sled ' +
          (m.v * 100).toFixed(2) +
          ' cm/s  ·  Spin-up ' +
          m.spin.toFixed(2) +
          ' s'
        : 'Stationary';
    if (document.body.dataset.view === 'plain') {
      $('stage').textContent =
        labels[i] +
        ' · ' +
        (leg.stall ? 'Stopped' : leg.a === 0 ? 'Level ground' : fmt(leg.a * 100) + ' m up per 100 m');
      $('motion').textContent = leg.stall
        ? sim.valid
          ? 'The crew can’t get the sled moving here.'
          : 'There isn’t enough room on the bar.'
        : m.limit === 'Walking limit'
          ? 'The outer workers are walking as fast as you allowed. Extra hands may not speed them up.'
          : 'The crew’s strength limits its pace here. More hands may speed up the sled.';
      if (!leg.stall && m)
        $('motion').textContent +=
          ' The sled moves about ' + fmt(m.v * 60, 2) + ' m per minute once underway.';
      if (!leg.stall)
        $('read').textContent = detail
          ? leg.n + ' people · ' + fmt(travel, 2) + ' m pulled'
          : elapsed == null
            ? 'Single stage'
            : prettyHours(elapsed) + ' elapsed';
      $('km').textContent = fmt(x / 1000, 2) + ' of ' + fmt(run / 1000, 3) + ' km';
      $('hint').textContent = detail
        ? 'Watch a short pull. Choose a different stretch to compare the crew’s pace.'
        : 'The map shortens the flat stretch and speeds up the trip. Drag to look around.';
    } else {
      $('hint').textContent = detail
        ? 'A repeating pull of up to 2 m. At 1× the bar accelerates in model time. Choose a stage to compare speeds.'
        : 'Diagram with compressed distance and time. The final slopes are enlarged. Select a stage or drag to orbit.';
    }
    $('seek').value = phase * 1000;
    [...$('jumps').children].forEach((el, j) => el.setAttribute('aria-pressed', i === j));
    const n = Math.min(leg.n, arms.length * 2);
    window.haulView?.update({
      slope: g,
      i,
      t,
      angle: travel / r,
      n,
      r,
      travel,
      grade: leg.a,
      arms,
      barLength: sim.params.bar,
    });
    if (!window.haulView) fallback(i, t, n, r, travel);
    changed = false;
  }
  window.haulView?.draw();
  requestAnimationFrame(frame);
}
function fallback(i, t, n, r, travel) {
  const c = $('world'),
    w = (c.width = 900),
    h = (c.height = 480),
    ctx = c.getContext('2d');
  ctx.fillStyle = '#f5d8a1';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#369693';
  ctx.fillRect(0, 0, 98, h);
  ctx.fillStyle = '#b47a43';
  ctx.beginPath();
  ctx.moveTo(730, 274);
  ctx.lineTo(808, 144);
  ctx.lineTo(892, 274);
  ctx.fill();
  ctx.strokeStyle = '#975621';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(100, 280);
  ctx.lineTo(730, 260);
  ctx.stroke();
  ctx.fillStyle = '#0a5961';
  ctx.fillRect(93 + 157 * (i + t), 248 - 5 * (i + t), 42, 28);
  if (detail) {
    ctx.translate(440, 235);
    ctx.rotate(travel / r);
    ctx.fillStyle = '#723722';
    ctx.fillRect(-180, -7, 360, 14);
    ctx.fillStyle = '#153940';
    for (let j = 0; j < n; j++) {
      ctx.beginPath();
      ctx.arc((j % 2 ? 1 : -1) * ((sim.arms[Math.floor(j / 2)] * 340) / sim.params.bar), 20, 12, 0, 7);
      ctx.fill();
    }
  }
}
for (const c of cases) $('case').add(new Option(c.label, c.key), $('case').options.length - 1);

// Both presentations edit the same solver inputs. Changing view never restarts a run.
const simpleOptions = [
  [
    'paceGroup',
    'pace',
    'How fast can they walk?',
    ['Slow', 'Steady', 'Brisk'],
    [0.45, 0.9, 1.35],
    (v) => fmt(v * 3.6) + ' km/h',
    'The people at the ends walk the farthest each turn. This is their top pace.',
  ],
  [
    'paceGroup',
    'power',
    'How hard can they keep working?',
    ['Light effort', 'Moderate', 'Hard effort'],
    [35, 55, 80],
    (v) => fmt(v) + ' W each',
    'More sustained effort can speed up the sled until the crew reaches its walking limit.',
  ],
  [
    'paceGroup',
    'effort',
    'How hard can each person push?',
    ['Gentle', 'Firm', 'Strong'],
    [125, 200, 275],
    (v) => fmt(v) + ' N each',
    'A stronger push helps get the stone moving. It doesn’t guarantee a faster trip.',
  ],
  [
    'groundEasy',
    'mu',
    'How easily does the sled slide?',
    ['Easily', 'Some drag', 'Heavy drag'],
    [0.15, 0.25, 0.38],
    (v) => 'Friction ' + fmt(v, 3),
    'Rougher ground takes more effort all the way along the route.',
  ],
  [
    'groundEasy',
    'start',
    'How hard is it to start the sled?',
    ['Easy start', 'Firm push', 'Hard start'],
    [0.2, 0.35, 0.45],
    (v) => 'Friction ' + fmt(v, 3),
    'Starting takes at least as much force as sliding. The two settings move together if needed.',
  ],
  [
    'groundEasy',
    'slope',
    'How steep is the climb?',
    ['Gentle', 'Moderate', 'Steep'],
    [4, 10, 16],
    (v) => fmt(v) + ' m up per 100 m',
    'This changes the 125 m climb near the pyramid. The other slopes stay the same.',
  ],
  [
    'scheduleEasy',
    'bout',
    'How long do they work at a time?',
    ['30 min', '50 min', '90 min'],
    [30, 50, 90],
    (v) => v + ' min',
    'The crew finishes the current pull before stopping.',
  ],
  [
    'scheduleEasy',
    'rest',
    'How long is each break?',
    ['No break', '10 min', '20 min'],
    [0, 10, 20],
    (v) => v + ' min',
    'Rest adds time but helps the crew regain strength.',
  ],
  [
    'scheduleEasy',
    'loss',
    'How quickly do they tire?',
    ['Slowly', 'Gradually', 'Quickly'],
    [2, 6, 15],
    (v) => fmt(v) + '% per hour',
    'This is how much of their starting power they lose each hour of work.',
  ],
  [
    'scheduleEasy',
    'recovery',
    'How fast do they recover?',
    ['Quickly', 'Gradually', 'Slowly'],
    [5, 15, 30],
    (v) => v + ' min',
    'Time to regain half the power they’ve lost.',
  ],
  [
    'barEasy',
    'bar',
    'How long is the bar?',
    ['6 m', '8 m', '10 m'],
    [6, 8, 10],
    (v) => fmt(v) + ' m',
    'A longer bar gives more leverage. People near the ends also have farther to walk.',
  ],
  [
    'barEasy',
    'inset',
    'How far in from each end?',
    ['20 cm', '40 cm', '80 cm'],
    [0.2, 0.4, 0.8],
    (v) => fmt(v * 100) + ' cm',
    'This sets where the outer pair stands.',
  ],
  [
    'barEasy',
    'gap',
    'Space between people on each side',
    ['Close', 'Regular', 'Wide'],
    [0.55, 0.7, 1],
    (v) => fmt(v * 100) + ' cm',
    'Wider gaps move the inner workers closer to the post, where their push turns it less.',
  ],
  [
    'gearEasy',
    'radius',
    'How thick is the winding drum?',
    ['Narrow', 'Medium', 'Wide'],
    [16, 20, 26],
    (v) => fmt(2 * v) + ' cm across',
    'A wider drum reels in more rope per turn but needs a harder push. The width includes wound rope.',
  ],
  [
    'gearEasy',
    'eta',
    'How much effort reaches the rope?',
    ['Half', 'Most', 'Nearly all'],
    [50, 75, 90],
    (v) => fmt(v, 1) + '%',
    'The rest is lost in the mechanism.',
  ],
  [
    'gearEasy',
    'drag',
    'How hard is the post to turn in sand?',
    ['No drag', 'Some drag', 'Heavy drag'],
    [0, 150, 400],
    (v) => fmt(v, 1) + ' N·m',
    'Sand can resist the turning post even when the sled is moving.',
  ],
  [
    'gearEasy',
    'accel',
    'How quickly do they pick up speed?',
    ['Gradually', 'Normally', 'Quickly'],
    [0.2, 0.45, 0.8],
    (v) => fmt(v) + ' m/s²',
    'This limits how quickly the outside workers can speed up.',
  ],
  [
    'gearEasy',
    'inertia',
    'How hard is the shaft to set spinning?',
    ['Light', 'Heavy', 'Very heavy'],
    [50, 500, 3000],
    (v) => fmt(v) + ' kg·m²',
    'A heavier turning assembly takes longer to get up to speed. The bar and sled are counted separately.',
  ],
];
function fmt(x, k = 2) {
  return String(Number(x.toFixed(k)));
}
function prettyHours(hours) {
  const min = Math.round(hours * 60),
    h = Math.floor(min / 60);
  return (h ? h + ' h ' : '') + (min % 60 || !h ? (min % 60) + ' min' : '');
}
const buttons = (id, words) =>
  words
    .map(
      (word, k) =>
        '<button data-index="' + k + '" type="button" aria-pressed="false">' + word + '</button>',
    )
    .join('');
function markChoices(group, selected) {
  [...group.children].forEach((el, j) => el.setAttribute('aria-pressed', j === selected));
}
const teamSizes = [null, 2, 4, 6, 8, 10];
$('team').innerHTML = buttons('team', ['Auto', 2, 4, 6, 8, 10]);
$('team').onclick = (e) => {
  if (e.target.matches('button')) {
    custom.ops = teamSizes[+e.target.dataset.index];
    change();
  }
};
for (const [parent, id, title, words, values, format, help] of simpleOptions) {
  const node = document.createElement('div');
  node.className = 'question';
  node.innerHTML =
    '<div class="row"><span class="qtitle" id="q-' +
    id +
    '">' +
    title +
    '</span><output id="value-' +
    id +
    '"></output></div><div role="group" aria-labelledby="q-' +
    id +
    '" class="picks" id="pick-' +
    id +
    '">' +
    buttons(id, words) +
    '</div><p class="explain">' +
    help +
    '</p>';
  $(parent).append(node);
  $('pick-' + id).onclick = (e) => {
    if (!e.target.matches('button')) return;
    $(id).value = values[+e.target.dataset.index];
    $(id).dispatchEvent(new Event('input'));
  };
}
edit(
  'distanceEasy',
  (v) => {
    run = Math.round(v * 1000);
    change();
  },
  () => run / 1000,
);
edit(
  'manualTeam',
  (v) => {
    custom.direct = v;
    change();
  },
  () => custom.direct ?? '',
  true,
);
function syncFriendly(trials) {
  const {
    n,
    minimum,
    params: p,
    hours,
    move,
    rest,
    valid,
    stalled,
    peak,
    legs,
    personHours,
    arms,
  } = sim;
  markChoices($('team'), teamSizes.indexOf(custom.ops ?? null));
  $('teamHint').textContent = custom.ops == null ? 'Auto · ' + n + ' people' : n / 2 + ' on each side';
  setField('distanceEasy', run / 1000);
  setField('manualTeam', custom.direct ?? '');
  for (const [, id, , words, values, format] of simpleOptions) {
    const selected = values.indexOf(p[id]);
    markChoices($('pick-' + id), selected);
    $('value-' + id).textContent = (selected < 0 ? 'Custom · ' : '') + format(p[id]);
  }
  const need = Math.ceil(peak / p.effort),
    pull = custom.direct ?? need;
  $('manualTeam').placeholder = String(need);
  $('handInfo').textContent =
    'Without the turning bar, it would take at least ' +
    need +
    ' people to start and pull the load on the hardest stretch.';
  $('handTest').textContent =
    pull >= need
      ? 'That team has enough pulling force.'
      : 'That team needs ' + (need - pull) + ' more people.';
  $('override').textContent =
    custom.force != null
      ? 'Your technical setting of ' + custom.force + ' kN still applies when starting on the climb.'
      : '';
  const issue = !valid
    ? 'Only ' + arms.length * 2 + ' people fit on this bar. Try a longer bar or smaller gaps.'
    : minimum === 'Stall'
      ? 'Even the largest crew that fits can’t move the load. Try an easier surface or a longer bar.'
      : 'Try at least ' + minimum + ' people or make the sled easier to pull.';
  $('feasible').textContent =
    hours == null
      ? issue
      : n / 2 +
        ' people push on each side. ' +
        (n === minimum
          ? 'This is the smallest crew that can finish.'
          : minimum + ' people would be enough to finish.');
  $('days').textContent =
    hours == null
      ? 'Trip stops at the ' + labels[stalled].toLowerCase()
      : hours < 0.4
        ? 'Under a tenth of a workday'
        : 'About ' + fmt(hours / 8, 1) + ' workdays';
  $('easyHours').textContent = hours == null ? '' : prettyHours(hours) + ' in total';
  $('easyTime').textContent =
    hours == null
      ? issue
      : prettyHours(move) +
        ' moving and ' +
        prettyHours(rest) +
        ' on breaks. Each workday here means 8 hours, including breaks. Overnight stops and moving the equipment are excluded.';
  const f = trials[1],
    s = trials[2];
  $('plainAnswer').textContent =
    f.hours == null || s.hours == null
      ? f.hours == null && s.hours != null
        ? 'Six can finish this trip. Four cannot.'
        : 'Select a crew below to try it.'
      : Math.abs(f.hours - s.hours) < 0.01
        ? 'Four and six finish at about the same time. Check the walking limit.'
        : (f.hours > s.hours ? 'Six people finish ' : 'Four people finish ') +
          prettyHours(Math.abs(f.hours - s.hours)) +
          ' sooner than ' +
          (f.hours > s.hours ? 'four.' : 'six.');
  $('easyCrew').innerHTML = trials
    .map(
      (v) =>
        '<tr class="' +
        (v.n === n ? 'chosen' : '') +
        '"><td><button data-n="' +
        v.n +
        '">' +
        v.n +
        '</button></td><td>' +
        (v.hours == null ? '—' : (v.hours < 0.4 ? '<0.1' : fmt(v.hours / 8, 1)) + ' days') +
        '</td><td>' +
        (v.hours == null ? (v.valid ? 'Can’t finish' : 'No room') : prettyHours(v.hours)) +
        '</td></tr>',
    )
    .join('');
  $('easyCrew')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          custom.ops = +b.dataset.n;
          change();
        }),
    );
  $('easyBest').textContent = '';
  $('easyApply').hidden = true;
}
function setView(view) {
  document.body.dataset.view = view;
  for (const key of ['plain', 'technical']) $(key + 'Tab').setAttribute('aria-pressed', view === key);
  changed = true;
  try {
    localStorage.setItem('giza.haul.presentation', view);
  } catch {}
}
$('plainTab').onclick = () => setView('plain');
$('technicalTab').onclick = () => setView('technical');
$('easyFind').onclick = () => {
  $('find').click();
  $('easyApply').hidden = $('apply').hidden;
  const b = latestLayout;
  $('easyBest').textContent = b
    ? 'Of the layouts tested, ' +
      b.n +
      ' people need the fewest combined hours. Place the outer pair ' +
      fmt(b.inset * 100) +
      ' cm from the ends, with ' +
      fmt(b.gap * 100) +
      ' cm between people on each side.'
    : 'No tested crew can finish under these conditions.';
};
$('easyApply').onclick = () => $('apply').click();
let latestLayout = null;
let preferred = 'plain';
try {
  if (localStorage.getItem('giza.haul.presentation') === 'technical') preferred = 'technical';
} catch {}
setView(preferred);

mode(false);
update();
requestAnimationFrame(frame);
