// Online play. Two browsers connect straight to each other.
//
// Whoever presses Start runs the whole match on their computer, with their patches (drafts too).
// They send the picture, score and sounds. The friend sends back which buttons they are pressing.
// A free public server introduces the two browsers. After that it isn't involved in the match.

const ROOM_LETTERS = "BCDFGHJKMNPQRTVWXY346789"; // nothing that looks like something else
const BUTTONS = ["up", "down", "left", "right", "shoot", "ability"];

const net = {
  state: "off",       // off, setup, waiting (room open), joining, ready (connected)
  side: 0,            // 0 = Blue, made the room. 1 = Pink, joined it
  role: "",           // during a match: "host" runs it, "guest" plays along
  asking: false,
  over: false,        // the guest is looking at the end of a match
  friend: "",
  ping: 0,
  peer: null, link: null, fast: null, code: "", timer: 0, tries: 0, lastHeard: 0,

  // What the guest is pressing
  held: 0, tapped: 0, inputNumber: 0,
  // What the host has heard from the guest
  remote: 0, remoteTaps: 0, remoteNumber: 0, remoteTime: 0,
  // Pictures
  frameNumber: 0, shownNumber: 0, picture: null, frameTime: 0, sounds: new Set(),
};

const visit = {
  get(key) { try { return sessionStorage.getItem("patchnotes." + key) || ""; } catch { return ""; } },
  set(key, value) { try { sessionStorage.setItem("patchnotes." + key, value); } catch { /* private mode */ } },
};
const visitor = visit.get("visitor") || Math.random().toString(36).slice(2);
visit.set("visitor", visitor);

const myName = () => memory.get("by").trim().slice(0, 16);
const sideName = (side) => (side === net.side ? myName() : net.friend) || ["Blue", "Pink"][side];
const peerName = (code) => `patch-notes-game-${code}`;

// ---------- Making and joining a room ----------

function newPeer(name) {
  return new Peer(name, { debug: 0, ...PROJECT.network });
}

function createRoom(code) {
  net.side = 0;
  net.code = code || Array.from({ length: 5 }, () => ROOM_LETTERS[Math.floor(Math.random() * ROOM_LETTERS.length)]).join("");
  visit.set("room", `0${net.code}`);
  setNet("joining", "Opening your room...");
  openPeer(peerName(net.code), () => setNet("waiting"));
  net.peer.on("connection", (link) => {
    const theirs = link.metadata && link.metadata.visitor;
    if (net.link && net.link.open && net.linkVisitor !== theirs) { // someone else is already here
      link.on("open", () => { link.send({ full: true }); setTimeout(() => link.close(), 500); });
      return;
    }
    useLink(link, theirs);
  });
}

function joinRoom(code) {
  net.side = 1;
  net.code = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (net.code.length !== 5) return setNet("setup", "Room codes have five letters or numbers. Check it and try again.");
  visit.set("room", `1${net.code}`);
  setNet("joining", `Looking for room ${net.code}...`);
  openPeer(undefined, () => useLink(net.peer.connect(peerName(net.code), { reliable: true, serialization: "json", metadata: { visitor } })));
}

function openPeer(name, ready) {
  closePeer();
  if (typeof Peer === "undefined") return setNet("setup", "Part of the game is missing: game/vendor/peerjs.min.js. Download the project again.");
  const peer = net.peer = newPeer(name);
  peer.on("open", () => { if (peer === net.peer && net.state !== "ready" && !net.link) ready(); });
  peer.on("disconnected", () => setTimeout(() => { if (peer === net.peer && !peer.destroyed) peer.reconnect(); }, 2000));
  peer.on("error", (err) => {
    if (peer !== net.peer) return;
    if (err.type === "unavailable-id" || err.type === "peer-unavailable") {
      net.link = null;
      const waiting = net.side ? `Room ${net.code} isn't open yet. Waiting for your friend to open the game.` : "Opening your room again...";
      return retry(waiting, net.side ? `Couldn't find room ${net.code}. Check the code with your friend.` : "Your old room is still closing. Create a new one.");
    }
    if (net.state === "ready") return; // the match itself doesn't need the server
    if (err.type === "browser-incompatible") return stopNet("This browser can't do online play. Try Chrome, Edge or Firefox.");
    retry("Can't reach the connection server. Trying again...", "Can't reach the connection server. Check your internet, then try again in a few minutes.");
  });
}

