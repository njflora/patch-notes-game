patch({
  title: "Walls are now bouncy",
  by: "Example",
  note: "Bullets bounce off walls up to three times. After the first bounce they can hit the person who fired them.",

  bulletHitWall(game, bullet, side) {
    bullet.bounces = (bullet.bounces || 0) + 1;
    if (bullet.bounces > 3) return;

    if (side.x) bullet.vx = Math.abs(bullet.vx) * side.x;
    if (side.y) bullet.vy = Math.abs(bullet.vy) * side.y;
    bullet.hitsOwner = true;
    return true; // keep the bullet alive
  },
});
