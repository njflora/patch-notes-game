# AGENTS.md

Instructions for any AI working in this project.

## What this is

Patch Notes is a two-player browser game that friends change by playing it. The loser of each match writes a one-sentence patch note. An AI turns the note into a patch. The winner reviews it on GitHub and merges it.

The people here are new to coding and to GitHub. The project exists so that they learn both by having fun. Explain things in plain English and keep it to two or three sentences.

## The one rule that matters

**One patch note = one new file in `patches/` = one pull request.**

- The file is named with the next free number: `patches/004.js`.
- Do not edit anything in `game/` to make a patch.
- Do not edit someone else's patch file, unless the task is to fix that patch.

## Making a patch

1. Look at the file names in `patches/` to find the next free number.
2. Read the cheat sheet below. It is everything you need. Do not read `game/engine.js` first.
3. Write the file. If the note is vague, pick the funniest version that is still playable and say how you read it. Do not stop to ask.
4. Run `node check.js`. Two bots play the game with every patch. Fix any PROBLEM in your own file. If an older patch is the cause, say which one and leave it alone.
5. If the person asked you to put it on GitHub:
   - Branch: `patch-004`
   - Commit message: `Patch 004: Short headline`
   - Pull request title: the same as the commit message
   - Pull request description: the patch note, who wrote it, and how you read it
   - Stop there. **A person always does the review and the merge.** That is the part they are here to learn.

## Saving usage

Everyone here is on a personal AI plan, so keep it light.

- One new chat per patch. Old patches are not useful context.
- Read this file and the list of file names in `patches/`. Open other files only if something is broken.
- Write the patch once and run the check once. If it fails twice, stop and explain the problem.
- Do not start extra agents, search the web, add packages or write extra documents.
- A smaller, cheaper model is good enough for most patches.

## If the note can't be done as a patch

Some ideas need a change to the game itself, such as a third player or touch controls. Say so in one sentence, then offer the closest version that works as a patch. Only change `game/` if the person agrees. Put that in its own pull request, separate from any patch.

If you add a new hook, helper or setting, update the cheat sheet in both `game/cheatsheet.js` and this file. `check.js` fails if they differ.

## Cheat sheet

```text
The game: two players in a 960 x 600 top-down arena with walls. Each can move, shoot, and press one ability button that does nothing until a patch uses it. Last one standing wins the round.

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
- Keep it short, ideally under 60 lines.
```

## Example patch

```js
patch({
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
});
```

There is a second example in `patches/001.js`.

## Map of the project

| File | What it does |
|---|---|
| `patches/` | One file per patch. Almost all work happens here |
| `game/settings.js` | The starting numbers, and the GitHub address if it is needed |
| `game/engine.js` | Rules, movement, bullets, bots and the patch system |
| `game/screen.js` | Drawing, keyboard, sound, menus and the Write a patch window |
| `game/online.js` | Rooms, invites and online matches. One browser runs the match and streams the drawing |
| `game/pen.js` | Draws, and records the drawing so an online friend's screen can repeat it |
| `game/vendor/` | The PeerJS library. Don't read or edit it |
| `game/cheatsheet.js` | The prompt that the Copy prompt button gives to friends |
| `check.js` | Bots play every patch. GitHub also runs it on each pull request |
| `PLAYERS.md` | Where each friend makes their first pull request |

The game is plain JavaScript with no packages to install and no build step. It must keep working when `index.html` is opened straight from a folder.