function retry(message, giveUp) {
  clearTimeout(net.timer);
  if (++net.tries > 20) return stopNet(giveUp);
  setNet("joining", message);
  net.timer = setTimeout(() => (net.side ? joinRoom(net.code) : createRoom(net.code)), 3000);
}

function useLink(link, theirVisitor) {
  const old = net.link;
  net.link = link;
  net.linkVisitor = theirVisitor;
  if (old && old !== link) old.close();
  clearTimeout(net.timer);
  net.timer = setTimeout(() => {
    if (link === net.link && !link.open) cantConnect();
  }, 15000);

  link.on("open", () => {
    if (link !== net.link) return;
    clearTimeout(net.timer);
    net.tries = 0;
    net.lastHeard = performance.now();
    // A second, faster lane for pictures and buttons: late ones are dropped, not waited for
    net.fast = link.peerConnection.createDataChannel("fast", { negotiated: true, id: 20, ordered: false, maxRetransmits: 0 });
    net.fast.binaryType = "arraybuffer";
    net.fast.onmessage = (event) => (typeof event.data === "string" ? hearButtons(event.data) : hearPicture(event.data));
    net.say({ hello: myName() });
  });
  link.on("data", (message) => { if (link === net.link) { net.lastHeard = performance.now(); hear(message); } });
  link.on("close", () => { if (link === net.link) lostFriend(); });
  link.on("error", () => { if (link === net.link && !link.open) cantConnect(); });
}

function cantConnect() {
  const tip = "Found the room, but the two networks wouldn't connect. Swap who creates the room, turn off any VPN, or try a phone hotspot.";
  if (net.side) return stopNet(tip);
  net.link = null;
  setNet("waiting");
  toast(tip);
}

function lostFriend() {
  const name = net.friend || "Your friend";
  net.link = net.fast = null;
  leaveMatch(false);
  toast(net.side ? `${name} disconnected. Trying to get back into the room.` : `${name} disconnected. The room is still open, so they can come back.`);
  net.tries = 0;
  if (net.side) retry("Trying to get back in...", "Couldn't get back in. Ask your friend if their room is still open.");
  else setNet("waiting");
}

function closePeer() {
  clearTimeout(net.timer);
  const peer = net.peer;
  net.peer = net.link = net.fast = null;
  if (peer) { peer.disconnect(); setTimeout(() => peer.destroy(), 300); } // time for a last message to leave
}

function stopNet(message = "") {
  leaveMatch(true);
  net.say({ bye: true });
  closePeer();
  net.tries = 0;
  net.friend = "";
  visit.set("room", "");
  setNet("setup", message);
}

addEventListener("pagehide", () => { if (net.peer) net.peer.destroy(); });

// Checks the friend is still there, and how long messages take
setInterval(() => {
  if (net.state !== "ready" || !net.link) return;
  if (performance.now() - net.lastHeard > 12000) return net.link.close();
  net.say({ ping: performance.now() });
}, 1000);

// ---------- Messages ----------

net.say = (message) => { if (net.link && net.link.open) net.link.send(message); };

function hear(m) {
  if (!m || typeof m !== "object") return;
  if (m.full) return stopNet("That room already has two players.");
  if (m.bye && net.side) { leaveMatch(false); const name = net.friend || "Your friend"; return stopNet(`${name} closed the room.`); }
  if ("hello" in m) { net.friend = String(m.hello || "").slice(0, 16); if (net.state !== "ready") toast(`${net.friend || "Your friend"} is here.`); setNet("ready"); if (m.hello !== undefined && !m.reply) net.say({ hello: myName(), reply: true }); }
  if (m.ping) net.say({ pong: m.ping });
  if (m.pong) { net.ping = Math.round(performance.now() - m.pong); showNetBar(); }
  if (m.start) friendStarts(m.start);
  if (m.ready && net.asking) { net.asking = false; hostMatch(); }
  if (m.busy && net.asking) { net.asking = false; toast(`${sideName(1 - net.side)} is busy in the game right now. Try again in a moment.`); }
  if ("pause" in m && net.role) {
    if (!m.pause && document.hidden) net.say({ pause: true }); // not looking at the game yet
    else setPaused(Boolean(m.pause), true);
  }
  if (m.stop && net.role) { leaveMatch(false); toast(`${sideName(1 - net.side)} left the match.`); }
  if (net.role === "guest") {
    if (m.score) showScore(m.score);
    if (Array.isArray(m.sounds)) m.sounds.forEach(playSound);
    if (m.end) { net.role = ""; net.over = true; showPatches(); showEnd(m.end); }
  }
}

