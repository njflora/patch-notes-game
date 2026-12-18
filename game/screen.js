// Drawing, keyboard, sound, menus and loading patch files.

const $ = (id) => document.getElementById(id);
const canvas = $("screen");
const realPen = canvas.getContext("2d");
const pen = makePen(realPen);
const ctx = pen.ctx; // everything below draws with this, so an online friend sees it too
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// ---------- Remember small things between visits (fine if the browser says no) ----------

const memory = {
  get(key) { try { return localStorage.getItem("patchnotes." + key) || ""; } catch { return ""; } },
  set(key, value) { try { localStorage.setItem("patchnotes." + key, value); } catch { /* private mode */ } },
};

// ---------- Load patches/001.js, 002.js, ... until there are no more ----------

function loadPatchFile(number) {
  return new Promise((done) => {
    const script = document.createElement("script");
    const fresh = location.protocol.startsWith("http") ? `?t=${Date.now()}` : "";
    script.src = `patches/${threeDigits(number)}.js${fresh}`;
    loadingNumber = number;
    lastPatchError = "";
    script.onload = () => {
      const loaded = PATCHES.some((p) => p.number === number);
      if (!loaded) toast(`Patch ${number} didn't load. ${lastPatchError || "The code has a mistake in it."}`);
      done(true);
    };
    script.onerror = () => done(false);
    document.head.append(script);
  });
}

async function loadAllPatches() {
  let missing = 0, highest = 0;
  for (let n = 1; missing < 3; n++) { // a small gap in the numbers is fine
    if (await loadPatchFile(n)) { highest = n; missing = 0; } else missing += 1;
  }
  return highest;
}

function threeDigits(n) { return String(n).padStart(3, "0"); }

// ---------- Sound: short beeps, no files ----------

let audio = null, muted = memory.get("muted") === "yes";
const SOUNDS = {
  shoot: ["square", 520, 180, 0.07, 0.04], hit: ["sawtooth", 260, 60, 0.18, 0.09],
  win: ["triangle", 330, 880, 0.35, 0.12], pickup: ["triangle", 600, 1200, 0.12, 0.1], boom: ["sawtooth", 120, 30, 0.4, 0.14],
};
function playSound(name) {
  const sound = SOUNDS[name];
  if (muted || !audio || !sound) return;
  const [type, from, to, length, volume] = sound;
  const tone = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
  tone.type = type;
  tone.frequency.setValueAtTime(from, now);
  tone.frequency.exponentialRampToValueAtTime(to, now + length);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + length);
  tone.connect(gain).connect(audio.destination);
  tone.start(now);
  tone.stop(now + length);
}

// ---------- Keyboard ----------

const KEYS = {
  KeyW: [0, "up"], KeyS: [0, "down"], KeyA: [0, "left"], KeyD: [0, "right"], KeyF: [0, "shoot"], KeyG: [0, "ability"],
  ArrowUp: [1, "up"], ArrowDown: [1, "down"], ArrowLeft: [1, "left"], ArrowRight: [1, "right"],
  Slash: [1, "shoot"], Period: [1, "ability"], Enter: [1, "shoot"], ShiftRight: [1, "ability"],
};

function onKey(event, down) {
  if (event.ctrlKey || event.metaKey || event.altKey || /^(INPUT|TEXTAREA)$/.test(event.target.tagName)) return;
  const guest = net.role === "guest" && !paused && !$("workshop").open;
  if (!guest && !playing()) return;
  if (event.code === "Escape" && down) return setPaused(true);
  const key = KEYS[event.code];
  if (!key) return;
  event.preventDefault();
  const [id, button] = key;
  if (guest) net.press(button, down);
  else if (mode === "online") game.players[net.side].input[button] = down;
  else if (!game.players[id].isBot) game.players[id].input[button] = down;
  else if (id === 1) game.players[0].input[button] = down; // against the bot, either set of keys works
}
addEventListener("keydown", (e) => onKey(e, true));
addEventListener("keyup", (e) => onKey(e, false));
addEventListener("blur", () => {
  if (!net.role) { if (playing()) setPaused(true); return; }
  net.release(); // online: let go of every key, but don't stop the match for a quick look at Discord
  if (net.role === "host") Object.assign(game.players[net.side].input, blankInput());
});
document.addEventListener("visibilitychange", () => { if (document.hidden && net.role) setPaused(true); });
for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, wakeAudio);
function wakeAudio() {
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === "suspended") audio.resume();
}

