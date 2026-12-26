(function () {
  const { Hunt, RULES } = Hunting, $ = id => document.getElementById(id);
  const shell = window.DarkSoundShell, ios = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.darkSound;
  let ctx = null, out = null, run = null;

  // --- the phone ---
  function buzz(ms) {
    if (ios) ios.postMessage({ buzz: ms }); else if (navigator.vibrate) navigator.vibrate(ms);
  }
  let lock = null;
  /** Keeps the screen on, and in the apps also starts and stops the motion sensor. */
  async function awake(on) {
    if (shell) return shell.awake(on);
    if (ios) return ios.postMessage({ awake: on });
    if (!on) { if (lock) lock.release(); lock = null; return; }
    try {
      const got = await navigator.wakeLock.request('screen');
      if (run) lock = got; else got.release();
    } catch { /* not possible here: the screen may switch off */ }
  }

  function openSound() {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: also with the silent switch on
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'interactive' });
      out = new DynamicsCompressorNode(ctx, { threshold: -8, ratio: 8 });
      out.connect(ctx.destination);
    }
    return ctx.resume();
  }

  // --- screens ---
  function show(id) {
    for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== id;
    document.body.classList.toggle('night', id === 'dark');
    scrollTo(0, 0);
  }
  const hints = () => document.querySelector('input[name=mode]:checked').value === 'hints';
  function saved() { try { return JSON.parse(localStorage.getItem('dark-sound')) || {}; } catch { return {}; } }
  function home(message = '') {
    const s = saved(), part = (k, name) => s[k] === undefined ? '' : `${name}: ${s[k]} of ${RULES.count}`;
    $('last').textContent = [part('hints', 'Last with hints'), part('pure', 'Last without hints')].filter(Boolean).join(' · ');
    $('message').textContent = message;
    show('home');
  }

  // --- the earphone check ---
  let checking = false;
  async function check() {
    if (checking) return;
    checking = true;
    await openSound();
    for (const [ear, pan] of [['left', -1], ['right', 1]]) {
      $('ears').dataset.now = ear;
      $('heard').textContent = `You should hear this only in your ${ear} ear.`;
      Sound.sign(ctx, out, 'ear', pan);
      await new Promise(r => setTimeout(r, 1700));
    }
    delete $('ears').dataset.now;
    $('heard').textContent = 'Wrong ear? Swap the earphones. Both ears each time? Turn off "mono audio" in the phone settings.';
    checking = false;
  }

  // --- the test ---
  async function start() {
    if (run || checking) return;
    const mine = run = { hunt: new Hunt(), hints: hints() };
    show('dark');
    $('say').textContent = '';
    const sound = openSound(), allowed = Turn.start(); // both must begin inside the tap
    awake(true);
    if (!await allowed) return stop('The test needs to know when you turn. Allow motion for this page, then try again.');
    await sound;
    for (let n = 5; n > 0; n--) {
      if (run !== mine) return;
      $('say').textContent = `Close your eyes. ${n}`;
      Sound.sign(ctx, out, 'count');
      await new Promise(r => setTimeout(r, 1000));
    }
    if (run !== mine) return;
    if (!Turn.sensor && !matchMedia('(any-pointer: fine)').matches) return stop(isSecureContext || window.DARK_SOUND_APP
      ? 'This phone does not say when it turns, so the test cannot work here.'
      : 'Browsers share the phone\'s movement only with https pages. Use the app, or open this page with https.');
    $('say').textContent = Turn.sensor ? '' : 'Turn with the left and right arrow keys.';
    mine.ghost = new Sound.Ghost(ctx, out, mine.hints);
    mine.timer = setInterval(step, 16);
  }

  function step() {
    const now = performance.now(), { hunt, ghost } = run;
    Turn.step(now);
    const news = hunt.update(Turn.heading, now), side = hunt.side(Turn.heading);
    if (side === null) ghost.quiet(); else ghost.at(side);
    if (!news || news === 'ghost') return;
    Sound.sign(ctx, out, news);
    if (news === 'found') buzz(60);
    if (hunt.done) finish();
  }

  function close() {
    if (!run) return;
    clearInterval(run.timer);
    if (run.ghost) run.ghost.quiet();
    run = null;
    Turn.stop();
    awake(false);
    const old = ctx;
    ctx = null; // the last sounds may still ring
    if (old) setTimeout(() => old.close(), 3500);
  }
  function stop(message) { close(); home(message); }

  function finish() {
    const { hunt } = run, how = run.hints;
    setTimeout((c, o) => Sound.sign(c, o, 'done'), 900, ctx, out);
    close();
    try { localStorage.setItem('dark-sound', JSON.stringify({ ...saved(), [how ? 'hints' : 'pure']: hunt.score })); } catch { /* not saved */ }
    const late = hunt.results.filter(r => r.late).length, times = n => n === 1 ? 'once' : `${n} times`;
    $('score').textContent = `${hunt.score} of ${RULES.count}`;
    $('verdict').textContent = hunt.score >= 8 ? 'It works with these earphones.'
      : hunt.score >= 5 ? 'It half works. The sound needs clearer hints.'
      : 'It does not work well enough yet.';
    $('detail').textContent = [
      hunt.mixedUp ? `You mixed up front and back ${times(hunt.mixedUp)}.` : 'You never mixed up front and back.',
      late ? `You ran out of time ${times(late)}.` : '',
      how ? 'This was with hints.' : 'This was without hints.',
      'Only guessing finds 1 or 2.',
    ].filter(Boolean).join(' ');
    $('dots').innerHTML = hunt.results.filter(r => !r.late).map((r, i) => {
      const a = r.off * Math.PI / 180, far = 78 - (i % 5) * 11; // five rings, so that dots do not cover each other
      return `<circle class="${r.found ? 'hit' : 'miss'}" cx="${(100 + far * Math.sin(a)).toFixed(1)}" cy="${(100 - far * Math.cos(a)).toFixed(1)}" r="5"/>`;
    }).join('');
    show('result');
  }

  // Hold a finger (or the mouse, or Escape) to stop. A short touch does nothing, because the phone lies against your chest.
  let holding = 0;
  $('dark').addEventListener('pointerdown', () => { clearTimeout(holding); holding = setTimeout(() => run && stop('You stopped the test.'), 1200); });
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) $('dark').addEventListener(e, () => clearTimeout(holding));
  addEventListener('contextmenu', e => { if (run) e.preventDefault(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && run) stop('You stopped the test.'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && run) stop('The test stopped because you left the page.'); });

  $('check').onclick = check;
  $('start').onclick = $('again').onclick = start;
  $('back').onclick = () => home();
  home();
})();
