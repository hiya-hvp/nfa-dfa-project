/* ══════════════════════════════════════════════
   GRAPH.JS — Canvas Drawing Engine
   Draws NFA and DFA graphs (circular layout)
   Colors:
     Initial state  → #ff2d78 (pink)
     Middle states  → #00f5ff (cyan)
     Final states   → #39ff14 (green)  + double ring
     Dead state ∅   → #444    (gray)   + dashed border
══════════════════════════════════════════════ */


/* ── Layout: circular ring ── */
const NODE_R = 26;

// zoom/pan state per canvas (keyed by canvas id)
const viewState = {};

function getView(id) {
  if (!viewState[id]) viewState[id] = { scale: 1, ox: 0, oy: 0, dragging: false, lastX: 0, lastY: 0 };
  return viewState[id];
}

function attachZoomPan(canvas) {
  const id = canvas.id;
  const v  = getView(id);

  // scroll to zoom — centered on canvas center, not mouse
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const delta  = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.min(Math.max(v.scale * delta, 0.3), 4);
    // adjust offset so zoom centers on canvas center
    const cx = canvas.width  / 2;
    const cy = canvas.height / 2;
    v.ox = cx - (cx - v.ox) * (newScale / v.scale);
    v.oy = cy - (cy - v.oy) * (newScale / v.scale);
    v.scale = newScale;
    redrawCanvas(canvas);
  }, { passive: false });

  // drag to pan
  canvas.addEventListener('mousedown', e => {
    v.dragging = true; v.lastX = e.clientX; v.lastY = e.clientY;
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('mousemove', e => {
    if (!v.dragging) return;
    v.ox += e.clientX - v.lastX;
    v.oy += e.clientY - v.lastY;
    v.lastX = e.clientX; v.lastY = e.clientY;
    redrawCanvas(canvas);
  });
  canvas.addEventListener('mouseup',    () => { v.dragging = false; canvas.style.cursor = 'grab'; });
  canvas.addEventListener('mouseleave', () => { v.dragging = false; canvas.style.cursor = 'default'; });
  canvas.style.cursor = 'grab';
}

const canvasDrawFn = {};
function redrawCanvas(canvas) {
  if (canvasDrawFn[canvas.id]) canvasDrawFn[canvas.id]();
}

function circularLayout(count, W, H) {
  if (count === 0) return [];
  const cx = W / 2;
  const cy = H / 2;
  if (count === 1) return [{ x: cx, y: cy }];
  // slightly tighter so it fits without zoom needed by default
  const r = Math.min(W, H) * 0.30;
  const positions = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    positions.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return positions;
}

/* ── Node color ── */
function nodeColor(isStart, isFinal, isDead) {
  if (isDead)    return '#555';
  if (isStart)   return '#ff2d78';
  if (isFinal)   return '#39ff14';
  return '#00f5ff';
}

/* ── Draw a single node ── */
function drawNode(ctx, x, y, label, isStart, isFinal, isDead) {
  const color = nodeColor(isStart, isFinal, isDead);

  // double ring for final state
  if (isFinal && !isDead) {
    ctx.beginPath();
    ctx.arc(x, y, NODE_R + 7, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth   = 1.5;
    ctx.shadowBlur  = 8;
    ctx.shadowColor = color;
    ctx.stroke();
    ctx.shadowBlur  = 0;
  }

  // dashed border for dead state
  if (isDead) {
    ctx.setLineDash([4, 4]);
  }

  // node body
  ctx.beginPath();
  ctx.arc(x, y, NODE_R, 0, Math.PI * 2);
  ctx.fillStyle   = 'rgba(0,0,0,0.88)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth   = isDead ? 1.2 : 2;
  ctx.shadowBlur  = isDead ? 0 : 14;
  ctx.shadowColor = color;
  ctx.stroke();
  ctx.shadowBlur  = 0;
  ctx.setLineDash([]);

  // label inside
  ctx.fillStyle    = isDead ? '#666' : '#fff';
  ctx.font         = `${label.length > 3 ? '9' : '11'}px "Share Tech Mono", monospace`;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);

  // start arrow (pointing into node from left)
  if (isStart) {
    const arrowLen = 28;
    const ax = x - NODE_R - arrowLen;
    const ay = y;
    ctx.strokeStyle = '#ff2d78';
    ctx.lineWidth   = 2;
    ctx.shadowBlur  = 8;
    ctx.shadowColor = '#ff2d78';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(x - NODE_R - 2, ay);
    ctx.stroke();
    // arrowhead
    ctx.beginPath();
    ctx.moveTo(x - NODE_R - 2, ay);
    ctx.lineTo(x - NODE_R - 10, ay - 5);
    ctx.lineTo(x - NODE_R - 10, ay + 5);
    ctx.closePath();
    ctx.fillStyle = '#ff2d78';
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

/* ── Draw arrow between two nodes ── */
function drawArrow(ctx, x1, y1, x2, y2, label, color, curved) {
  const dx  = x2 - x1;
  const dy  = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx  = dx / len;
  const ny  = dy / len;

  // start/end points on circle edges
  const sx = x1 + nx * (NODE_R + 2);
  const sy = y1 + ny * (NODE_R + 2);
  const ex = x2 - nx * (NODE_R + 6);
  const ey = y2 - ny * (NODE_R + 6);

  // control point (curve to avoid overlap)
  const curvePush = curved ? 38 : 22;
  const cpX = (sx + ex) / 2 - ny * curvePush;
  const cpY = (sy + ey) / 2 + nx * curvePush;

  ctx.strokeStyle = color;
  ctx.lineWidth   = 1.5;
  ctx.shadowBlur  = 5;
  ctx.shadowColor = color;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(cpX, cpY, ex, ey);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // arrowhead
  const angle = Math.atan2(ey - cpY, ex - cpX);
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - 10 * Math.cos(angle - 0.4), ey - 10 * Math.sin(angle - 0.4));
  ctx.lineTo(ex - 10 * Math.cos(angle + 0.4), ey - 10 * Math.sin(angle + 0.4));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.shadowBlur  = 4;
  ctx.shadowColor = color;
  ctx.fill();
  ctx.shadowBlur = 0;

  // label — sits at midpoint of curve
  const lx = 0.25 * sx + 0.5 * cpX + 0.25 * ex;
  const ly = 0.25 * sy + 0.5 * cpY + 0.25 * ey;
  ctx.fillStyle    = color;
  ctx.font         = '13px "Share Tech Mono", monospace';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  // small background behind label for readability
  const tw = ctx.measureText(label).width + 6;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(lx - tw / 2, ly - 8, tw, 16);
  ctx.fillStyle = color;
  ctx.fillText(label, lx, ly);
}

/* ── Self loop ── */
function drawSelfLoop(ctx, x, y, label, color) {
  const loopR = 18;
  const lx    = x;
  const ly    = y - NODE_R - loopR;

  ctx.strokeStyle = color;
  ctx.lineWidth   = 1.5;
  ctx.shadowBlur  = 5;
  ctx.shadowColor = color;
  ctx.beginPath();
  ctx.arc(lx, ly, loopR, 0.3, Math.PI * 2 - 0.3);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // arrowhead
  ctx.beginPath();
  ctx.moveTo(lx + loopR - 1, ly + 4);
  ctx.lineTo(lx + loopR + 6, ly - 2);
  ctx.lineTo(lx + loopR - 4, ly - 6);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  // label
  ctx.fillStyle    = color;
  ctx.font         = '11px "Share Tech Mono", monospace';
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, lx, ly - loopR - 6);
}

/* ══════════════════════════════════════════════
   PUBLIC: drawNFAGraph(canvas, nfaDef)
   nfaDef = { states, alphabet, nfaTrans, finals, start }
══════════════════════════════════════════════ */
function drawNFAGraph(canvas, nfaDef) {
  const { states, nfaTrans, finals, start } = nfaDef;
  const W = canvas.offsetWidth;
  canvas.width  = W;
  canvas.height = canvas.offsetHeight || 340;
  const H = canvas.height;

  // store draw fn for zoom/pan redraws
  canvasDrawFn[canvas.id] = () => _drawNFA(canvas, nfaDef);
  attachZoomPan(canvas);
  _drawNFA(canvas, nfaDef);
}

function _drawNFA(canvas, nfaDef) {
  const { states, nfaTrans, finals, start } = nfaDef;
  const W   = canvas.width;
  const H   = canvas.height;
  const ctx = canvas.getContext('2d');
  const v   = getView(canvas.id);

  ctx.clearRect(0, 0, W, H);
  if (!states || states.length === 0) return;

  ctx.save();
  ctx.translate(v.ox, v.oy);
  ctx.scale(v.scale, v.scale);

  const positions = circularLayout(states.length, W, H);
  const posMap    = {};
  states.forEach((s, i) => { posMap[s] = positions[i]; });

  const edgeMap = {};
  Object.entries(nfaTrans).forEach(([key, tos]) => {
    const [from, sym] = key.split('|');
    if (!posMap[from]) return;
    tos.forEach(to => {
      if (!posMap[to]) return;
      const eKey = from + '→' + to;
      if (!edgeMap[eKey]) edgeMap[eKey] = { from, to, syms: [] };
      edgeMap[eKey].syms.push(sym);
    });
  });

  Object.values(edgeMap).forEach(edge => {
    const { from, to, syms } = edge;
    const label   = syms.join(', ');
    const color   = nodeColor(from === start, finals.includes(from), false);
    const hasBoth = !!edgeMap[to + '→' + from];
    const { x: x1, y: y1 } = posMap[from];
    const { x: x2, y: y2 } = posMap[to];
    if (from === to) drawSelfLoop(ctx, x1, y1, label, color);
    else drawArrow(ctx, x1, y1, x2, y2, label, color, hasBoth);
  });

  states.forEach(s => {
    const { x, y } = posMap[s];
    drawNode(ctx, x, y, s, s === start, finals.includes(s), false);
  });

  ctx.restore();
  drawZoomHint(ctx, W, H);
}

/* ══════════════════════════════════════════════
   PUBLIC: drawDFAGraph(canvas, dfaResult)
══════════════════════════════════════════════ */
function drawDFAGraph(canvas, dfaResult) {
  const W = canvas.offsetWidth;
  canvas.width  = W;
  canvas.height = canvas.offsetHeight || 380;

  canvasDrawFn[canvas.id] = () => _drawDFA(canvas, dfaResult);
  attachZoomPan(canvas);
  _drawDFA(canvas, dfaResult);
}

function _drawDFA(canvas, dfaResult) {
  const { dfaStates, dfaTrans, startKey } = dfaResult;
  const W   = canvas.width;
  const H   = canvas.height;
  const ctx = canvas.getContext('2d');
  const v   = getView(canvas.id);

  ctx.clearRect(0, 0, W, H);

  ctx.save();
  ctx.translate(v.ox, v.oy);
  ctx.scale(v.scale, v.scale);

  const keys      = Object.keys(dfaStates);
  const positions = circularLayout(keys.length, W, H);
  const posMap    = {};
  keys.forEach((k, i) => { posMap[k] = positions[i]; });

  const edgeMap = {};
  Object.entries(dfaTrans).forEach(([key, dest]) => {
    const parts = key.split('|');
    const from  = parts[0];
    const sym   = parts[1];
    if (!posMap[from] || !posMap[dest]) return;
    const eKey = from + '→' + dest;
    if (!edgeMap[eKey]) edgeMap[eKey] = { from, to: dest, syms: [] };
    edgeMap[eKey].syms.push(sym);
  });

  Object.values(edgeMap).forEach(edge => {
    const { from, to, syms } = edge;
    const label   = syms.join(', ');
    const info    = dfaStates[from];
    const color   = nodeColor(from === startKey, info.isFinal, info.isDead);
    const hasBoth = !!edgeMap[to + '→' + from];
    const { x: x1, y: y1 } = posMap[from];
    const { x: x2, y: y2 } = posMap[to];
    if (from === to) drawSelfLoop(ctx, x1, y1, label, color);
    else drawArrow(ctx, x1, y1, x2, y2, label, color, hasBoth);
  });

  keys.forEach(k => {
    const info    = dfaStates[k];
    const { x, y } = posMap[k];
    drawNode(ctx, x, y, info.name, k === startKey, info.isFinal, info.isDead);
  });

  ctx.restore();
  drawZoomHint(ctx, W, H);
}
function drawZoomHint(ctx, W, H) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,245,255,0.15)';
  ctx.font      = '10px "Share Tech Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('scroll zoom  •  drag pan', W - 10, H - 8);
  ctx.restore();
}