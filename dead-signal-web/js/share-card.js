// Offscreen Canvas Run Score Card generator (replaces browser window.prompt / web links).

export function buildScoreCardSummary({
  victory = false,
  wave = 1,
  kills = 0,
  headshots = 0,
  score = 0,
  accuracy = 0,
  difficulty = 'STANDARD',
  operatorClass = 'ENFORCER',
} = {}) {
  return {
    title: victory ? 'SIGNAL RESTORED' : 'SIGNAL LOST',
    subtitle: `${String(operatorClass).toUpperCase()}  ·  ${String(difficulty).toUpperCase()}`,
    stats: [
      ['WAVE', String(wave)],
      ['KILLS', String(kills)],
      ['HEADSHOTS', String(headshots)],
      ['ACCURACY', `${accuracy}%`],
      ['SCORE', String(score)],
    ],
    footer: 'DEAD SIGNAL: NIGHT SIEGE',
  };
}

export function renderScoreCardCanvas(canvas, info = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  canvas.width = 960;
  canvas.height = 504;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const card = buildScoreCardSummary(info);

  // Dark atmospheric backdrop
  const grad = ctx.createLinearGradient(0, 0, 960, 504);
  grad.addColorStop(0, '#07110d');
  grad.addColorStop(0.55, '#0b1812');
  grad.addColorStop(1, '#050809');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 504);

  // Accent grid glow
  ctx.strokeStyle = 'rgba(157, 255, 77, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 960; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 504); ctx.stroke(); }
  for (let y = 0; y <= 504; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(960, y); ctx.stroke(); }

  // Frame border
  ctx.strokeStyle = info.victory ? 'rgba(157,255,77,0.72)' : 'rgba(255,77,94,0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 912, 456);

  // Header
  ctx.fillStyle = '#9dff4d';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('RELAY 09 · AFTER-ACTION REPORT', 60, 82);

  ctx.fillStyle = info.victory ? '#9dff4d' : '#ff4d5e';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(card.title, 58, 158);

  ctx.fillStyle = '#b9c8bc';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(card.subtitle, 60, 198);

  // Stat tiles
  const startX = 60;
  const tileW = 160;
  const gap = 12;
  card.stats.forEach(([label, val], i) => {
    const x = startX + i * (tileW + gap);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, 244, tileW, 118);
    ctx.strokeStyle = 'rgba(157,255,77,0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 244, tileW, 118);
    ctx.fillStyle = '#8fa092';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(label, x + 16, 278);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px monospace';
    ctx.fillText(val, x + 16, 334);
  });

  // Footer
  ctx.fillStyle = '#6f8072';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(card.footer, 60, 434);
  ctx.fillStyle = '#9dff4d';
  ctx.textAlign = 'right';
  ctx.fillText('VALIXIS GAMES', 900, 434);
  return canvas;
}
