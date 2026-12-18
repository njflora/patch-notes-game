// The rules of the game. No drawing and no keyboard code in here: see screen.js for that.
// Patches never need to edit this file. They plug into it through patch({ ... }).

const ARENA = { width: 960, height: 600 };

const WALLS = [
  { x: 250, y: 120, w: 40, h: 140 },
  { x: 670, y: 340, w: 40, h: 140 },
  { x: 430, y: 280, w: 100, h: 40 },
  { x: 250, y: 420, w: 120, h: 40 },
  { x: 590, y: 140, w: 120, h: 40 },
];

const LIMITS = { bullets: 400, things: 300, particles: 500, texts: 40 };

const HOOKS = [
  "matchStart", "roundStart", "update", "shoot", "bulletHitWall",
  "playerHit", "ability", "drawUnder", "drawOver",
];

// ---------- Loading patches ----------

const PATCHES = [];
let loadingNumber = null; // set by whoever is loading a patch file
let lastPatchError = "";

function patch(definition) {
  lastPatchError = "";
  const problem = checkPatch(definition);
  if (problem) {
    lastPatchError = problem;
    throw new Error(problem);
  }
  const number = loadingNumber;
  const old = PATCHES.findIndex((p) => p.number === number);
  if (old >= 0) PATCHES.splice(old, 1);
  PATCHES.push({ number, enabled: true, error: "", ...definition });
  PATCHES.sort((a, b) => a.number - b.number);
}

function checkPatch(d) {
  if (!d || typeof d !== "object") return "patch( ) needs a { ... } block inside it.";
  for (const field of ["title", "by", "note"]) {
    if (typeof d[field] !== "string" || !d[field].trim()) return `The patch is missing its "${field}".`;
  }
  const allowed = ["title", "by", "note", "settings", ...HOOKS];
  for (const key of Object.keys(d)) {
    if (!allowed.includes(key)) return `"${key}" isn't something a patch can use. Allowed: ${allowed.join(", ")}.`;
    if (HOOKS.includes(key) && typeof d[key] !== "function") return `"${key}" should be a function.`;
  }
  for (const key of Object.keys(d.settings || {})) {
    if (!(key in BASE_SETTINGS)) return `There is no setting called "${key}". Choose from: ${Object.keys(BASE_SETTINGS).join(", ")}.`;
  }
  return "";
}

// ---------- The game itself ----------

class Game {
  constructor({ bots = [false, false], onSound = () => {}, onPatchError = () => {}, onMatchEnd = () => {} } = {}) {
    this.width = ARENA.width;
    this.height = ARENA.height;
    this.onSound = onSound;
    this.onPatchError = onPatchError;
    this.onMatchEnd = onMatchEnd;
    this.currentPatch = null;
    this.players = [
      { id: 0, name: "Blue", baseColor: "#2443E0", isBot: bots[0], score: 0 },
      { id: 1, name: "Pink", baseColor: "#C4126B", isBot: bots[1], score: 0 },
    ];
    for (const p of this.players) p.input = blankInput();
    this.startMatch();
  }

  startMatch() {
    this.round = 0;
    this.matchOver = false;
    this.winner = null;
    for (const p of this.players) p.score = 0;
    this.buildSettings();
    this.resetRound();
    this.run("matchStart");
    this.startRound(true);
  }

  // Base numbers first, then each patch changes them in order.
  buildSettings() {
    const s = { ...BASE_SETTINGS };
    for (const p of PATCHES) {
      if (!p.enabled || !p.settings) continue;
      const before = { ...s };
      try {
        for (const [key, value] of Object.entries(p.settings)) {
          s[key] = typeof value === "function" ? value(s[key]) : value;
          if (!Number.isFinite(s[key])) throw new Error(`setting "${key}" is not a number`);
        }
      } catch (err) {
        Object.assign(s, before);
        this.patchFailed(p, err);
      }
    }
    this.settings = s;
  }

