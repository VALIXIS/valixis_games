// Pure Tactical Minimap / Motion Radar projection + lightweight 2D canvas renderer.

/**
 * Projects a world-space point into normalized radar coordinates relative to
 * the player's position and facing yaw (camera forward is -sin(yaw), -cos(yaw)).
 * Up on radar (ny = -1) always equals where the player is looking.
 */
export function projectRadarBlip({ targetX = 0, targetZ = 0, playerX = 0, playerZ = 0, playerYaw = 0, range = 36 } = {}) {
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;
  const cos = Math.cos(playerYaw);
  const sin = Math.sin(playerYaw);
  // Rotate world delta into player local frame (right = +X, forward = -Z)
  const localRight = dx * cos - dz * sin;
  const localBack = dx * sin + dz * cos;
  const dist = Math.hypot(localRight, localBack);
  const clampedDist = Math.min(range, dist);
  const scale = dist > 0.001 ? clampedDist / (dist * range) : 0;
  return {
    nx: localRight * scale,
    ny: localBack * scale,
    dist,
    clamped: dist > range,
  };
}

export function renderRadarCanvas(canvas, state = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const radius = Math.min(cx, cy) - 3;
  const range = state.range || 38;
  const playerX = state.playerX || 0;
  const playerZ = state.playerZ || 0;
  const playerYaw = state.playerYaw || 0;
  const sweepAngle = state.sweepAngle || 0;

  ctx.clearRect(0, 0, w, h);

  // Radar dish backing
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
  bg.addColorStop(0, 'rgba(14, 28, 22, 0.88)');
  bg.addColorStop(1, 'rgba(5, 10, 8, 0.94)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (state.jammed) {
    ctx.strokeStyle = 'rgba(255, 77, 94, 0.35)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 77, 94, 0.85)';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JAMMED', cx, cy);
    ctx.restore();
    return;
  }

  // Concentric range rings & crosshairs
  ctx.strokeStyle = 'rgba(157, 255, 77, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
  ctx.moveTo(0, cy); ctx.lineTo(w, cy);
  ctx.stroke();

  // Field-of-view cone pointing straight up
  ctx.fillStyle = 'rgba(157, 255, 77, 0.08)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, radius, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62);
  ctx.closePath();
  ctx.fill();

  // Rotating sweep beam
  const sx = cx + Math.cos(sweepAngle) * radius;
  const sy = cy + Math.sin(sweepAngle) * radius;
  ctx.strokeStyle = 'rgba(157, 255, 77, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(sx, sy);
  ctx.stroke();

  // Relay 09 central objective marker (world 0, 0)
  const relay = projectRadarBlip({ targetX: 0, targetZ: 0, playerX, playerZ, playerYaw, range });
  ctx.strokeStyle = 'rgba(61, 255, 154, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(cx + relay.nx * (radius - 6) - 3, cy + relay.ny * (radius - 6) - 3, 6, 6);

  // Supply crates / objectives
  if (Array.isArray(state.objectives)) {
    for (let i = 0; i < state.objectives.length; i++) {
      const o = state.objectives[i];
      const b = projectRadarBlip({ targetX: o.x, targetZ: o.z, playerX, playerZ, playerYaw, range });
      ctx.fillStyle = o.color || '#ffb347';
      ctx.beginPath();
      ctx.arc(cx + b.nx * (radius - 5), cy + b.ny * (radius - 5), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Zombies & bosses
  if (Array.isArray(state.enemies)) {
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      const b = projectRadarBlip({ targetX: e.x, targetZ: e.z, playerX, playerZ, playerYaw, range });
      const px = cx + b.nx * (radius - 5);
      const py = cy + b.ny * (radius - 5);
      if (e.isBoss) {
        ctx.fillStyle = '#ff2b3a';
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (e.type === 'lurker') {
        ctx.fillStyle = '#ffb347';
        ctx.fillRect(px - 2, py - 2, 4, 4);
      } else {
        ctx.fillStyle = '#ff4d5e';
        ctx.beginPath();
        ctx.arc(px, py, b.clamped ? 1.8 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Player chevron at center pointing up
  ctx.fillStyle = '#d6ff8f';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 4.5);
  ctx.lineTo(cx + 3.2, cy + 3.2);
  ctx.lineTo(cx, cy + 1.4);
  ctx.lineTo(cx - 3.2, cy + 3.2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Outer bezel ring
  ctx.strokeStyle = state.jammed ? 'rgba(255, 77, 94, 0.7)' : 'rgba(157, 255, 77, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
}
