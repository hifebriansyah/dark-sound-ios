// Which way you face, in degrees, growing to the right.
// In the apps the phone's own code counts the turning and calls darkSoundTurn(). In a browser we count it here. On a computer the arrow keys turn you.
(function (root) {
  const { attitude, turnBetween } = root.Hunting;
  const Turn = { heading: 0, sensor: false };
  let last = null, key = 0, keyAt = 0;

  root.darkSoundTurn = heading => { Turn.sensor = true; Turn.heading = heading; };

  function moved(e) {
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    const now = attitude(e.alpha, e.beta, e.gamma);
    if (last) Turn.heading += turnBetween(last, now);
    last = now;
    Turn.sensor = true;
  }

  /** Call it from a tap: iPhones ask the person first. False means they said no. */
  Turn.start = async () => {
    Turn.sensor = false;
    last = null;
    key = 0;
    if (root.DARK_SOUND_APP) return true;
    const E = root.DeviceOrientationEvent;
    if (E && E.requestPermission) {
      try { if (await E.requestPermission() !== 'granted') return false; } catch { return false; }
    }
    root.addEventListener('deviceorientation', moved);
    return true;
  };
  Turn.stop = () => { root.removeEventListener('deviceorientation', moved); key = 0; };

  /** For the arrow keys: 70 degrees in a second. */
  Turn.step = now => {
    if (key) Turn.heading += key * 0.07 * Math.min(100, now - keyAt);
    keyAt = now;
  };
  const press = (e, on) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!way) return;
    if (on) key = way; else if (key === way) key = 0;
  };
  root.addEventListener('keydown', e => press(e, true));
  root.addEventListener('keyup', e => press(e, false));
  root.addEventListener('blur', () => { key = 0; });

  root.Turn = Turn;
})(this);
