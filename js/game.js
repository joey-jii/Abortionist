// Game state, modes, spawning, difficulty and the cut rules.
FS.game = (() => {
  const MODES = {
    classic: { lives: 3, time: 0, bombs: true, help: 'Three misses or one bomb ends the game.' },
    arcade: { lives: 0, time: 60, bombs: true, help: '60 seconds, double combo bonus. Bombs still end it.' },
    zen: { lives: 0, time: 0, bombs: false, help: 'No bombs, no miss limit. Just slice.' }
  };
  const MAX_PIECES = 60;
  const g = { state: 'menu', mode: 'classic', pieces: [], queue: [], clock: 0, wait: 0, timeLeft: 0, overIn: 0, bag: [], onHud: () => {}, onOver: () => {} };

  const difficulty = () => g.mode === 'zen' ? .15 : Math.min(1, g.clock / 120);

  // shuffled bag: every one of the 13 fruits comes round before any repeats
  function nextFruit() {
    if (!g.bag.length) {
      g.bag = [...Array(FS.fruit.FRUITS).keys()];
      for (let i = g.bag.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [g.bag[i], g.bag[j]] = [g.bag[j], g.bag[i]]; }
    }
    return g.bag.pop();
  }

  function launch(isBomb, lane) {
    const unit = FS.unit(), x = Math.max(unit, Math.min(FS.W - unit, lane)), startY = FS.H + unit * .6;
    const apex = FS.H * FS.rand(.16, .42);
    const vy = -Math.sqrt(2 * FS.gravity() * (startY - apex)), flight = -vy / FS.gravity() * 2;
    const vx = (FS.W * FS.rand(.25, .75) - x) / flight * FS.rand(.5, 1);
    const props = { x, y: startY, vx, vy, a: FS.rand(0, 6.28), va: FS.rand(-2.6, 2.6) };
    g.pieces.push(isBomb ? FS.bomb.create(Math.random() * FS.fruit.BOMBS | 0, props) : FS.fruit.whole(nextFruit(), props));
    FS.audio.play(isBomb ? 'bomb_spawn' : 'fruit_spawn', isBomb ? .8 : .35);
  }

  // A wave: fruits in separate lanes. Fairness: no bombs for the first 8 s,
  // never a bomb-only wave, at most 2, each in its own lane.
  function wave() {
    const d = difficulty();
    const fruits = 1 + (Math.random() * (2 + d * 3) | 0);
    let bombs = 0;
    if (MODES[g.mode].bombs && g.clock > 8) {
      if (Math.random() < .2 + d * .4) bombs++;
      if (d > .6 && Math.random() < .25) bombs++;
    }
    const lanes = fruits + bombs, width = FS.W / lanes;
    const order = [...Array(lanes).keys()].sort(() => Math.random() - .5);
    order.forEach((lane, i) => g.queue.push({ at: g.clock + i * FS.rand(.05, .22), bomb: i < bombs, x: width * (lane + FS.rand(.35, .65)) }));
    g.wait = FS.rand(1.7, 2.3) - d * .8;
  }

  function start(mode = g.mode) {
    g.mode = mode; g.state = 'playing'; g.pieces = []; g.queue = [];
    g.clock = 0; g.wait = .6; g.timeLeft = MODES[mode].time; g.overIn = 0;
    FS.effects.clear(); FS.slicing.clear(); FS.score.reset();
    FS.audio.play('game_start'); FS.audio.startMusic('gameplay_music');
    g.onHud();
  }

  function end(reason) {
    if (g.state !== 'playing') return;
    FS.score.finish();
    g.state = 'ending'; g.reason = reason; g.queue = []; FS.slicing.release();
    g.overIn = reason === 'bomb' ? 1.4 : .7;
    FS.audio.stopMusic();
    g.onHud();
  }

  function segment(p0, p1, stroke) {
    if (g.state !== 'playing') return;
    for (const o of g.pieces.slice()) {
      if (o.dead || o.age < .14 && !o.whole && o.kind === 'fruit') continue;
      const hit = FS.slicing.test(o, p0, p1, stroke);
      if (!hit) continue;
      if (o.kind === 'bomb') { FS.bomb.detonate(o); end('bomb'); return; }
      if (!FS.fruit.canCut(o) || g.pieces.length >= MAX_PIECES) continue;
      o.dead = true;
      g.pieces.push(...FS.fruit.split(o, hit.a, hit.b));
      const dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy) || 1;
      FS.effects.juice(o.x, o.y, dx / len, dy / len, FS.unit() * Math.max(.4, Math.sqrt(o.areaRatio)));
      FS.audio.vary(['slice_1', 'slice_2', 'slice_3', 'slice_4'], .8);
      FS.audio.vary(o.whole ? ['juice_splash_1', 'juice_splash_2', 'juice_splash_3'] : ['fruit_pop_1', 'fruit_pop_2'], .7);
      FS.score.cut(o.tally, o.x, o.y - o.r, stroke, g.clock);
    }
    g.onHud();
  }

  function update(dt) {
    if (g.state === 'paused') return;
    FS.effects.update(dt);
    if (g.state === 'menu' || g.state === 'over') return;
    if (g.state === 'ending') {
      g.overIn -= dt;
      // the world freezes for a bomb so the burst takes the stage
      if (g.reason !== 'bomb') g.pieces.forEach(o => FS.step(o, dt));
      if (g.overIn <= 0) { g.state = 'over'; FS.audio.play('game_over'); g.onOver(g.reason); }
      return;
    }
    g.clock += dt; g.wait -= dt;
    if (g.wait <= 0) wave();
    while (g.queue.length && g.queue[0].at <= g.clock) { const q = g.queue.shift(); launch(q.bomb, q.x); }
    for (const o of g.pieces) {
      if (o.dead) continue;
      FS.step(o, dt);
      if (!FS.offscreen(o)) continue;
      o.dead = true;
      if (o.kind === 'fruit' && o.whole && g.mode !== 'zen') {
        FS.score.s.missed++; FS.audio.play('missed_fruit', .7);
        FS.effects.text('✕', Math.max(40, Math.min(FS.W - 40, o.x)), FS.H - 50, 52, '#ff3a52');
        g.onHud();
        if (MODES[g.mode].lives && FS.score.s.missed >= MODES[g.mode].lives) end('missed');
      }
    }
    let n = 0;
    for (const o of g.pieces) if (!o.dead) g.pieces[n++] = o;
    g.pieces.length = n;
    if (g.state === 'playing' && MODES[g.mode].time) {
      g.timeLeft = Math.max(0, g.timeLeft - dt);
      if (g.timeLeft === 0) end('time');
      g.onHud();
    }
    FS.audio.intensity(difficulty());
  }

  return Object.assign(g, { MODES, start, end, update, segment, launch });
})();