// ---------- Starting and stopping ----------

let game = null, paused = false, mode = "bot", draft = null, highestPatch = 0;
const playing = () => game && !paused && !game.demo && !game.matchOver && !$("workshop").open;

function newGame(nextMode) {
  if (nextMode === "online") return startOnline();
  if (net.role) leaveMatch(true);
  mode = nextMode;
  begin([false, mode === "bot"]);
  canvas.focus({ preventScroll: true });
}

function begin(bots, demo = false) {
  game = new Game({ bots, onSound: demo ? () => {} : gameSound, onPatchError: patchBroke, onMatchEnd: demo ? () => game.startMatch() : matchEnded });
  game.demo = demo;
  paused = net.over = false;
  shownScore = "";
  if (bots[1] && !demo) game.players[1].name = "Bot";
  showCover(demo ? (net.state === "off" ? "startCover" : "netCover") : "");
}

function gameSound(name) {
  playSound(name);
  if (net.role === "host") net.sounds.add(name);
}

function showCover(id) {
  for (const cover of ["startCover", "netCover", "endCover", "pauseCover"]) $(cover).hidden = cover !== id;
}

// "told" means the friend paused or carried on, so there's no need to tell them
function setPaused(on, told = false) {
  if (net.role !== "guest" && (!game || game.demo || game.matchOver)) return;
  paused = on;
  net.release();
  if (net.role !== "guest") for (const p of game.players) Object.assign(p.input, blankInput());
  if (net.role && !told) net.say({ pause: on });
  showCover(on ? "pauseCover" : "");
  if (on) $("resume").focus(); else canvas.focus({ preventScroll: true });
}

function matchEnded(winner, loser) {
  const result = { winner: winner.id, names: game.players.map((p) => p.name), scores: game.players.map((p) => p.score), bot: loser.isBot };
  if (net.role === "host") { net.say({ score: currentScore() }); net.say({ end: result }); net.role = ""; }
  showEnd(result, mode === "online");
}

function showEnd({ winner, names, scores, bot }, online = true) {
  const loser = 1 - winner, iLost = !online || loser === net.side;
  mode = online ? "online" : mode;
  $("endTitle").textContent = `${names[winner]} wins ${scores[winner]} to ${scores[loser]}`;
  $("endText").textContent = bot ? "The bot doesn't have a GitHub account, so you write this one."
    : !online ? `${names[loser]} lost, so ${names[loser]} changes the game. One sentence, anything you like.`
    : iLost ? "You lost, so you change the game. Test your patch, then press Start online match to play it together."
    : `${names[loser]} is writing the patch note. Stay here: the next match opens by itself when they start it.`;
  $("endWrite").hidden = !iLost;
  showCover("endCover");
  showNetBar();
  // late, so mashing Enter doesn't press it
  setTimeout(() => { if (!$("endCover").hidden && !$("workshop").open) $(iLost ? "endWrite" : "endAgain").focus(); }, 900);
}

$("playTwo").onclick = () => newGame("two");
$("playBot").onclick = () => newGame("bot");
$("endAgain").onclick = () => newGame(mode);
$("resume").onclick = () => setPaused(false);
$("quit").onclick = () => { if (net.role) leaveMatch(true); else begin([true, true], true); };
$("pause").onclick = () => setPaused(!paused);
$("mute").onclick = () => { muted = !muted; memory.set("muted", muted ? "yes" : ""); showMute(); };
function showMute() { $("mute").textContent = muted ? "Unmute" : "Mute"; $("mute").setAttribute("aria-pressed", muted); }

// ---------- The patch notes list ----------

function versionName() { return `v0.${highestPatch}${draft ? "+" : ""}`; }

// During a friend's match, show what they are running instead of what's on this computer
function showFriendsPatches({ version, patches }) {
  $("version").textContent = String(version);
  $("count").textContent = `${sideName(1 - net.side)}'s version`;
  $("patchHint").hidden = true;
  $("patchList").replaceChildren(...[...patches].reverse().map((p) => {
    const item = document.createElement("li");
    item.append(line(p.title, "title"), line(p.note), line(`Patch ${p.number} by ${p.by}`, "who"));
    return item;
  }));
  showNetBar();
}

