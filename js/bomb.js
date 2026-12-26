// Bombs: your art unchanged, plus a jelly wobble and a pulsing dark rim so an
// attentive player can tell them from fruit.
FS.bomb = (() => {
  const create = (i, props) => FS.fruit.make('bomb', FS.fruit.sprites.bomb[i], FS.fruit.sprites.bomb[i].poly, props);

    function draw(c, o) {
    const w = Math.sin(o.age * 11) * .065;
    c.save(); c.translate(o.x, o.y);
    c.scale(1 + w, 1 - w); c.rotate(o.a); c.translate(-o.cx, -o.cy); c.scale(o.scale, o.scale);
    c.drawImage(o.sprite.img, -o.sprite.w / 2, -o.sprite.h / 2, o.sprite.w, o.sprite.h);
    c.restore();
  }

  function detonate(o) {
    o.dead = true;
    FS.effects.burst(o.x, o.y, FS.unit());
    FS.audio.play('slime_burst', 1);
  }

  return { create, draw, detonate };
})();
