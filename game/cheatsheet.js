// What an AI needs to know to write a patch. The "Copy prompt" button sends this along with the note.
// AGENTS.md contains the same text. check.js fails if the two stop matching, so change both together.

const CHEATSHEET = `The game: two players in a 960 x 600 top-down arena with walls. Each can move, shoot, and press one ability button that does nothing until a patch uses it. Last one standing wins the round.

A patch is ONE JavaScript file containing ONE call:

patch({
  title: "Short headline",
  by: "Name of the person who wrote the note",
  note: "One or two plain sentences saying what changed.",
  settings: { bulletSpeed: (old) => old * 1.5 },   // optional
  // ...then any of the hooks below, all optional
});

SETTINGS (a number, or a function of the old number):
playerSpeed 230, playerSize 17, playerHealth 3, bulletSpeed 480, bulletSize 5, bulletDamage 1, shootDelay 0.35, bulletLife 3, abilityDelay 1.5, roundsToWin 3

HOOKS
matchStart(game)                      once per match
roundStart(game)                      every round, after everything has been reset
update(game, dt)                      60 times a second, dt is seconds
shoot(game, player, bullet)           just after a shot, change the bullet here
bulletHitWall(game, bullet, side)     return true to keep the bullet. side.x or side.y is the direction to bounce
playerHit(game, player, bullet)       before damage, return false to block it
ability(game, player)                 ability button pressed, abilityDelay is already handled
drawUnder(ctx, game), drawOver(ctx, game)   canvas drawing, below or above the players

OBJECTS
player: x, y, r, speed, hp, facing (radians), color, name, id (0 or 1), score, alive, isBot, input {up,down,left,right,shoot,ability}
bullet: x, y, vx, vy, r, damage, life, color, owner, hitsOwner
game: players, bullets, things, walls [{x,y,w,h}], settings, time (seconds this round), round, width, height

HELPERS
game.enemyOf(player)                  the other player
game.hurt(player, amount)             damage with effects
game.push(player, x, y)               shove, about 400 is a solid knockback
game.fire(player, angle, {extras})    extra bullet, extras can be speed, r, damage, life, color, hitsOwner
game.spawn({x, y, r, color, life, update(thing, game, dt), touch(player, thing, game), draw(ctx, thing)})
                                      pickups, mines, hazards. Set thing.life = 0 to remove it
game.freeSpot(r)                      random {x, y} away from walls
game.inWall(x, y, r)  game.distance(a, b)  game.rand(min, max)  game.pick(list)
game.text(x, y, "words", color)  game.burst(x, y, color, count)  game.shake(1 to 30)
game.sound("shoot" | "hit" | "win" | "pickup" | "boom")

RULES
- Only use what is listed here. No page elements, network, storage, timers or imports. Use game.time or dt for timing.
- Online play works by itself. Draw with shapes, paths, gradients and text. Images don't reach the other player.
- Nothing goes outside the patch({ }) call. If you need your own variables or functions, wrap the whole file in { } so they can't clash with another patch.
- player x, y, r, speed, hp, color, plus walls, bullets and things are reset every round. Reset your own variables in roundStart.
- Other patches are running too. Change numbers relative to what they are (player.speed *= 2), not to fixed values.
- The patch must affect both players equally, and it must still be possible to win a round.
- Keep it short, ideally under 60 lines.`;

const EXAMPLE_PATCH = `patch({
  title: "Landmines",
  by: "Sam",
  note: "Your ability button drops a landmine. It arms after a second, then blows up whoever steps on it.",

  ability(game, player) {
    game.spawn({
      x: player.x, y: player.y, r: 12, color: "#15171A", age: 0,
      update(mine, game, dt) {
        mine.age += dt;
        if (mine.age > 1) mine.color = "#D81E1E";
      },
      touch(victim, mine, game) {
        if (mine.age < 1) return;
        mine.life = 0;
        game.hurt(victim, 1);
        game.burst(mine.x, mine.y, "#D81E1E", 30);
        game.sound("boom");
      },
    });
  },
});`;

function buildPrompt(note, by) {
  return `Write one patch for a small browser game called Patch Notes.

THE PATCH NOTE, written by ${by || "a player"}:
"${note}"

Reply with the complete patch file in a single code block, then one short sentence saying how you read the note. If the note is vague, pick the funniest version that is still playable. Don't ask questions first.

${CHEATSHEET}

EXAMPLE
${EXAMPLE_PATCH}`;
}