function showPatches() {
  if (net.role === "guest") return;
  const on = PATCHES.filter((p) => p.enabled).length;
  $("version").textContent = versionName();
  $("patchHint").hidden = false;
  $("count").textContent = PATCHES.length ? `${on} of ${PATCHES.length} ${PATCHES.length === 1 ? "patch" : "patches"} switched on` : "No patches yet. This is the plain game.";
  const list = $("patchList");
  list.replaceChildren();
  for (const p of [...PATCHES].reverse()) {
    const item = document.createElement("li");
    item.className = p.enabled ? "" : "off";
    const label = document.createElement("label"), box = document.createElement("input");
    box.type = "checkbox";
    box.checked = p.enabled;
    box.onchange = () => {
      p.enabled = box.checked;
      p.error = "";
      showPatches();
      if (!game || game.demo || (mode === "online" && !net.role)) begin([true, true], true); else newGame(mode);
    };
    label.append(box, p.title);
    item.append(label, line(p.note), line(p === draft ? "Your draft, only on this computer" : `Patch ${p.number} by ${p.by}`, "who"));
    if (p.error) item.append(line(`Switched off because it crashed: ${p.error}`, "broken"));
    list.append(item);
  }
}

function line(words, className = "") {
  const p = document.createElement("p");
  p.textContent = words;
  p.className = className;
  return p;
}

function patchBroke(p) {
  toast(`"${p.title}" crashed, so it has been switched off. ${p.error}`);
  if (p === draft) say("testStatus", `It crashed: ${p.error}. Send that message back to the AI and ask for a fix.`, "bad");
  showPatches();
}

let toastTimer = 0;
function toast(words) {
  $("toast").textContent = words;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, 9000);
}

// ---------- The patch workshop ----------

function nextPatchNumber() { return highestPatch + 1; }

function openWorkshop() {
  if (playing() || net.role === "guest") setPaused(true);
  $("nextNumber").textContent = nextPatchNumber();
  $("workshop").showModal();
  $(($("note").value) ? "code" : "note").focus();
}

function say(id, words, className = "") {
  $(id).textContent = words;
  $(id).className = `status ${className}`;
}

async function copy(words) {
  try { await navigator.clipboard.writeText(words); return true; } catch { /* older browsers, below */ }
  const box = document.createElement("textarea");
  box.value = words;
  $("workshop").append(box);
  box.select();
  const worked = document.execCommand("copy");
  box.remove();
  return worked;
}

// AIs usually wrap code in ``` marks and add a sentence after it. Keep only the code.
function cleanCode(words) {
  const block = words.match(/```[a-z]*\s*\n([\s\S]*?)```/i);
  const code = (block ? block[1] : words).trim();
  // Anything beside patch({ ... }) gets wrapped in { }, so its names can't clash with another patch.
  return (/^(patch\(|\{)/.test(code) && /[)}];?$/.test(code) ? code : `{\n${code}\n}`) + "\n";
}

function projectRepo() {
  if (PROJECT.repo) return PROJECT.repo;
  const owner = location.hostname.match(/^(.+)\.github\.io$/);
  if (!owner) return "";
  const folder = location.pathname.split("/").filter((part) => part && !part.endsWith(".html"))[0];
  return `${owner[1]}/${folder || location.hostname}`;
}

$("openWorkshop").onclick = openWorkshop;
$("endWrite").onclick = () => {
  if (memory.get("sent")) { // the last patch went to GitHub, so start with an empty form
    for (const id of ["note", "code"]) { $(id).value = ""; memory.set(id, ""); }
    for (const id of ["promptStatus", "testStatus", "sendStatus"]) say(id, "");
    memory.set("sent", "");
  }
  openWorkshop();
};
for (const id of ["note", "by", "code"]) {
  $(id).value = memory.get(id);
  $(id).oninput = () => memory.set(id, $(id).value);
}

$("copyPrompt").onclick = async () => {
  const note = $("note").value.trim();
  if (!note) { say("promptStatus", "Write the patch note in step 1 first.", "bad"); return $("note").focus(); }
  const worked = await copy(buildPrompt(note, $("by").value.trim()));
  say("promptStatus", worked ? "Copied. Paste it into a new AI chat." : "Your browser blocked copying. Try Chrome, Edge or Firefox.", worked ? "good" : "bad");
};