// ---------- Starting and ending a match ----------

function startOnline() {
  if (net.state !== "ready" || net.asking) return;
  net.asking = true;
  setTimeout(() => { net.asking = false; }, 4000);
  net.say({
    start: {
      version: versionName(),
      patches: PATCHES.filter((p) => p.enabled).map((p) => ({ title: p.title, note: p.note, by: p.by, number: p.number })),
    },
  });
}

function friendStarts(info) {
  if (net.asking && net.side === 0) return; // both pressed Start: Blue goes first
  net.asking = false;
  const busy = $("workshop").open || (net.role !== "guest" && playing()) || (paused && !game.demo);
  if (busy) {
    toast(`${sideName(1 - net.side)} wants to start a match. Finish what you're doing, then press Start online match.`);
    return net.say({ busy: true });
  }
  begin([true, true], true);
  net.role = "guest";
  net.picture = null;
  net.shownNumber = 0;
  net.held = net.tapped = 0;
  showCover("");
  showFriendsPatches(info);
  canvas.focus({ preventScroll: true });
  toast(`You are ${["Blue", "Pink"][net.side]}. Either set of keys works.`);
  net.say({ ready: true });
}

function hostMatch() {
  net.role = "host";
  net.remote = net.remoteTaps = 0;
  net.remoteTime = performance.now();
  mode = "online";
  begin([false, false]);
  for (const p of game.players) p.name = sideName(p.id);
  toast(`You are ${["Blue", "Pink"][net.side]}. Either set of keys works.`);
  canvas.focus({ preventScroll: true });
}

function leaveMatch(tell) {
  if (!net.role) return;
  if (tell) net.say({ stop: true });
  net.role = "";
  mode = "bot";
  showPatches();
  begin([true, true], true);
}

// ---------- Buttons: guest to host ----------

net.press = (button, down) => {
  const bit = 1 << BUTTONS.indexOf(button);
  if (down) { net.held |= bit; net.tapped |= bit; } else net.held &= ~bit;
};
net.release = () => { net.held = net.tapped = 0; };

function sendButtons() {
  if (!net.fast || net.fast.readyState !== "open") return;
  net.fast.send(`${++net.inputNumber},${net.held | net.tapped}`);
  net.tapped = 0;
}

function hearButtons(words) {
  const [number, bits] = words.split(",").map(Number);
  if (net.role !== "host" || !Number.isInteger(bits)) return;
  // Old news arriving late is ignored. A much lower number means the friend refreshed and started again.
  if (number <= net.remoteNumber && net.remoteNumber - number < 600) return;
  net.remoteNumber = number;
  net.remote = bits;
  net.remoteTaps |= bits;
  net.remoteTime = performance.now();
}

function useRemoteButtons() {
  const silent = performance.now() - net.remoteTime > 700;
  const bits = silent ? 0 : net.remoteTaps;
  net.remoteTaps = net.remote;
  BUTTONS.forEach((button, i) => { game.players[1 - net.side].input[button] = Boolean(bits & (1 << i)); });
}

// ---------- Pictures: host to guest ----------

net.wantsPicture = () => {
  if (net.role !== "host" || !net.fast || net.fast.readyState !== "open") return false;
  const now = performance.now();
  if (now - net.frameTime < 14 || net.fast.bufferedAmount > 60000) return false; // 60 a second is plenty
  net.frameTime = now;
  return true;
};

