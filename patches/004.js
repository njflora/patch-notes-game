{
  const hits = [0, 0];

  patch({
    title: "Budget Cuts",
    by: "Nick",
    note: "Every bullet removes 30% of your current size. Management insists this is a growth opportunity.",

    roundStart(game) {
      hits.fill(0);
    },

    playerHit(game, player, bullet) {
      if (hits[player.id] >= 4) return;

      player.r *= 0.7;
      hits[player.id]++;

      const captions = [
        "FUN SIZED",
        "POCKET EDITION",
        "TRAVEL SIZE",
        "WHERE AM I?"
      ];

      game.text(
        player.x,
        player.y - 25,
        captions[hits[player.id] - 1],
        player.color
      );

      game.burst(player.x, player.y, player.color, 15);
      game.sound("pickup");
    },
  });
}