$("testPatch").onclick = () => {
  if (!$("code").value.trim()) return say("testStatus", "Paste the AI's code in the box first.", "bad");
  const number = nextPatchNumber();
  const old = PATCHES.findIndex((p) => p === draft);
  if (old >= 0) PATCHES.splice(old, 1);
  draft = null;
  loadingNumber = number;
  lastPatchError = "";
  try {
    new Function("patch", cleanCode($("code").value))(patch);
    draft = PATCHES.find((p) => p.number === number) || null;
    if (!draft) throw new Error("There's no patch({ ... }) in that code.");
  } catch (err) {
    showPatches();
    return say("testStatus", `That didn't work: ${err.message.replace(/\.?$/, ".")} Send that message back to the AI and ask for a fix.`, "bad");
  }
  say("testStatus", "It loaded. If it plays well, go to step 4.", "good");
  showPatches();
  $("workshop").close();
  newGame("bot");
  if (draft && draft.enabled) toast(`Testing "${draft.title}" against the bot. ${net.state === "ready" ? "Press Start online match to try it with your friend." : "Press Write a patch when you're done."}`);
};

$("sendPatch").onclick = async () => {
  if (!draft || !draft.enabled) return say("sendStatus", "Test the patch in step 3 first, so you know it works.", "bad");
  const code = cleanCode($("code").value), file = `patches/${threeDigits(draft.number)}.js`;
  const repo = projectRepo();
  if (!repo) {
    await copy(code);
    return say("sendStatus", `This copy of the game isn't online yet, so it can't find your GitHub project. The code is copied: save it as ${file}.`, "bad");
  }
  const base = `https://github.com/${repo}/new/${PROJECT.branch}?filename=${encodeURIComponent(file)}`;
  const full = `${base}&value=${encodeURIComponent(code)}`;
  const fits = full.length < 7000;
  open(fits ? full : base, "_blank", "noopener");
  memory.set("sent", "yes");
  await copy(code);
  say("sendStatus", fits ? "Opened in a new tab. If the file is empty there, paste: the code is copied." : "Opened in a new tab. This patch is long, so paste the code in: it's copied.", "good");
};

// ---------- Drawing ----------

function fitCanvas() {
  const scale = Math.min(3, (canvas.clientWidth / ARENA.width) * (devicePixelRatio || 1)) || 1;
  const w = Math.round(ARENA.width * scale), h = Math.round(ARENA.height * scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  return [w / ARENA.width, 0, 0, h / ARENA.height, 0, 0];
}

const SIGN = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", sans-serif';

// Things a friend's screen can draw for itself, so they don't need sending stroke by stroke
const SPECIALS = {
  "#floor": drawFloor,
  "#shake": (x, y) => { if (!calm.matches) realPen.translate(x, y); },
};
function special(name, ...args) {
  pen.special(name, ...args);
  pen.quietly(() => SPECIALS[name](...args));
}

function draw() {
  const base = fitCanvas();
  if (net.role === "guest" || net.over) {
    if (net.picture) return repeatStrokes(realPen, base, net.picture, SPECIALS);
    clearPen(realPen, base);
    return drawFloor();
  }
  const sharing = net.wantsPicture();
  pen.start(base, sharing);
  drawGame();
  const strokes = pen.finish();
  if (sharing) sendPicture(strokes);
}

function drawGame() {
  const g = game;
  ctx.save();
  if (g.shakeAmount) special("#shake", (Math.random() - 0.5) * g.shakeAmount, (Math.random() - 0.5) * g.shakeAmount);
  special("#floor");
  patchDraw("drawUnder");
  for (const w of g.walls) drawWall(w);
  for (const t of g.things) drawThing(t);
  for (const b of g.bullets) { ctx.fillStyle = b.color; ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); }
  for (const p of g.players) if (p.alive) drawPlayer(p);
  for (const q of g.particles) { ctx.fillStyle = q.color; ctx.fillRect(q.x, q.y, q.size, q.size); }
  patchDraw("drawOver");
  ctx.textAlign = "center";
  ctx.font = `700 20px ${SIGN}`;
  for (const t of g.texts) { ctx.globalAlpha = Math.min(1, t.life * 2); ctx.fillStyle = t.color; ctx.fillText(t.message, t.x, t.y); }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (g.roundOver && !g.demo) {
    ctx.fillStyle = "#15171A";
    ctx.fillRect(0, ARENA.height / 2 - 42, ARENA.width, 84);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = `700 44px ${SIGN}`;
    ctx.fillText(g.roundMessage, ARENA.width / 2, ARENA.height / 2 + 15);
  }
}