  resetRound() {
    const s = this.settings;
    this.time = 0;
    this.roundOver = 0;
    this.shakeAmount = 0;
    this.bullets = [];
    this.things = [];
    this.particles = [];
    this.texts = [];
    this.walls = WALLS.map((w) => ({ ...w }));
    const starts = [{ x: 90, y: this.height / 2, facing: 0 }, { x: this.width - 90, y: this.height / 2, facing: Math.PI }];
    this.players.forEach((p, i) => {
      Object.assign(p, starts[i], {
        color: p.baseColor, r: s.playerSize, speed: s.playerSpeed, hp: s.playerHealth,
        pushX: 0, pushY: 0, shootWait: 0, abilityWait: 0, flash: 0, alive: true,
        bot: { turn: 0, x: 0, y: 0 },
      });
    });
  }

  startRound(already = false) {
    if (!already) this.resetRound();
    this.round += 1;
    this.run("roundStart");
  }

  // Runs one hook on every switched-on patch. A patch that crashes is switched off, not the game.
  run(hook, ...args) {
    const results = [];
    for (const p of PATCHES) {
      if (!p.enabled || !p[hook]) continue;
      results.push(this.guard(p, () => p[hook](...(hook.startsWith("draw") ? args : [this, ...args]))));
    }
    return results;
  }

  guard(p, job) {
    const before = this.currentPatch;
    this.currentPatch = p;
    try {
      return job();
    } catch (err) {
      this.patchFailed(p, err);
    } finally {
      this.currentPatch = before;
    }
  }

  patchFailed(p, err) {
    if (!p) throw err;
    p.enabled = false;
    p.error = String((err && err.message) || err);
    this.onPatchError(p);
  }

  // ---------- Helpers patches can use ----------

  rand(min, max) { return min + Math.random() * (max - min); }
  pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  enemyOf(player) { return this.players[1 - player.id]; }
  sound(name) { this.onSound(name); }
  shake(amount) { this.shakeAmount = Math.min(30, Math.max(this.shakeAmount, amount)); }

  push(player, x, y) {
    player.pushX += x;
    player.pushY += y;
  }

  text(x, y, message, color = "#15171A") {
    if (this.texts.length < LIMITS.texts) this.texts.push({ x, y, message: String(message), color, life: 1 });
  }

