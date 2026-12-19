patch({
  title: "Pain makes you faster",
  by: "Nick",
  note: "Every time you get shot, you shoot faster for the rest of the round. One hit doubles your fire rate and two hits triple it.",

  roundStart(game) {
    for (const player of game.players) {
      player.timesShot = 0;
      player.extraShots = 0;
      player.extraWait = 0;
    }
  },

  playerHit(game, player, bullet) {
    player.timesShot = Math.min(player.timesShot + 1, 4);
    game.text(player.x, player.y - 30, "FASTER!", player.color);
  },

  // After each normal shot, line up extra shots to fill the gap before the next one.
  shoot(game, player, bullet) {
    player.extraShots = player.timesShot;
    player.extraWait = game.settings.shootDelay / (player.timesShot + 1);
  },

  update(game, dt) {
    for (const player of game.players) {
      player.extraWait -= dt;
      if (!player.alive || !player.input.shoot) continue;
      if (player.extraShots < 1 || player.extraWait > 0) continue;

      player.extraShots -= 1;
      player.extraWait = game.settings.shootDelay / (player.timesShot + 1);
      game.fire(player, player.facing);
      game.sound("shoot");
    }
  },
});
