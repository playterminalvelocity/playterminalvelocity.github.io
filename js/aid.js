// What makes up for not having a mouse and a keyboard. Thumbs on a screen (touch.js) and controllers (pad.js) share it.
// Nothing here ever turns the view. The numbers are `touch` in config.js.
(() => {
  const N = TV.C.touch;
  let hug = false, kick = false, near = false; // hug: you jumped, so the next wall is run along. kick: the next step lets go of it. near: an enemy is close to the crosshair

  function jump(p, input) { if (p.wallRun) kick = true; else input.jumpP = hug = true; }
  // Before every step of the rules. Jump once and every wall you come along is run along, until you land. Jump again to kick off it
  function walls(p, input) {
    if (p.grounded && !input.jumpP && p.jumpBuf <= 0) hug = false;
    input.jump = hug && !kick; kick = false;
  }
  // Is somebody right in the crosshair? Also sets near
  function sight(match) {
    const p = match.player, W = TV.World, o = p.eyePos(), d = p.look();
    let aimed = false; near = false;
    for (const b of match.bots) {
      if (b.dead) continue;
      const e = b.eye(), x = b.pos.x - o.x, y = (b.pos.y + e.y) / 2 - o.y, z = b.pos.z - o.z, l = Math.hypot(x, y, z) || 1;
      if (l > N.range) continue;
      const hit = W.rayBox(o, d, W.entityBox(b), N.range, N.pad) >= 0;
      if (!hit && (x * d.x + y * d.y + z * d.z) / l < Math.cos(N.near * Math.PI / 180) || !W.canSee(o, e)) continue;
      near = true; aimed = aimed || hit;
    }
    return aimed;
  }

  TV.Aid = { jump, walls, sight, clear: () => { hug = kick = near = false; }, get near() { return near; }, set near(v) { near = v; } };
})();
