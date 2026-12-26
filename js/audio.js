// Web Audio: separate master/music/effects gains, throttling, variations.
FS.audio = (() => {
  let ctx, master, music, sfx, track = null, sources = [], layerGain, want = null, ready = false;
  const buffers = {}, last = {}, live = {};
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('fs.audio')) || {}; } catch (e) {}
  const set = Object.assign({ master: .9, music: .5, sfx: .9, soundOn: true, musicOn: true }, saved);

  function apply() {
    try { localStorage.setItem('fs.audio', JSON.stringify(set)); } catch (e) {}
    if (!ctx) return;
    master.gain.value = set.master;
    sfx.gain.value = set.soundOn ? set.sfx : 0;
    music.gain.value = set.musicOn ? set.music : 0;
  }

  // Must be called from a user gesture (browser autoplay rules).
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); music = ctx.createGain(); sfx = ctx.createGain();
      music.connect(master); sfx.connect(master); master.connect(ctx.destination);
      apply();
      Promise.all(Object.entries(window.SOUND_DATA || {}).map(([name, s]) => {
        const bytes = Uint8Array.from(atob(s.b), c => c.charCodeAt(0));
        return new Promise(done => ctx.decodeAudioData(bytes.buffer,
          b => { buffers[name] = b; done(); }, done));
      })).then(() => { ready = true; if (want) startMusic(want); });
    }
    if (ctx.state !== 'running') ctx.resume();
  }

  function play(name, vol = 1, rate = 1) {
    if (!ready || !set.soundOn || !buffers[name]) return false;
    const now = ctx.currentTime;
    if (now - (last[name] || 0) < .05 || (live[name] || 0) >= 3) return false;
    last[name] = now; live[name] = (live[name] || 0) + 1;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buffers[name]; src.playbackRate.value = rate; g.gain.value = vol;
    src.connect(g); g.connect(sfx);
    src.onended = () => live[name]--;
    src.start();
    return true;
  }
  const vary = (names, vol) => play(FS.pick(names), vol, FS.rand(.92, 1.1));

  function stopMusic() {
    sources.forEach(s => { try { s.stop(); } catch (e) {} });
    sources = []; track = null;
  }
  function loop(name, out, at) {
    const src = ctx.createBufferSource(), b = buffers[name];
    src.buffer = b; src.loop = true;
    // skip MP3 encoder padding so the loop is seamless
    const d = window.SOUND_DATA[name].d;
    src.loopStart = Math.max(0, (b.duration - d) / 2); src.loopEnd = src.loopStart + d;
    src.connect(out); src.start(at, src.loopStart);
    sources.push(src);
  }
  function startMusic(name) {
    want = name;
    if (!ready || track === name) return;
    stopMusic(); track = name;
    const at = ctx.currentTime + .05;
    loop(name, music, at);
    if (name === 'gameplay_music') {
      layerGain = ctx.createGain(); layerGain.gain.value = 0; layerGain.connect(music);
      loop('gameplay_layer', layerGain, at);
    }
  }
  // 0..1: fades in a percussion layer and speeds the track up slightly
  function intensity(x) {
    if (!ctx || track !== 'gameplay_music') return;
    layerGain.gain.value = Math.max(0, Math.min(1, x * 1.6 - .2));
    sources.forEach(s => s.playbackRate.value = 1 + .1 * x);
  }

  return {
    set, apply, unlock, play, vary, startMusic, stopMusic, intensity,
    suspend: () => ctx && ctx.suspend(), resume: () => ctx && ctx.resume(),
    state: () => ({ ready, track, loaded: Object.keys(buffers).length })
  };
})();
