// Sprite loading (your PNG/WEBP/JPG, else a placeholder) and fruit pieces.
// Every slice is made at run time from the original picture, so sliced halves
// always match it and no pre-cut images are needed.
FS.fruit = (() => {
  const FRUITS = 13, BOMBS = 7;
  const sprites = { fruit: [], bomb: [] };
  let placeholders = 0;

  function placeholder(kind, i) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const rx = 108 - (i % 4) * 8, ry = 92 + (i % 3) * 12;
    const grad = g.createRadialGradient(95, 90, 10, 128, 135, 140);
    grad.addColorStop(0, kind === 'bomb' ? '#ff5a72' : `hsl(${352 + i % 5 * 3},95%,66%)`);
    grad.addColorStop(1, kind === 'bomb' ? '#5a0014' : `hsl(${348 + i % 5 * 3},90%,30%)`);
    g.fillStyle = grad; g.beginPath();
    for (let k = 0; k <= 40; k++) {
      const a = k / 40 * 6.2832, w = kind === 'bomb' ? 1 + .07 * Math.sin(a * (5 + i % 3)) : 1;
      g.lineTo(128 + Math.cos(a) * rx * w, 135 + Math.sin(a) * ry * w);
    }
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(88, 92, 24, 13, -.7, 0, 7); g.fill();
    if (kind === 'fruit') {
      g.strokeStyle = '#4b2a16'; g.lineWidth = 9; g.beginPath();
      g.moveTo(128, 138 - ry); g.quadraticCurveTo(134, 120 - ry, 150, 116 - ry); g.stroke();
    } else {
      g.fillStyle = '#4a0011';
      for (let k = 0; k < 5 + i; k++) { g.beginPath(); g.arc(128 + Math.cos(k * 2.4) * 55, 140 + Math.sin(k * 2.4) * 50, 7, 0, 7); g.fill(); }
    }
    return c;
  }

  // Convex outline of the visible pixels; an ellipse if the browser blocks
  // pixel access (happens when the page is opened from disk).
  function outline(img, w, h) {
    try {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data, pts = [];
      for (let y = 0; y < h; y += 2) {
        let lo = -1, hi = -1;
        for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (lo < 0) lo = x; hi = x; }
        if (lo >= 0) pts.push({ x: lo - w / 2, y: y - h / 2 }, { x: hi - w / 2 + 1, y: y - h / 2 });
      }
      if (pts.length > 5) return hull(pts);
    } catch (e) {}
    return Array.from({ length: 20 }, (_, i) => ({ x: Math.cos(i / 20 * 6.2832) * w * .48, y: Math.sin(i / 20 * 6.2832) * h * .48 }));
  }
  function hull(pts) {
    pts.sort((a, b) => a.x - b.x || a.y - b.y);
    const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const half = list => {
      const h = [];
      for (const p of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); }
      h.pop(); return h;
    };
    return half(pts).concat(half(pts.slice().reverse()));
  }

  function loadOne(kind, i) {
    const urls = ['.png', '.webp', '.jpg', '.jpeg'].map(e => `../${kind}s/${kind}${i + 1}${e}`);
    return new Promise(done => {
      const finish = (img, own) => {
        const k = 256 / Math.max(img.width, img.height), w = Math.round(img.width * k), h = Math.round(img.height * k);
        sprites[kind][i] = { img, w, h, poly: outline(img, w, h), own, seed: i };
        if (!own) placeholders++;
        done();
      };
      const attempt = n => {
        if (n >= urls.length) return finish(placeholder(kind, i), false);
        const img = new Image();
        img.onload = () => finish(img, true);
        img.onerror = () => attempt(n + 1);
        img.src = urls[n];
      };
      attempt(0);
    });
  }
  const load = () => Promise.all([
    ...Array.from({ length: FRUITS }, (_, i) => loadOne('fruit', i)),
    ...Array.from({ length: BOMBS }, (_, i) => loadOne('bomb', i))
  ]);

  // Draws the piece once: original art clipped to its polygon, flesh on cut faces.
  function render(sprite, poly) {
    const xs = poly.map(p => p.x), ys = poly.map(p => p.y);
    const minX = Math.floor(Math.min(...xs)), minY = Math.floor(Math.min(...ys));
    const c = document.createElement('canvas');
    c.width = Math.ceil(Math.max(...xs)) - minX; c.height = Math.ceil(Math.max(...ys)) - minY;
    const g = c.getContext('2d');
    g.translate(-minX, -minY);
    g.beginPath(); poly.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.closePath(); g.clip();
    g.drawImage(sprite.img, -sprite.w / 2, -sprite.h / 2, sprite.w, sprite.h);
    g.globalCompositeOperation = 'source-atop';   // paint only on visible fruit
    g.lineCap = 'round';
    const edges = [];
    poly.forEach((p, i) => { if (p.cut) edges.push([p, poly[(i + 1) % poly.length]]); });
    const tint = sprite.seed % 3 * 4;
    for (const [width, color] of [[30, '#8d0018'], [24, `hsl(${354 + tint},100%,70%)`], [15, `hsl(${350 + tint},92%,56%)`], [4, '#ff9aa6']]) {
      g.strokeStyle = color; g.lineWidth = width;
      for (const [a, b] of edges) { g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    }
    g.fillStyle = '#5e0010';                       // seeds
    for (const [a, b] of edges) {
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), n = len / (26 + sprite.seed % 4 * 7) | 0;
      for (let i = 1; i <= n; i++) {
        const t = i / (n + 1);
        g.beginPath();
        g.ellipse(a.x + dx * t - dy / len * 8, a.y + dy * t + dx / len * 8, 3, 2, Math.atan2(dy, dx) + 1.2, 0, 7);
        g.fill();
      }
    }
    return { c, ox: minX, oy: minY };
  }

  function make(kind, sprite, poly, props) {
    const cen = FS.centroid(poly), scale = FS.unit() / 256;
    const o = Object.assign({ kind, sprite, poly, cx: cen.x * scale, cy: cen.y * scale, scale, age: 0, dead: false, entry: null }, props);
    o.world = poly.map(p => ({ x: p.x * scale, y: p.y * scale })); // local, scaled
    o.r = Math.max(...o.world.map(p => Math.hypot(p.x - o.cx, p.y - o.cy)));
    o.areaRatio = FS.area(poly) / FS.area(sprite.poly);
    return o;
  }

  const whole = (i, props) => make('fruit', sprites.fruit[i], sprites.fruit[i].poly, Object.assign({ whole: true, cache: null, tally: { cuts: 0 } }, props));

  const MIN_AREA = .11;   // pieces smaller than this share of the fruit can't be cut again
  const canCut = o => o.areaRatio >= MIN_AREA;

  // Splits piece o along the local (scaled) line a->b. Returns two pieces.
  function split(o, a, b) {
    const s = o.scale, len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    let p = { x: a.x / s, y: a.y / s };
    let parts = [1, -1].map(k => FS.clip(o.poly, p, { x: n.x * k, y: n.y * k }));
    const total = FS.area(o.poly);
    // a glancing cut is moved through the middle so it never leaves a sliver
    if (parts.some(q => q.length < 3 || FS.area(q) < total * .22)) {
      p = FS.centroid(o.poly);
      parts = [1, -1].map(k => FS.clip(o.poly, p, { x: n.x * k, y: n.y * k }));
    }
    const co = Math.cos(o.a), si = Math.sin(o.a);
    const wn = { x: n.x * co - n.y * si, y: n.x * si + n.y * co };
    return parts.map((poly, i) => {
      const k = i ? -1 : 1, cen = FS.centroid(poly);
      const dx = cen.x * s - o.cx, dy = cen.y * s - o.cy, push = FS.rand(90, 170) * k;
      return make('fruit', o.sprite, poly, {
        x: o.x + dx * co - dy * si, y: o.y + dx * si + dy * co, a: o.a,
        vx: o.vx + wn.x * push, vy: Math.min(o.vy * .4, 0) + wn.y * push - FS.H * .13,
        va: o.va + FS.rand(1.5, 4) * k, whole: false, tally: o.tally, cache: render(o.sprite, poly)
      });
    });
  }

  function draw(c, o) {
    c.save(); c.translate(o.x, o.y); c.rotate(o.a);
    c.translate(-o.cx, -o.cy); c.scale(o.scale, o.scale);
    if (o.cache) c.drawImage(o.cache.c, o.cache.ox, o.cache.oy);
    else c.drawImage(o.sprite.img, -o.sprite.w / 2, -o.sprite.h / 2, o.sprite.w, o.sprite.h);
    c.restore();
  }

  return { load, whole, make, split, canCut, draw, sprites, FRUITS, BOMBS, placeholders: () => placeholders };
})();