async function sendPicture(log) {
  const number = ++net.frameNumber, fast = net.fast;
  if (net.sounds.size) { net.say({ sounds: [...net.sounds] }); net.sounds.clear(); }
  const squashed = await squash(JSON.stringify(log));
  if (squashed.byteLength > 200000 || !fast || fast.readyState !== "open") return;
  const packet = new Uint8Array(4 + squashed.byteLength);
  new DataView(packet.buffer).setUint32(0, number);
  packet.set(new Uint8Array(squashed), 4);
  net.packetSize = packet.length;
  fast.send(packet);
}

async function hearPicture(buffer) {
  if (net.role !== "guest") return;
  const number = new DataView(buffer).getUint32(0);
  try {
    const log = JSON.parse(await unsquash(buffer.slice(4)));
    if (number <= net.shownNumber || net.role !== "guest") return;
    net.shownNumber = number;
    net.picture = log;
  } catch { /* a damaged picture: the next one is along in a moment */ }
}

const squash = (words) => new Response(new Blob([words]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
const unsquash = (buffer) => new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();

// ---------- The online screen and the bar beside the game ----------

function setNet(state, message = "") {
  const before = net.state;
  net.state = state;
  $("netSetup").hidden = state !== "setup";
  $("netRoom").hidden = state !== "waiting";
  $("netReady").hidden = state !== "ready";
  const online = location.protocol.startsWith("http");
  const words = {
    off: "", joining: message,
    setup: message,
    waiting: online ? "Send your friend the link. This page joins them up when they open it." : "Send your friend this code. They type it into their own copy of the game.",
    ready: `Connected to ${net.friend || "your friend"}. Whoever presses Start runs the match, using their patches and drafts.`,
  }[state];
  $("netText").textContent = words;
  $("roomCode").textContent = net.code;
  $("copyInvite").textContent = online ? "Copy invite link" : "Copy code";
  if (state === "ready" && before !== "ready" && (!game || game.demo)) showCover("netCover");
  if (state !== "ready" && !net.role && game && game.demo && state !== "off") showCover("netCover");
  showNetBar();
}

function showNetBar() {
  $("netBar").hidden = net.state !== "ready";
  $("netBarText").textContent = `Online with ${net.friend || "your friend"}${net.ping ? `, ${net.ping} ms` : ""}`;
  $("netBarStart").disabled = net.role === "guest";
}

$("playOnline").onclick = () => { if (net.state === "off") net.state = "setup"; setNet(net.state); showCover("netCover"); if (net.state === "setup") $("netName").focus(); };
$("netName").oninput = () => { memory.set("by", $("netName").value); $("by").value = $("netName").value; };
$("hostRoom").onclick = () => { net.tries = 0; createRoom(); };
$("joinRoom").onclick = () => { net.tries = 0; joinRoom($("joinCode").value); };
$("joinCode").onkeydown = (event) => { if (event.key === "Enter") $("joinRoom").click(); };
$("startOnline").onclick = startOnline;
$("netBarStart").onclick = startOnline;
$("netBarLeave").onclick = () => { stopNet(); setNet("off"); showCover("startCover"); };
$("leaveNet").onclick = () => { $("netSetup").classList.remove("invited"); stopNet(); setNet("off"); showCover("startCover"); };
$("copyInvite").onclick = async () => {
  const online = location.protocol.startsWith("http");
  const worked = await copy(online ? `${location.origin}${location.pathname}?join=${net.code}` : net.code);
  $("copyInvite").textContent = worked ? "Copied" : "Copying was blocked";
};

// After a refresh, go straight back into the same room. Otherwise look for an invite in the address.
function resumeOnline() {
  $("netName").value = myName();
  const room = visit.get("room"), invite = new URLSearchParams(location.search).get("join");
  if (room) return room[0] === "0" ? createRoom(room.slice(1)) : joinRoom(room.slice(1));
  if (invite) {
    setNet("setup", "You've been invited to a match. Add your name, then press Join.");
    $("netSetup").classList.add("invited");
    $("joinCode").value = invite.slice(0, 5).toUpperCase();
    showCover("netCover");
  }
}
