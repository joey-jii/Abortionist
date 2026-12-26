// Points per fruit: 1st slice 5, then 8, 10, 15, 20, and +5 for each after that.
// All pieces of one fruit share the same slice counter.
FS.score = (() => {
  const TABLE = [5, 8, 10, 15, 20];
  const points = n => n <= TABLE.length ? TABLE[n - 1] : 20 + (n - TABLE.length) * 5;
  const s = { score: 0, best: 0, missed: 0, newBest: false, top: [] };

  const readTop = () => { try { return JSON.parse(localStorage.getItem('fs.top')) || []; } catch (e) { return []; } };
  const readBest = () => { try { return +localStorage.getItem('fs.high') || 0; } catch (e) { return 0; } };

  function reset() {
    Object.assign(s, { score: 0, best: readBest(), missed: 0, newBest: false, top: readTop() });
  }
  function cut(fruit, x, y, stroke, time) {
    // one swipe through several pieces of the same fruit counts as one slice
    if (fruit.stroke === stroke && time - fruit.time < .2) return;
    fruit.stroke = stroke; fruit.time = time;
    const p = points(++fruit.cuts);
    s.score += p;
    FS.effects.text('+' + p, x, y, Math.min(44, 24 + fruit.cuts * 3));
    if (s.score <= s.best) return;
    if (!s.newBest && s.best > 0) FS.audio.play('high_score', .8);
    s.newBest = true; s.best = s.score;
    try { localStorage.setItem('fs.high', s.best); } catch (e) {}
  }
  // adds the finished game to the top five
  function finish() {
    if (s.score) s.top = readTop().concat(s.score).sort((a, b) => b - a).slice(0, 5);
    try { localStorage.setItem('fs.top', JSON.stringify(s.top)); } catch (e) {}
  }
  return { s, points, reset, cut, finish };
})();
