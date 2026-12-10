/** Festive frames drawn straight onto the 800×1000 card canvas. */
export const CARD_W = 800;
export const CARD_H = 1000;

export const FRAMES = [
  { id: 'garland', name: 'Golden garland' },
  { id: 'candy', name: 'Candy cane' },
  { id: 'snow', name: 'Snowy night' },
  { id: 'holly', name: 'Holly wreath' },
  { id: 'polaroid', name: 'Polaroid' },
] as const;
export type FrameId = (typeof FRAMES)[number]['id'];

/** The photo area inside each frame (the rest is frame). */
export function photoRect(frame: FrameId) {
  return frame === 'polaroid' ? { x: 48, y: 48, w: CARD_W - 96, h: CARD_H - 250 } : { x: 0, y: 0, w: CARD_W, h: CARD_H };
}

export function drawFrame(ctx: CanvasRenderingContext2D, frame: FrameId, caption: string, t = 0) {
  const W = CARD_W, H = CARD_H;
  ctx.save();
  if (frame === 'garland') {
    ctx.strokeStyle = '#D8AE61'; ctx.lineWidth = 30; ctx.strokeRect(15, 15, W - 30, H - 30);
    ctx.strokeStyle = '#F6E2B3'; ctx.lineWidth = 2; ctx.strokeRect(38, 38, W - 76, H - 76);
    // garland swag with bulbs
    ctx.strokeStyle = '#173C37'; ctx.lineWidth = 22; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(30, 40); ctx.quadraticCurveTo(W / 4, 150, W / 2, 60); ctx.quadraticCurveTo((3 * W) / 4, 150, W - 30, 40); ctx.stroke();
    const colorsB = ['#FF5A66', '#FFD27A', '#7FE0C2', '#FFFFFF', '#FFB04A'];
    for (let i = 1; i < 12; i++) {
      const u = i / 12, half = u < 0.5;
      const lu = half ? u * 2 : (u - 0.5) * 2;
      const [x0, cx, x1] = half ? [30, W / 4, W / 2] : [W / 2, (3 * W) / 4, W - 30];
      const [y0, cy, y1] = half ? [40, 150, 60] : [60, 150, 40];
      const x = (1 - lu) ** 2 * x0 + 2 * (1 - lu) * lu * cx + lu ** 2 * x1;
      const y = (1 - lu) ** 2 * y0 + 2 * (1 - lu) * lu * cy + lu ** 2 * y1 + 14;
      ctx.fillStyle = colorsB[i % colorsB.length];
      ctx.shadowColor = colorsB[i % colorsB.length]; ctx.shadowBlur = 18 * (0.6 + 0.4 * Math.sin(t * 3 + i));
      ctx.beginPath(); ctx.ellipse(x, y, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;
    star(ctx, W / 2, 62, 34, '#F3D58C');
  } else if (frame === 'candy') {
    const band = 34;
    const p = document.createElement('canvas'); p.width = 40; p.height = 40;
    const pc = p.getContext('2d')!;
    pc.fillStyle = '#FFFFFF'; pc.fillRect(0, 0, 40, 40);
    pc.fillStyle = '#C8303F'; pc.beginPath(); pc.moveTo(0, 0); pc.lineTo(20, 0); pc.lineTo(0, 20); pc.closePath(); pc.fill();
    pc.beginPath(); pc.moveTo(40, 0); pc.lineTo(40, 20); pc.lineTo(20, 40); pc.lineTo(0, 40); pc.closePath(); pc.fill();
    ctx.fillStyle = ctx.createPattern(p, 'repeat')!;
    ctx.fillRect(0, 0, W, band); ctx.fillRect(0, H - band, W, band); ctx.fillRect(0, 0, band, H); ctx.fillRect(W - band, 0, band, H);
    ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 3; ctx.strokeRect(band, band, W - band * 2, H - band * 2);
  } else if (frame === 'snow') {
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
    v.addColorStop(0, 'rgba(10,18,38,0)'); v.addColorStop(1, 'rgba(10,18,38,.75)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 90; i++) {
      const x = (i * 137.5) % W, y = ((i * 89.3 + t * (20 + (i % 5) * 8)) % H);
      ctx.globalAlpha = 0.5 + (i % 3) * 0.2; ctx.beginPath(); ctx.arc(x, y, 2 + (i % 4), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#EEF3FA';
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H - 70);
    for (let x = 0; x <= W; x += 40) ctx.quadraticCurveTo(x + 20, H - 95 - (x % 80 ? 10 : 0), x + 40, H - 72);
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  } else if (frame === 'holly') {
    ctx.strokeStyle = '#173C37'; ctx.lineWidth = 26; ctx.strokeRect(13, 13, W - 26, H - 26);
    ctx.strokeStyle = '#D8AE61'; ctx.lineWidth = 3; ctx.strokeRect(30, 30, W - 60, H - 60);
    for (const [cx, cy, rot] of [[60, 60, 0], [W - 60, 60, Math.PI / 2], [W - 60, H - 60, Math.PI], [60, H - 60, -Math.PI / 2]] as const) holly(ctx, cx, cy, rot);
  } else if (frame === 'polaroid') {
    const r = photoRect('polaroid');
    ctx.fillStyle = '#FBF8F1';
    ctx.fillRect(0, 0, W, r.y); ctx.fillRect(0, r.y + r.h, W, H - r.y - r.h); ctx.fillRect(0, 0, r.x, H); ctx.fillRect(r.x + r.w, 0, W - r.x - r.w, H);
    ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 2; ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#2A2320'; ctx.font = 'italic 700 54px "Playfair Display Variable", Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(caption || 'Merry Christmas from Loons Lab', W / 2, H - 120, W - 120);
    ctx.font = '600 22px "Inter", sans-serif'; ctx.fillStyle = '#B93643';
    ctx.fillText(`LOONS SANTA · ${new Date().getFullYear()}`, W / 2, H - 70);
    ctx.restore();
    return;
  }
  // Caption band for the other frames
  if (caption) {
    const g = ctx.createLinearGradient(0, H - 220, 0, H);
    g.addColorStop(0, 'rgba(10,18,38,0)'); g.addColorStop(1, 'rgba(10,18,38,.85)');
    ctx.fillStyle = g; ctx.fillRect(0, H - 220, W, 220);
    ctx.fillStyle = '#FFFFFF'; ctx.font = 'italic 700 58px "Playfair Display Variable", Georgia, serif'; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 12;
    ctx.fillText(caption, W / 2, H - 92, W - 140);
  }
  ctx.restore();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = color; ctx.shadowColor = '#FFE7A8'; ctx.shadowBlur = 30; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r; const a = (i * Math.PI) / 5 - Math.PI / 2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

function holly(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = '#2E6B5E';
  for (const a of [-0.2, 1.4]) {
    ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(20, -18, 60, -18, 90, 0); ctx.bezierCurveTo(60, 18, 20, 18, 0, 0); ctx.fill();
    ctx.strokeStyle = '#1C4A40'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(84, 0); ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = '#C8303F';
  for (const [bx, by] of [[10, 6], [22, 14], [8, 20]]) { ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  for (const [bx, by] of [[7, 3], [19, 11], [5, 17]]) { ctx.beginPath(); ctx.arc(bx, by, 2.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