  burst(x, y, color, count = 12) {
    for (let i = 0; i < count && this.particles.length < LIMITS.particles; i++) {
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 220;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: 2 + Math.random() * 4, life: 0.5 });
    }
  }

  inWall(x, y, r = 0) {
    if (x < r || y < r || x > this.width - r || y > this.height - r) return true;
    return this.walls.some((w) => x + r > w.x && x - r < w.x + w.w && y + r > w.y && y - r < w.y + w.h);
  }

  freeSpot(r = 20) {
    for (let i = 0; i < 200; i++) {
      const spot = { x: this.rand(r, this.width - r), y: this.rand(r, this.height - r) };
      if (!this.inWall(spot.x, spot.y, r)) return spot;
    }
    return { x: this.width / 2, y: 60 };
  }

  fire(player, angle = player.facing, extra = {}) {
    if (this.bullets.length >= LIMITS.bullets) return null;
    const s = this.settings;
    const speed = extra.speed ?? s.bulletSpeed;
    const bullet = {
      x: player.x + Math.cos(angle) * player.r, y: player.y + Math.sin(angle) * player.r,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      r: s.bulletSize, damage: s.bulletDamage, life: s.bulletLife,
      color: player.color, owner: player, hitsOwner: false, ...extra,
    };
    this.bullets.push(bullet);
    return bullet;
  }

  spawn(thing) {
    if (this.things.length >= LIMITS.things) return null;
    const made = { x: 0, y: 0, r: 12, color: "#15171A", life: Infinity, ...thing, patch: this.currentPatch };
    this.things.push(made);
    return made;
  }

  hurt(player, amount = 1) {
    if (!player.alive || this.roundOver) return;
    player.hp -= amount;
    player.flash = 0.15;
    this.shake(8);
    this.burst(player.x, player.y, player.color, 14);
    this.sound("hit");
    if (player.hp <= 0) {
      player.hp = 0;
      player.alive = false;
      this.burst(player.x, player.y, player.color, 40);
    }
  }

  // ---------- One tick of the game ----------

  update(dt) {
    this.time += dt;
    this.updateEffects(dt);
    if (this.matchOver) return;

    if (this.roundOver) {
      this.roundOver -= dt;
      if (this.roundOver <= 0) {
        this.roundOver = 0;
        if (this.winner) {
          this.matchOver = true;
          this.onMatchEnd(this.winner, this.enemyOf(this.winner));
        } else this.startRound();
      }
      return;
    }

    for (const p of this.players) {
      if (p.isBot) this.think(p, dt);
      this.movePlayer(p, dt);
      this.useButtons(p, dt);
    }
    this.moveBullets(dt);
    this.updateThings(dt);
    this.run("update", dt);
    this.checkRound();
  }

  movePlayer(p, dt) {
    const i = p.input;
    let dx = (i.right ? 1 : 0) - (i.left ? 1 : 0), dy = (i.down ? 1 : 0) - (i.up ? 1 : 0);
    if (dx || dy) {
      const length = Math.hypot(dx, dy);
      dx /= length; dy /= length;
      p.facing = Math.atan2(dy, dx);
    }
    const totalX = (dx * p.speed + p.pushX) * dt, totalY = (dy * p.speed + p.pushY) * dt;
    // Small steps, so a very fast player can't jump through a wall.
    const steps = Math.min(60, Math.max(1, Math.ceil(Math.hypot(totalX, totalY) / 6)));
    for (let n = 0; n < steps; n++) {
      p.x += totalX / steps;
      p.y += totalY / steps;
      this.keepOutOfWalls(p);
    }
    const fade = Math.exp(-6 * dt);
    p.pushX *= fade; p.pushY *= fade;
    if (![p.x, p.y, p.pushX, p.pushY].every(Number.isFinite)) {
      Object.assign(p, this.freeSpot(30), { pushX: 0, pushY: 0 });
    }
  }

  keepOutOfWalls(p) {
    for (const w of this.walls) {
      const nearX = Math.max(w.x, Math.min(p.x, w.x + w.w)), nearY = Math.max(w.y, Math.min(p.y, w.y + w.h));
      const dx = p.x - nearX, dy = p.y - nearY, d = Math.hypot(dx, dy);
      if (d >= p.r) continue;
      if (d > 0) {
        p.x = nearX + (dx / d) * p.r; p.y = nearY + (dy / d) * p.r;
      } else { // centre is inside the wall: leave by the closest side
        const sides = [[p.x - w.x, -1, 0], [w.x + w.w - p.x, 1, 0], [p.y - w.y, 0, -1], [w.y + w.h - p.y, 0, 1]];
        const [gap, sx, sy] = sides.sort((a, b) => a[0] - b[0])[0];
        p.x += sx * (gap + p.r); p.y += sy * (gap + p.r);
      }
    }
    p.x = Math.max(p.r, Math.min(this.width - p.r, p.x));
    p.y = Math.max(p.r, Math.min(this.height - p.r, p.y));
  }

  useButtons(p, dt) {
    p.shootWait -= dt; p.abilityWait -= dt;
    if (p.input.shoot && p.shootWait <= 0) {
      p.shootWait = this.settings.shootDelay;
      const bullet = this.fire(p);
      if (bullet) {
        this.sound("shoot");
        this.run("shoot", p, bullet);
      }
    }
    if (p.input.ability && p.abilityWait <= 0 && this.hasAbility()) {
      p.abilityWait = this.settings.abilityDelay;
      this.run("ability", p);
    }
  }

  hasAbility() { return PATCHES.some((p) => p.enabled && p.ability); }

  moveBullets(dt) {
    for (const b of [...this.bullets]) {
      b.life -= dt;
      const steps = Math.min(60, Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 6)));
      for (let n = 0; n < steps && b.life > 0; n++) {
        const oldX = b.x, oldY = b.y;
        b.x += (b.vx * dt) / steps;
        b.y += (b.vy * dt) / steps;
        const side = this.wallSide(b, oldX, oldY);
        if (side) {
          const kept = this.run("bulletHitWall", b, side).some((answer) => answer === true);
          if (!kept) {
            b.life = 0;
            this.burst(oldX, oldY, b.color, 4);
            break;
          }
          b.x = oldX; b.y = oldY;
        }
        const target = this.players.find((p) => p.alive && (p !== b.owner || b.hitsOwner) && this.distance(p, b) < p.r + b.r);
        if (target) {
          b.life = 0;
          const blocked = this.run("playerHit", target, b).some((answer) => answer === false);
          if (!blocked) this.hurt(target, b.damage);
        }
      }
      if (![b.x, b.y, b.vx, b.vy].every(Number.isFinite)) b.life = 0;
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
  }

  // Which way the wall that was just hit is facing: x is -1 or 1 for its left/right side, y for top/bottom.
  wallSide(b, oldX, oldY) {
    if (b.x < 0) return { x: 1, y: 0 };
    if (b.x > this.width) return { x: -1, y: 0 };
    if (b.y < 0) return { x: 0, y: 1 };
    if (b.y > this.height) return { x: 0, y: -1 };
    for (const w of this.walls) {
      if (b.x <= w.x || b.x >= w.x + w.w || b.y <= w.y || b.y >= w.y + w.h) continue;
      if (oldX <= w.x) return { x: -1, y: 0 };
      if (oldX >= w.x + w.w) return { x: 1, y: 0 };
      if (oldY <= w.y) return { x: 0, y: -1 };
      return { x: 0, y: 1 };
    }
    return null;
  }

  updateThings(dt) {
    for (const t of [...this.things]) {
      t.life -= dt;
      if (t.patch && !t.patch.enabled) t.life = 0;
      if (t.life <= 0) continue;
      this.guard(t.patch, () => {
        if (t.update) t.update(t, this, dt);
        if (t.touch) for (const p of this.players) if (t.life > 0 && p.alive && this.distance(p, t) < p.r + t.r) t.touch(p, t, this);
      });
    }
    this.things = this.things.filter((t) => t.life > 0);
  }

  updateEffects(dt) {
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 40);
    for (const p of this.players) p.flash = Math.max(0, p.flash - dt);
    for (const q of this.particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    for (const t of this.texts) { t.y -= 40 * dt; t.life -= dt; }
    this.particles = this.particles.filter((q) => q.life > 0);
    this.texts = this.texts.filter((t) => t.life > 0);
  }

  checkRound() {
    const standing = this.players.filter((p) => p.alive);
    if (standing.length === 2) return;
    this.roundOver = 1.4;
    if (standing.length === 1) {
      const p = standing[0];
      p.score += 1;
      this.roundMessage = `${p.name} wins the round`;
      if (p.score >= this.settings.roundsToWin) this.winner = p;
    } else this.roundMessage = "Both down. Nobody scores";
    this.sound("win");
  }

  // ---------- A simple bot: wander, line up, shoot ----------

  think(p, dt) {
    const enemy = this.enemyOf(p), i = p.input, bot = p.bot;
    Object.assign(i, blankInput());
    const dx = enemy.x - p.x, dy = enemy.y - p.y, gap = p.r + enemy.r;
    const straight = Math.abs(dx) < gap || Math.abs(dy) < gap;
    const diagonal = Math.abs(Math.abs(dx) - Math.abs(dy)) < gap;
    const canSee = this.clearPath(p, enemy);
    bot.turn -= dt;
    if (bot.turn <= 0) {
      bot.turn = this.rand(0.25, 0.7);
      const keenness = canSee ? 0.45 : 0.6;
      bot.x = Math.random() < keenness ? Math.sign(dx) : this.pick([-1, 0, 1]);
      bot.y = Math.random() < keenness ? Math.sign(dy) : this.pick([-1, 0, 1]);
    }
    let x = bot.x, y = bot.y;
    if (canSee && (straight || diagonal) && p.shootWait <= 0.08) {
      x = Math.abs(dx) < gap && !diagonal ? 0 : Math.sign(dx);
      y = Math.abs(dy) < gap && !diagonal ? 0 : Math.sign(dy);
      if (p.shootWait <= 0) i.shoot = Math.random() < 0.35;
    }
    i.left = x < 0; i.right = x > 0; i.up = y < 0; i.down = y > 0;
    i.ability = Math.random() < 0.02;
  }

  clearPath(a, b) {
    for (let n = 1; n < 24; n++) if (this.inWall(a.x + ((b.x - a.x) * n) / 24, a.y + ((b.y - a.y) * n) / 24)) return false;
    return true;
  }
}

function blankInput() {
  return { up: false, down: false, left: false, right: false, shoot: false, ability: false };
}
