// The pen: draws on this screen and, during an online match, writes down every stroke so that
// a friend's screen can repeat it. This is why patches work online without knowing about it.

const PEN_QUESTIONS = new Set(["measureText", "getImageData", "createImageData", "getTransform", "getLineDash", "isPointInPath", "isPointInStroke", "getContextAttributes", "isContextLost"]);
const PEN_ALLOWED = new Set(Object.getOwnPropertyNames(CanvasRenderingContext2D.prototype).filter((name) => name !== "constructor" && name !== "canvas"));
const PEN_GRADIENTS = new Set(["createLinearGradient", "createRadialGradient", "createConicGradient"]);

function clearPen(real, base) {
  if (real.reset) real.reset();
  else real.canvas.width = real.canvas.width; // also resets everything
  real.setTransform(...base);
}

function makePen(real) {
  let log = null, base = [1, 0, 0, 1, 0, 0], gradientCount = 0;
  const gradientNumbers = new WeakMap(), methods = {};

  const tidy = (value) => {
    if (typeof value === "number") return Math.round(value * 1000) / 1000;
    if (value && typeof value === "object") {
      if (gradientNumbers.has(value)) return { gradient: gradientNumbers.get(value) };
      if (Array.isArray(value)) return value.map(tidy);
      return undefined; // images and ready-made paths can't be sent
    }
    return value;
  };
  const write = (...entry) => {
    if (!log) return;
    const clean = entry.map(tidy);
    if (!clean.includes(undefined)) log.push(clean);
  };

  function method(name) {
    if (methods[name]) return methods[name];
    if (name === "setTransform" || name === "resetTransform") {
      // Patches think in game pixels, whatever size the screen really is
      methods[name] = (...args) => {
        real.setTransform(...base);
        if (args.length === 6) real.transform(...args);
        write(name, ...args);
      };
    } else if (PEN_GRADIENTS.has(name)) {
      methods[name] = (...args) => {
        const gradient = real[name](...args), number = ++gradientCount;
        gradientNumbers.set(gradient, number);
        write("#gradient", number, name, ...args);
        gradient.addColorStop = (at, color) => {
          CanvasGradient.prototype.addColorStop.call(gradient, at, color);
          write("#stop", number, at, color);
        };
        return gradient;
      };
    } else {
      methods[name] = (...args) => {
        if (!PEN_QUESTIONS.has(name)) write(name, ...args);
        return real[name](...args);
      };
    }
    return methods[name];
  }

  return {
    ctx: new Proxy(real, {
      get: (_, name) => (typeof real[name] === "function" ? method(name) : real[name]),
      set: (_, name, value) => { real[name] = value; write("=", name, value); return true; },
    }),
    start(newBase, recording) { base = newBase; clearPen(real, base); log = recording ? [] : null; },
    finish() { const done = log; log = null; return done; },
    special(name, ...args) { write(name, ...args); },
    quietly(job) { const keep = log; log = null; job(); log = keep; },
  };
}

// Repeats a friend's strokes on this screen.
function repeatStrokes(real, base, log, specials) {
  clearPen(real, base);
  const gradients = {};
  for (const [name, ...args] of log) {
    try {
      if (specials[name]) specials[name](...args);
      else if (name === "#gradient") { if (PEN_GRADIENTS.has(args[1])) gradients[args[0]] = real[args[1]](...args.slice(2)); }
      else if (name === "#stop") gradients[args[0]].addColorStop(args[1], args[2]);
      else if (name === "=") { if (PEN_ALLOWED.has(args[0])) real[args[0]] = args[1] && args[1].gradient ? gradients[args[1].gradient] : args[1]; }
      else if (name === "setTransform" || name === "resetTransform") { real.setTransform(...base); if (args.length === 6) real.transform(...args); }
      else if (PEN_ALLOWED.has(name)) real[name](...args);
    } catch { /* one bad stroke shouldn't lose the rest of the picture */ }
  }
}
