const canvas = document.getElementById('intro-canvas');
const ctx    = canvas.getContext('2d');
let W, H, animId;

function resize() {
  W = canvas.width  = window.innerWidth;
  H = canvas.height = window.innerHeight;
  initStars();
}
window.addEventListener('resize', resize);

/* ══════════════════════════════════════════
   STARS — dim/bright twinkle cycle
══════════════════════════════════════════ */
let stars = [];
function initStars() {
  stars = [];
  const count = Math.floor((W * H) / 5000);
  for (let i = 0; i < count; i++) {
    stars.push({
      x:         Math.random() * W,
      y:         Math.random() * H,
      r:         Math.random() * 1.0 + 0.25,
      baseAlpha: Math.random() * 0.12 + 0.03,
      phase:     Math.random() * Math.PI * 2,
      speed:     Math.random() * 0.6 + 0.25,
      amp:       Math.random() * 0.20 + 0.10,
    });
  }
}

function drawStars(t) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  stars.forEach(s => {
    const a = s.baseAlpha + Math.sin(s.phase + t * s.speed) * s.amp;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(190,225,255,${Math.max(0, Math.min(0.55, a))})`;
    ctx.fill();
  });
  ctx.restore();
}

/* ══════════════════════════════════════════
   CINEMATIC TIMELINE
   0.0s → rays travel
   1.8s → lens appears
   3.0s → beam fires
══════════════════════════════════════════ */
let elapsed = 0;
let lastTs  = null;

const labelNfa = document.getElementById('label-nfa');
const labelSc  = document.getElementById('label-sc');
const labelDfa = document.getElementById('label-dfa');
let shownNfa = false, shownSc = false, shownDfa = false;

function showLabel(el) { el.classList.add('visible'); }

/* ══════════════════════════════════════════
   MAIN DRAW
══════════════════════════════════════════ */
function draw(ts) {
  if (!lastTs) lastTs = ts;
  elapsed += (ts - lastTs) / 1000;
  lastTs = ts;

  ctx.clearRect(0, 0, W, H);

  const sunX     = W * 0.14;
  const sunY     = H * 0.43;
  const lensX    = W * 0.51;
  const lensY    = H * 0.43;
  const beamEndX = W * 0.98;

  drawStars(elapsed);

  const rayProgress  = Math.min(elapsed / 1.8, 1);
  const lensProgress = elapsed >= 1.8 ? Math.min((elapsed - 1.8) / 1.2, 1) : 0;
  const beamProgress = elapsed >= 3.0 ? Math.min((elapsed - 3.0) / 0.8, 1) : 0;

  if (rayProgress  > 0.1 && !shownNfa) { showLabel(labelNfa); shownNfa = true; }
  if (lensProgress > 0.2 && !shownSc)  { showLabel(labelSc);  shownSc  = true; }
  if (beamProgress > 0.2 && !shownDfa) { showLabel(labelDfa); shownDfa = true; }

  drawSun(sunX, sunY, elapsed);
  drawRays(sunX, sunY, lensX, lensY, rayProgress, elapsed);
  if (lensProgress > 0) drawLens(lensX, lensY, lensProgress, elapsed);
  if (beamProgress > 0) drawBeam(lensX, lensY, beamEndX, beamProgress, elapsed);

  animId = requestAnimationFrame(draw);
}

/* ══════════════════════════════════════════
   SUN — slightly bigger
══════════════════════════════════════════ */
function drawSun(x, y, t) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 130);
  glow.addColorStop(0,   'rgba(255,200,0,0.20)');
  glow.addColorStop(0.5, 'rgba(255,110,0,0.06)');
  glow.addColorStop(1,   'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 130, 0, Math.PI * 2);
  ctx.fill();

  // body radius 46 (was 38)
  const body = ctx.createRadialGradient(x - 11, y - 11, 2, x, y, 46);
  body.addColorStop(0,   '#fffde0');
  body.addColorStop(0.3, '#ffd700');
  body.addColorStop(0.8, '#ff8c00');
  body.addColorStop(1,   '#c04000');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, 46, 0, Math.PI * 2);
  ctx.fill();

  // spikes r1=51, r2=70 (was 42/58)
  ctx.shadowBlur  = 12;
  ctx.shadowColor = '#ffd700';
  for (let i = 0; i < 14; i++) {
    const a  = (i / 14) * Math.PI * 2 + t * 0.25;
    const r1 = 51;
    const r2 = 70 + Math.sin(t * 1.8 + i * 0.9) * 6;
    ctx.strokeStyle = `rgba(255,210,0,${0.7 + Math.sin(t + i) * 0.2})`;
    ctx.lineWidth   = 2.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

/* ══════════════════════════════════════════
   RAYS
══════════════════════════════════════════ */
function drawRays(sunX, sunY, lensX, lensY, progress, t) {
  const rayCount = 8;
  const spread   = 0.65;

  for (let i = 0; i < rayCount; i++) {
    const frac  = i / (rayCount - 1);
    const angle = -spread / 2 + frac * spread;
    const phase = t * 1.1 + i * 0.5;

    const sx = sunX + Math.cos(angle) * 50;
    const sy = sunY + Math.sin(angle) * 50;

    const targetX = lensX - 65;
    const targetY = lensY + angle * 72;
    const ex = sx + (targetX - sx) * progress;
    const ey = sy + (targetY - sy) * progress;

    const cpX  = (sx + targetX) / 2 + Math.sin(phase * 0.8) * 24;
    const cpY  = (sy + targetY) / 2 + Math.cos(phase * 0.6) * 18 + angle * 60;
    const cpEx = sx + (cpX - sx) * progress;
    const cpEy = sy + (cpY - sy) * progress;

    const brightness = 0.35 + 0.3 * Math.abs(Math.sin(phase * 0.6));
    const grad = ctx.createLinearGradient(sx, sy, ex, ey);
    grad.addColorStop(0,   `rgba(255,215,0,${brightness + 0.35})`);
    grad.addColorStop(0.6, `rgba(255,180,0,${brightness})`);
    grad.addColorStop(1,   `rgba(255,150,0,${brightness * 0.3})`);

    ctx.strokeStyle = grad;
    ctx.lineWidth   = 1.4 + (1 - Math.abs(frac - 0.5) * 2) * 1.8;
    ctx.shadowBlur  = 7;
    ctx.shadowColor = '#ffd700';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cpEx, cpEy, ex, ey);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

/* ══════════════════════════════════════════
   LENS — bigger (58/44 instead of 48/36)
══════════════════════════════════════════ */
function drawLens(x, y, progress, t) {
  const scale = 0.4 + progress * 0.6;
  const alpha = progress;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  ctx.rotate(t * 0.35);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle   = 'rgba(10,15,25,0.95)';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 68, Math.sin(a) * 68, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(0,245,255,${0.28 * alpha})`;
    ctx.lineWidth   = 1.4;
    ctx.stroke();
  }
  ctx.rotate(-t * 0.35);

  ctx.shadowBlur  = 32;
  ctx.shadowColor = '#00f5ff';
  ctx.strokeStyle = `rgba(0,245,255,${alpha})`;
  ctx.lineWidth   = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth   = 1.8;
  ctx.strokeStyle = `rgba(0,245,255,${alpha * 0.4})`;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  const inner = ctx.createRadialGradient(0, 0, 0, 0, 0, 43);
  inner.addColorStop(0, `rgba(0,245,255,${0.07 * alpha})`);
  inner.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.arc(0, 0, 43, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ══════════════════════════════════════════
   BEAM — narrow core, powerful glow
══════════════════════════════════════════ */
function drawBeam(lensX, lensY, endX, progress, t) {
  const beamStart = lensX + 62;
  const beamLen   = (endX - beamStart) * progress;
  if (beamLen <= 0) return;

  const pulse = Math.sin(t * 3.5) * 0.6;

  // soft outer atmosphere glow (wide + faint)
  const outerH = 18 + pulse;
  const outerGlow = ctx.createLinearGradient(beamStart, lensY, beamStart + beamLen, lensY);
  outerGlow.addColorStop(0,   'rgba(57,255,20,0.10)');
  outerGlow.addColorStop(0.4, 'rgba(57,255,20,0.05)');
  outerGlow.addColorStop(1,   'rgba(57,255,20,0)');
  ctx.fillStyle = outerGlow;
  ctx.fillRect(beamStart, lensY - outerH / 2, beamLen, outerH);

  // mid glow
  const midH = 7 + pulse * 0.4;
  const midGlow = ctx.createLinearGradient(beamStart, lensY, beamStart + beamLen, lensY);
  midGlow.addColorStop(0,   'rgba(57,255,20,0.60)');
  midGlow.addColorStop(0.5, 'rgba(57,255,20,0.30)');
  midGlow.addColorStop(1,   'rgba(57,255,20,0)');
  ctx.shadowBlur  = 18;
  ctx.shadowColor = '#39ff14';
  ctx.fillStyle   = midGlow;
  ctx.fillRect(beamStart, lensY - midH / 2, beamLen, midH);

  // razor core — 2px, blazing white-green
  const coreH = 2;
  const coreGrad = ctx.createLinearGradient(beamStart, lensY, beamStart + beamLen, lensY);
  coreGrad.addColorStop(0,    'rgba(255,255,255,1)');
  coreGrad.addColorStop(0.06, 'rgba(200,255,160,0.98)');
  coreGrad.addColorStop(0.5,  'rgba(57,255,20,0.75)');
  coreGrad.addColorStop(1,    'rgba(57,255,20,0)');
  ctx.shadowBlur  = 10;
  ctx.shadowColor = '#ffffff';
  ctx.fillStyle   = coreGrad;
  ctx.fillRect(beamStart, lensY - coreH / 2, beamLen, coreH);
  ctx.shadowBlur = 0;
}

/* ══════════════════════════════════════════
   INIT
══════════════════════════════════════════ */
resize();
requestAnimationFrame(draw);