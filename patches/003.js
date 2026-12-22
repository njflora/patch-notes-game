{
  const immuneUntil = [0, 0];

  patch({
    title: "I've Had Enough",
    by: "Nick",
    note: "Getting shot grants one second of damage immunity. Additional bullets will be ignored for emotional reasons.",

    roundStart(game) {
      immuneUntil.fill(0);
    },

    playerHit(game, player, bullet) {
      if (game.time < immuneUntil[player.id]) {
        game.text(player.x, player.y - 30, "NO THANKS", "#FFD54A");
        game.burst(bullet.x, bullet.y, "#FFD54A", 6);
        return false;
      }

      immuneUntil[player.id] = game.time + 1;
    },

    drawOver(ctx, game) {
      for (const player of game.players) {
        const remaining = immuneUntil[player.id] - game.time;
        if (!player.alive || remaining <= 0) continue;

        ctx.save();
        ctx.strokeStyle = "#FFD54A";
        ctx.lineWidth = 4;
        ctx.shadowColor = "#FFD54A";
        ctx.shadowBlur = 10;

        ctx.beginPath();
        ctx.arc(
          player.x, player.y, player.r + 7,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * remaining
        );
        ctx.stroke();
        ctx.restore();
      }
    },
  });
}
