// Every basic number in the game lives here.
// Patches should NOT edit this file. They change these values from inside their own patch file.

const PROJECT = {
  // Only needed if the game is NOT running on GitHub Pages, e.g. "njflora/patch-notes-game".
  // On GitHub Pages the game works this out from its own web address.
  repo: "",
  branch: "main",
  // Online play uses PeerJS's free public server to introduce the two browsers. If that is ever down,
  // put the details of another one here, e.g. { host: "example.com", secure: true, port: 443 }
  network: {},
};

const BASE_SETTINGS = {
  // Players
  playerSpeed: 230,      // pixels per second
  playerSize: 17,        // radius in pixels
  playerHealth: 3,       // hits before you lose the round

  // Shooting
  bulletSpeed: 480,
  bulletSize: 5,
  bulletDamage: 1,
  shootDelay: 0.35,      // seconds between shots
  bulletLife: 3,         // seconds before a bullet disappears

  // The ability button does nothing until a patch gives it a job
  abilityDelay: 1.5,     // seconds between uses

  // Match
  roundsToWin: 3,
};
