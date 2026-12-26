// Scoreboards, pause and game-over panels.
FS.ui = (() => {
  const $ = id => document.getElementById(id);
  const put = (id, v) => { if ($(id).textContent !== String(v)) $(id).textContent = v; };
  const screen = id => ['paused', 'over'].forEach(s => $(s).classList.toggle('show', s === id));

  function hud() {
    const s = FS.score.s;
    put('score', s.score); put('best', s.best);
    put('misses', '✕'.repeat(Math.min(s.missed, 3)) + '○'.repeat(Math.max(0, 3 - s.missed)));
  }
  function over(reason) {
    const s = FS.score.s;
    put('overTitle', reason === 'bomb' ? 'How dare you killed an Animal!!!' : 'Too many misses');
    put('final', s.score); put('newBest', s.newBest ? '★ New high score!' : '');
    $('top').replaceChildren(...s.top.map(v => Object.assign(document.createElement('li'), { textContent: v })));
    screen('over');
  }
  function play() { screen(null); FS.audio.resume(); FS.game.start('classic'); }
  function pause() {
    if (FS.game.state !== 'playing') return;
    FS.game.state = 'paused'; FS.slicing.clear(); screen('paused'); FS.audio.suspend();
  }
  function resume() {
    if (FS.game.state !== 'paused') return;
    screen(null); FS.game.state = 'playing'; FS.audio.resume(); FS.audio.play('resume');
  }
  function labels() {
    put('soundBtn', 'Sound: ' + (FS.audio.set.soundOn ? 'On' : 'Off'));
    put('musicBtn', 'Music: ' + (FS.audio.set.musicOn ? 'On' : 'Off'));
  }
  function toggle(key) { FS.audio.set[key] = !FS.audio.set[key]; FS.audio.apply(); labels(); }

  function init() {
    // browsers only allow sound after the first touch or click
    addEventListener('pointerdown', () => {
      FS.audio.unlock();
      if (FS.game.state === 'playing') FS.audio.startMusic('gameplay_music');
    }, { capture: true });
    addEventListener('keydown', e => {
      if (e.key === 'Escape' || e.key === 'p') FS.game.state === 'paused' ? resume() : pause();
    });
    $('pauseBtn').addEventListener('click', pause);
    $('resumeBtn').addEventListener('click', resume);
    document.querySelectorAll('.restartBtn').forEach(b => b.addEventListener('click', play));
    $('soundBtn').addEventListener('click', () => toggle('soundOn'));
    $('musicBtn').addEventListener('click', () => toggle('musicOn'));
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    FS.game.onHud = hud; FS.game.onOver = over;
    labels();
  }
  return { init, play, pause, resume };
})();