// save/restore around every patch, so one patch's drawing can't mess up another's
function patchDraw(hook) {
  for (const p of PATCHES) {
    if (!p.enabled || !p[hook]) continue;
    ctx.save();
    game.guard(p, () => p[hook](ctx, game));
    ctx.restore();
  }
}

function drawFloor() {
  realPen.fillStyle = "#C7CCD1";
  realPen.fillRect(-40, -40, ARENA.width + 80, ARENA.height + 80);
  for (let x = 0; x <= ARENA.width; x += 20) { realPen.fillStyle = x % 100 ? "#BCC2C8" : "#A4ABB3"; realPen.fillRect(x, 0, 1, ARENA.height); }
  for (let y = 0; y <= ARENA.height; y += 20) { realPen.fillStyle = y % 100 ? "#BCC2C8" : "#A4ABB3"; realPen.fillRect(0, y, ARENA.width, 1); }
}

function drawWall(w) {
  ctx.fillStyle = "#F08A24";
  ctx.fillRect(w.x, w.y, w.w, w.h);
  ctx.strokeStyle = "#15171A";
  ctx.lineWidth = 2;
  ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
  ctx.fillStyle = "#15171A";
  ctx.textAlign = "center";
  ctx.font = `600 13px ${SIGN}`;
  ctx.save();
  ctx.translate(w.x + w.w / 2, w.y + w.h / 2);
  if (w.h > w.w) ctx.rotate(-Math.PI / 2);
  if (Math.max(w.w, w.h) > 70) ctx.fillText(`${Math.round(w.w)} x ${Math.round(w.h)}`, 0, 5);
  ctx.restore();
}

function drawThing(t) {
  ctx.save();
  if (t.draw) game.guard(t.patch, () => t.draw(ctx, t));
  else {
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.arc(t.x, t.y, Math.max(0, t.r), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(p) {
  const r = Math.max(1, p.r);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.facing);
  ctx.fillStyle = "#15171A";
  ctx.fillRect(r * 0.5, -r * 0.28, r * 1.05, r * 0.56);
  ctx.fillStyle = p.flash ? "#fff" : p.color;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.strokeStyle = "#15171A";
  ctx.lineWidth = 2;
  ctx.strokeRect(-r, -r, r * 2, r * 2);
  ctx.restore();

  // Health: squares while they fit, a number after that
  ctx.fillStyle = "#15171A";
  if (p.hp <= 8 && Number.isInteger(p.hp)) {
    for (let i = 0; i < p.hp; i++) ctx.fillRect(p.x - (p.hp * 10 - 3) / 2 + i * 10, p.y - r - 16, 7, 7);
  } else {
    ctx.textAlign = "center";
    ctx.font = `700 15px ${SIGN}`;
    ctx.fillText(Math.ceil(p.hp * 10) / 10, p.x, p.y - r - 10);
  }
}

let shownScore = "";
function currentScore() {
  return {
    names: game.demo ? ["Blue", "Pink"] : game.players.map((p) => p.name),
    scores: game.demo ? [0, 0] : game.players.map((p) => p.score),
    need: Math.min(10, Math.max(1, Math.ceil(game.settings.roundsToWin))),
  };
}

function showScore(score) {
  const now = JSON.stringify(score);
  if (now === shownScore) return;
  shownScore = now;
  if (net.role === "host") net.say({ score });
  score.names.forEach((name, id) => {
    const won = score.scores[id];
    $(`name${id}`).textContent = name;
    $(`wins${id}`).replaceChildren(...Array.from({ length: score.need }, (_, i) => {
      const box = document.createElement("i");
      if (id ? i >= score.need - won : i < won) box.className = "won";
      return box;
    }));
    $(`wins${id}`).setAttribute("aria-label", `${won} rounds won`);
  });
}

// ---------- Main loop: the game always ticks 60 times a second, whatever the monitor does ----------

const TICK = 1 / 60;
let last = 0, owed = 0;
function frame(now) {
  owed += Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  while (owed >= TICK) {
    owed -= TICK;
    if (paused || net.over || net.role === "guest") continue;
    if (net.role === "host") useRemoteButtons();
    game.update(TICK);
  }
  if (net.role === "guest") sendButtons(); else if (!net.over) showScore(currentScore());
  draw();
  requestAnimationFrame(frame);
}

async function startUp() {
  showMute();
  highestPatch = await loadAllPatches();
  showPatches();
  begin([true, true], true);
  requestAnimationFrame(frame);
  resumeOnline();
}
