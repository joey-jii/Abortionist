// Canvas inside #gameArea (transparent, so the chopping board shows) and frame loop.
(() => {
  const area = document.getElementById('gameArea'), canvas = document.getElementById('game');
  const c = canvas.getContext('2d');
  let last = performance.now();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const oldW = FS.W, oldH = FS.H;
    FS.W = area.clientWidth; FS.H = area.clientHeight;
    canvas.width = FS.W * dpr; canvas.height = FS.H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const o of FS.game.pieces) { o.x *= FS.W / oldW; o.y *= FS.H / oldH; }
  }

  function frame(now) {
    const dt = Math.min(.033, (now - last) / 1000); last = now;
    FS.game.update(dt);
    c.clearRect(0, 0, FS.W, FS.H);
    const off = FS.effects.offset();
    c.save(); c.translate(off.x, off.y);
    FS.effects.drawBack(c);
    for (const o of FS.game.pieces) if (!o.dead) (o.kind === 'bomb' ? FS.bomb : FS.fruit).draw(c, o);
    FS.effects.drawFront(c);
    c.restore();
    FS.slicing.draw(c);
    if (FS.effects.flash() > 0) {
      c.fillStyle = `rgba(110,0,22,${FS.effects.flash() * .6})`;
      c.fillRect(0, 0, FS.W, FS.H);
    }
    requestAnimationFrame(frame);
  }

  resize();
  addEventListener('resize', resize);
  FS.slicing.init(canvas, FS.game.segment);
  FS.ui.init();
  FS.fruit.load().then(() => { FS.ready = true; FS.ui.play(); });
  requestAnimationFrame(frame);
})();
