// Pointer input (mouse and touch), the glowing trail, and swipe collision.
// A cut happens when the blade goes in one side of a piece and out the other,
// so holding the pointer on a fruit never scores repeatedly.
FS.slicing = (() => {
  const trail = [], TRAIL_MS = 140;
  let pointer = null, prev = null, stroke = 0;

  function init(canvas, onSegment) {
    const pos = e => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top, t: performance.now() };
    };
    canvas.addEventListener('pointerdown', e => {
      if (pointer !== null) return;
      pointer = e.pointerId; prev = pos(e); stroke++; trail.length = 0; trail.push(prev);
      try { canvas.setPointerCapture(pointer); } catch (err) {}
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== pointer) return;
      const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ev of events.length ? events : [e]) {
        const p = pos(ev);
        if (Math.hypot(p.x - prev.x, p.y - prev.y) < 2) continue;
        trail.push(p); onSegment(prev, p, stroke); prev = p;
      }
    });
    const end = e => { if (e.pointerId === pointer) release(); };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }
  function release() { pointer = null; prev = null; }

  // Returns {a, b} (piece-local cut line) once the blade has crossed the piece.
  function test(o, p0, p1, strokeId) {
    const l0 = FS.toLocal(o, p0), l1 = FS.toLocal(o, p1);
    const hit = FS.segmentInPoly(l0, l1, o.world);
    if (!hit) { o.entry = null; return null; }
    const at = t => ({ x: l0.x + (l1.x - l0.x) * t, y: l0.y + (l1.y - l0.y) * t });
    if (!o.entry || o.entry.stroke !== strokeId) o.entry = Object.assign(at(hit[0]), { stroke: strokeId });
    if (hit[1] >= 1) return null;          // still inside
    const a = o.entry, b = at(hit[1]);
    o.entry = null;
    return Math.hypot(b.x - a.x, b.y - a.y) > o.r * .35 ? { a, b } : null;
  }

  function draw(c) {
    const now = performance.now();
    while (trail.length && now - trail[0].t > TRAIL_MS) trail.shift();
    if (trail.length < 2) return;
    c.lineCap = c.lineJoin = 'round';
    for (const [width, color] of [[26, 'rgba(255,20,55,.22)'], [15, 'rgba(255,40,70,.55)'], [6, '#fff']]) {
      c.strokeStyle = color;
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i];
        c.lineWidth = width * Math.max(.08, 1 - (now - b.t) / TRAIL_MS) * (.35 + .65 * i / trail.length);
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
    }
  }

  return { init, test, draw, release, clear() { trail.length = 0; release(); } };
})();
