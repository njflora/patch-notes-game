// Checks every patch by letting two bots play with it. Run it with:  node check.js
// GitHub runs this on every pull request and shows a green tick or a red cross.

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");
const problems = [], warnings = [];

const OFF_LIMITS = /\b(document|window|globalThis|localStorage|sessionStorage|fetch|XMLHttpRequest|WebSocket|eval|Function|setTimeout|setInterval|requestAnimationFrame|import|require|alert|prompt|navigator|location|PATCHES|BASE_SETTINGS)\s*(\(|\.|\[)/;

// Plays a few matches and reports which patches crashed. Runs inside the sandbox.
const PLAY = `(() => {
  const pen = new Proxy(function () {}, { get: (_, key) => key === Symbol.toPrimitive ? () => 0 : pen, set: () => true, apply: () => pen });
  let rounds = 0, matches = 0;
  const g = new Game({ bots: [true, true], onMatchEnd: () => { matches += 1; g.startMatch(); } });
  let lastRound = 1;
  for (let t = 0; t < 60 * 90; t++) {
    g.update(1 / 60);
    if (g.round !== lastRound) { rounds += 1; lastRound = g.round; }
    if (t % 10 === 0) {
      for (const hook of ["drawUnder", "drawOver"]) for (const p of PATCHES) if (p.enabled && p[hook]) g.guard(p, () => p[hook](pen, g));
      for (const thing of g.things) if (thing.draw) g.guard(thing.patch, () => thing.draw(pen, thing));
    }
  }
  return JSON.stringify({ rounds, matches, broken: PATCHES.filter((p) => p.error).map((p) => [p.number, p.error]) });
})()`;

function play(patches, name) {
  const box = vm.createContext({ console: { log() {}, warn() {}, error() {} } });
  vm.runInContext(read("game/settings.js"), box);
  vm.runInContext(read("game/engine.js"), box);
  for (const { number, file, code } of patches) {
    vm.runInContext(`loadingNumber = ${number};`, box);
    try {
      vm.runInContext(code, box, { filename: file, timeout: 2000 });
    } catch (err) {
      return problems.push(`${file}: ${err.message}`);
    }
    if (!vm.runInContext(`PATCHES.some((p) => p.number === ${number})`, box)) return problems.push(`${file}: there is no patch({ ... }) in this file.`);
  }
  let result;
  try {
    result = JSON.parse(vm.runInContext(PLAY, box, { timeout: 30000 }));
  } catch (err) {
    return problems.push(`${name}: ${/timed out/.test(err.message) ? "the game froze. Look for a loop that never ends." : err.message}`);
  }
  for (const [number, error] of result.broken) problems.push(`${name}: patch ${number} crashed while playing. ${error}`);
  if (!result.rounds && !result.broken.length) warnings.push(`${name}: the bots couldn't finish a single round in 90 seconds. Check it's still possible to win.`);
  console.log(`  ${name}: ${result.rounds} rounds played`);
}

const files = fs.readdirSync(path.join(__dirname, "patches")).sort();
const patches = [];
for (const name of files) {
  if (!/^\d{3}\.js$/.test(name) || name === "000.js") { problems.push(`patches/${name}: patch files are named with three digits, like 004.js.`); continue; }
  const file = `patches/${name}`, code = read(file);
  const bare = code.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""').replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const found = bare.match(OFF_LIMITS);
  if (found) problems.push(`${file}: uses "${found[1]}", which patches aren't allowed to touch. See the rules in AGENTS.md.`);
  else if (!/^(patch\([\s\S]*\);?|\{[\s\S]*\})$/.test(bare.trim())) problems.push(`${file}: has code outside patch({ ... }). Wrap the whole file in { } so its names can't clash with another patch.`);
  else patches.push({ number: parseInt(name, 10), file, code });
}
const numbers = patches.map((p) => p.number);
for (let i = 0; i < numbers.length; i++) {
  if (numbers[i] - (numbers[i - 1] || 0) > 3) problems.push(`patches/${files[i]}: too big a jump in the numbers, so the game won't find it. Use the next free number.`);
}

const cheatsheet = vm.runInNewContext(read("game/cheatsheet.js") + "; CHEATSHEET");
if (!read("AGENTS.md").replace(/\r\n/g, "\n").includes(cheatsheet.replace(/\r\n/g, "\n"))) problems.push("AGENTS.md and game/cheatsheet.js don't match any more. Make the cheat sheet the same in both.");

console.log("Playing the plain game, then each patch, then all of them together");
play([], "plain game");
const before = problems.length;
for (const p of patches) play([p], p.file);
if (patches.length > 1 && problems.length === before) play(patches, "all patches together");

for (const w of warnings) console.log(`\nWARNING  ${w}`);
for (const p of problems) console.log(`\nPROBLEM  ${p}`);
console.log(problems.length ? `\n${problems.length} to fix.` : "\nAll good.");
process.exit(problems.length ? 1 : 0);
