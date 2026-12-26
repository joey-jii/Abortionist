// Shared namespace, math and polygon helpers. View size is in CSS pixels.
const FS = window.FS = { W: 800, H: 600 };

FS.rand = (a, b) => a + Math.random() * (b - a);
FS.pick = a => a[Math.random() * a.length | 0];
FS.gravity = () => FS.H * 1.05;
FS.unit = () => Math.max(70, Math.min(150, Math.min(FS.W, FS.H) * 0.19)); // fruit size

FS.step = (o, dt) => {
  o.vy += FS.gravity() * dt;
  o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.va * dt;
  o.age += dt;
};
FS.offscreen = o => o.vy > 0 && o.y > FS.H + o.r * 1.5 || o.x < -o.r * 3 || o.x > FS.W + o.r * 3;

// Polygons are arrays of {x, y, cut}; cut marks the edge that starts at that vertex.
FS.area = poly => {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    s += p.x * q.y - q.x * p.y;
  }
  return s / 2;
};
FS.centroid = poly => {
  let x = 0, y = 0, s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], c = p.x * q.y - q.x * p.y;
    s += c; x += (p.x + q.x) * c; y += (p.y + q.y) * c;
  }
  return { x: x / (3 * s), y: y / (3 * s) };
};

// Keeps the side of the line (point o, normal n) where dot(p - o, n) >= 0.
FS.clip = (poly, o, n) => {
  const out = [], d = p => (p.x - o.x) * n.x + (p.y - o.y) * n.y;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], a = d(p), b = d(q);
    if (a >= 0) out.push(p);
    if ((a >= 0) !== (b >= 0)) {
      const t = a / (a - b);
      // leaving the kept side starts the new cut edge
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, cut: a >= 0 ? true : p.cut });
    }
  }
  return out;
};

// Part of segment p0-p1 inside a convex, positive-area polygon: [t0, t1] or null.
FS.segmentInPoly = (p0, p1, poly) => {
  let t0 = 0, t1 = 1;
  const dx = p1.x - p0.x, dy = p1.y - p0.y;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const nx = a.y - b.y, ny = b.x - a.x; // inward normal
    const num = (p0.x - a.x) * nx + (p0.y - a.y) * ny, den = dx * nx + dy * ny;
    if (Math.abs(den) < 1e-9) { if (num < 0) return null; continue; }
    const t = -num / den;
    if (den > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  return [t0, t1];
};

FS.toLocal = (o, p) => {
  const c = Math.cos(o.a), s = Math.sin(o.a), x = p.x - o.x, y = p.y - o.y;
  return { x: x * c + y * s + o.cx, y: -x * s + y * c + o.cy };
};
