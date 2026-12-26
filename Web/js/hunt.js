// The rules of the test, without sound or screen, so that Node can check them (tools/test.js).
// Angles are in degrees and grow clockwise, to the right. 0 is where you looked when the test began.
(function (root) {
  const RULES = {
    count: 10,
    hit: 25,        // this close to the ghost counts as found
    turned: 20,     // after this much turning, holding still is an answer
    listen: 8000,   // ms; after this, holding still is an answer also without turning (you think it is in front already)
    sway: 8,        // standing people sway; this much still counts as holding still
    ticks: 3,       // one second still, then a tick each second, and the last one is the answer
    limit: 60000,   // ms for one ghost
    pause: 2500,    // ms between two ghosts
  };

  /** Brings an angle to -180..180. */
  const wrap = a => ((a + 180) % 360 + 360) % 360 - 180;

  /** Ten starting places: every distance on both sides, so that front and back are both tested. */
  function places(random) {
    const all = [50, 80, 110, 140, 170].flatMap(a => [a, -a]).map(a => a + (random() - 0.5) * 16);
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
  }

  class Hunt {
    constructor(random = Math.random) {
      this.places = places(random);
      this.results = [];  // {found, off, late}: off = how far you were from the ghost
      this.ghost = null;  // null between two ghosts
    }

    begin(heading, now) {
      this.ghost = heading + this.places[this.results.length];
      this.from = this.anchor = heading;
      this.began = this.stillSince = now;
      this.moved = false;
      this.ticks = 0;
    }

    /** Where the ghost is as seen from you: 0 in front, 90 right, -90 left. */
    side(heading) { return this.ghost === null ? null : wrap(this.ghost - heading); }

    /** Call it often. Returns what happened: 'ghost', 'tick', 'loose' (you moved while it counted), 'found', 'missed', 'done' or null. */
    update(heading, now) {
      if (this.ghost === null) {
        if (this.results.length === RULES.count) return null;
        if (this.nextAt === undefined) this.nextAt = now;
        if (now < this.nextAt) return null;
        this.begin(heading, now);
        return 'ghost';
      }
      if (now - this.began > RULES.limit) return this.answer(heading, now, true);
      if (Math.abs(heading - this.from) >= RULES.turned || now - this.began > RULES.listen) this.moved = true;
      if (!this.moved || Math.abs(heading - this.anchor) > RULES.sway) {
        const counting = this.ticks > 0;
        this.anchor = heading;
        this.stillSince = now;
        this.ticks = 0;
        return counting ? 'loose' : null;
      }
      const seconds = Math.floor((now - this.stillSince) / 1000);
      if (seconds > RULES.ticks) return this.answer(heading, now, false);
      if (seconds > this.ticks) { this.ticks = seconds; return 'tick'; }
      return null;
    }

    answer(heading, now, late) {
      const off = this.side(heading), found = !late && Math.abs(off) <= RULES.hit;
      this.results.push({ found, off, late });
      this.ghost = null;
      this.nextAt = now + RULES.pause;
      return found ? 'found' : 'missed';
    }

    get done() { return this.results.length === RULES.count; }
    get score() { return this.results.filter(r => r.found).length; }
    /** You stopped with the ghost behind you: front and back were mixed up. */
    get mixedUp() { return this.results.filter(r => !r.late && Math.abs(r.off) > 130).length; }
  }

  /**
   * How far the phone turned around the vertical line between two readings of a browser's deviceorientation event.
   * It works however you hold the phone, also upright against your chest, where "alpha" alone jumps around.
   */
  function turnBetween(before, after) {
    const w = before.w * after.w + before.x * after.x + before.y * after.y + before.z * after.z;
    const z = -after.w * before.z - after.x * before.y + after.y * before.x + after.z * before.w;
    return -wrap(2 * Math.atan2(z, w) * 180 / Math.PI); // the browser counts to the left
  }

  /** The turns alpha, beta, gamma (W3C: around z, then x, then y) as one quaternion. */
  function attitude(alpha, beta, gamma) {
    const h = Math.PI / 360, cz = Math.cos(alpha * h), sz = Math.sin(alpha * h), cx = Math.cos(beta * h), sx = Math.sin(beta * h), cy = Math.cos(gamma * h), sy = Math.sin(gamma * h);
    return { w: cz * cx * cy - sz * sx * sy, x: cz * sx * cy - sz * cx * sy, y: cz * cx * sy + sz * sx * cy, z: sz * cx * cy + cz * sx * sy };
  }

  const all = { RULES, Hunt, wrap, places, turnBetween, attitude };
  if (typeof module !== 'undefined') module.exports = all; else root.Hunting = all;
})(this);
