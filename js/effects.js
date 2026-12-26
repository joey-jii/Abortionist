// Pooled particles, juice, slime burst, floating text, shake and flash.
FS.effects = (() => {
  const REDS = ['#ff1e3c', '#e50b2f', '#b3001e', '#7c0016', '#ff4256'];
  const pool = n => ({ items: Array.from({ length: n }, () => ({ life: 0 })), i: 0,
    get() { const p = this.items[this.i]; this.i = (this.i + 1) % this.items.length; return p; } });
  const drops = pool(600), stains = pool(40), waves = pool(6), texts = pool(20);
  let shake = 0, flash = 0;

  // Soft splat sprites are drawn once and reused.
  const splats = [0, 1, 2, 3].map(() => {
    const c = document.createElement('canvas'); c.width = c.height = 200;
    const g = c.getContext('2d'); g.fillStyle = '#b8001f';
    const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    dot(100, 100, 34);
    for (let i = 0; i < 26; i++) {
      const a = FS.rand(0, 6.28), d = FS.rand(20, 85), r = FS.rand(3, 17) * (1 - d / 130);
      dot(100 + Math.cos(a) * d * .6, 100 + Math.sin(a) * d * .6, r + 4);
      dot(100 + Math.cos(a) * d, 100 + Math.sin(a) * d, r);
      g.lineWidth = r * .8; g.strokeStyle = g.fillStyle; g.lineCap = 'round';
      g.beginPath(); g.moveTo(100, 100); g.lineTo(100 + Math.cos(a) * d, 100 + Math.sin(a) * d); g.stroke();
    }
    return c;
  });

  function drop(x, y, vx, vy, r, life, color, slime) {
    Object.assign(drops.get(), { x, y, vx, vy, r, life, max: life, color, slime });
  }
  function stain(x, y, size, life, alpha, drip) {
    Object.assign(stains.get(), { x, y, size, life, max: life, alpha, drip, a: FS.rand(0, 6.28), img: FS.pick(splats) });
  }

  // nx, ny: direction of the cut; juice sprays mostly across it
  function juice(x, y, nx, ny, size) {
    const big = Math.random() < .22;
    const n = big ? 46 : 26;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, sp = FS.rand(80, 520), along = FS.rand(-260, 260);
      drop(x, y, -ny * side * sp + nx * along, nx * side * sp + ny * along - 90,
        FS.rand(1.5, i < 6 ? size * .075 : size * .04), FS.rand(.35, .85), FS.pick(REDS), false);
    }
    stain(x, y, size * (big ? 2.3 : 1.4), 1.6, .5, 0);
  }

  function burst(x, y, size) {
    for (let i = 0; i < 46; i++) {       // thick slime gobs
      const a = FS.rand(0, 6.28), sp = FS.rand(150, 900);
      drop(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 180, FS.rand(size * .07, size * .2), FS.rand(1, 2), FS.pick(REDS), true);
    }
    for (let i = 0; i < 160; i++) {      // small sticky bits
      const a = FS.rand(0, 6.28), sp = FS.rand(80, 1100);
      drop(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 120, FS.rand(2, size * .055), FS.rand(.6, 1.8), FS.pick(REDS), i % 3 === 0);
    }
    stain(x, y, size * 6, 3.5, .92, 18);
    for (let i = 0; i < 9; i++) stain(x + FS.rand(-3, 3) * size, y + FS.rand(-2.5, 2.5) * size, size * FS.rand(1, 2.4), 3, .8, FS.rand(15, 60));
    for (let i = 0; i < 2; i++) Object.assign(waves.get(), { x, y, life: .6 + i * .12, max: .6 + i * .12, size: size * (5 + i * 2) });
    shake = 1; flash = 1;
  }

  function text(str, x, y, size = 30, color = '#fff') {
    Object.assign(texts.get(), { str, x, y, size, color, life: 1, max: 1 });
  }

  function update(dt) {
    const g = FS.gravity();
    for (const p of drops.items) if (p.life > 0) {
      p.life -= dt; p.vy += g * dt * (p.slime ? .8 : 1);
      if (p.slime) { p.vx *= 1 - 1.6 * dt; p.vy *= 1 - .9 * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (const s of stains.items) if (s.life > 0) { s.life -= dt; s.y += s.drip * dt; }
    for (const w of waves.items) if (w.life > 0) w.life -= dt;
    for (const t of texts.items) if (t.life > 0) { t.life -= dt; t.y -= 55 * dt; }
    shake = Math.max(0, shake - dt * 1.8);
    flash = Math.max(0, flash - dt * 1.7);
  }

  function drawBack(c) {
    for (const s of stains.items) if (s.life > 0) {
      c.save(); c.globalAlpha = s.alpha * Math.min(1, s.life / s.max * 2);
      c.translate(s.x, s.y); c.rotate(s.a);
      const k = s.size * Math.min(1, .5 + (s.max - s.life) * 6);
      c.drawImage(s.img, -k / 2, -k / 2, k, k); c.restore();
    }
  }

  function drawFront(c) {
    c.lineCap = 'round';
    for (const p of drops.items) if (p.life > 0) {
      const f = p.life / p.max, r = p.r * Math.min(1, f * 2);
      c.globalAlpha = Math.min(1, f * 2.5) * (p.slime ? .93 : .85);
      // round gooey head with a tapering tail that trails the motion
      const k = p.slime ? .07 : .035, tx = p.x - p.vx * k, ty = p.y - p.vy * k;
      const sp = Math.hypot(p.vx, p.vy) || 1, nx = -p.vy / sp * r, ny = p.vx / sp * r;
      c.fillStyle = p.color;
      c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
      c.beginPath(); c.moveTo(p.x + nx, p.y + ny);
      c.quadraticCurveTo(p.x - p.vx * k * .5, p.y - p.vy * k * .5, tx, ty);
      c.quadraticCurveTo(p.x - p.vx * k * .5, p.y - p.vy * k * .5, p.x - nx, p.y - ny);
      c.fill();
      if (p.slime && r > 6) { c.beginPath(); c.arc(tx, ty, r * .25, 0, 7); c.fill(); }
      if (r > 5) {                                    // glossy highlight
        c.fillStyle = 'rgba(255,190,200,.75)';
        c.beginPath(); c.arc(p.x - r * .3, p.y - r * .35, r * .28, 0, 7); c.fill();
      }
    }
    for (const w of waves.items) if (w.life > 0) {    // wobbling jelly shockwave
      const f = 1 - w.life / w.max, R = w.size * (1 - (1 - f) ** 3);
      c.globalAlpha = 1 - f;
      c.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = i / 48 * 6.2832, r = R * (1 + .09 * Math.sin(a * 7 + f * 16) * (1 - f));
        c[i ? 'lineTo' : 'moveTo'](w.x + Math.cos(a) * r, w.y + Math.sin(a) * r);
      }
      c.fillStyle = 'rgba(215,0,45,.22)'; c.fill();
      c.strokeStyle = '#ff2448'; c.lineWidth = 34 * (1 - f) + 3; c.stroke();
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const t of texts.items) if (t.life > 0) {
      const pop = 1 + Math.max(0, t.life - .8) * 2.5;
      c.globalAlpha = Math.min(1, t.life * 2);
      c.font = `800 ${t.size * pop}px "Trebuchet MS",sans-serif`;
      c.lineWidth = 5; c.strokeStyle = '#5c0412'; c.strokeText(t.str, t.x, t.y);
      c.fillStyle = t.color; c.fillText(t.str, t.x, t.y);
    }
    c.globalAlpha = 1;
  }

  return {
    juice, burst, text, update, drawBack, drawFront,
    offset: () => ({ x: FS.rand(-1, 1) * shake * shake * 26, y: FS.rand(-1, 1) * shake * shake * 26 }),
    flash: () => flash,
    clear() { [drops, stains, waves, texts].forEach(p => p.items.forEach(i => i.life = 0)); shake = flash = 0; },
    active: () => drops.items.filter(p => p.life > 0).length
  };
})();
