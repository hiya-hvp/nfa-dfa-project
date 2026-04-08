/* ══════════════════════════════════════════════
   APP.JS — UI Logic & Orchestration
══════════════════════════════════════════════ */

let transRowId  = 0;
let currentNFA  = null;   // store confirmed NFA
let dfaResult   = null;   // store conversion result

/* ══════════════════════════════════════════════
   STEP NAVIGATION
══════════════════════════════════════════════ */
function showStep(id) {
  document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goBack()  { showStep('step-input'); }
function resetAll() {
  currentNFA = null;
  dfaResult  = null;
  showStep('step-input');
}

/* ══════════════════════════════════════════════
   TRANSITION ROWS
══════════════════════════════════════════════ */
function addTransRow(from = '', sym = '', to = '') {
  const id  = transRowId++;
  const div = document.createElement('div');
  div.className = 'trans-row';
  div.id        = 'tr-' + id;
  div.innerHTML = `
    <input type="text" placeholder="state" value="${from}"
           id="tr-from-${id}" oninput="livePreview()">
    <div class="trans-sym">─ sym ─</div>
    <input type="text" placeholder="a" value="${sym}" style="max-width:100%"
           id="tr-sym-${id}" oninput="livePreview()">
    <div class="trans-sym">→</div>
    <input type="text" placeholder="{q1,q2}" value="${to}"
           id="tr-to-${id}" oninput="livePreview()">
    <button class="del-btn" onclick="delRow(${id})">×</button>
  `;
  // fix grid columns to include sym label columns
  div.style.gridTemplateColumns = '1fr 56px 70px 24px 1fr 28px';
  document.getElementById('trans-list').appendChild(div);
}

function delRow(id) {
  const el = document.getElementById('tr-' + id);
  if (el) { el.remove(); livePreview(); }
}

function getTransRows() {
  const rows   = document.querySelectorAll('.trans-row');
  const result = [];
  rows.forEach(row => {
    const id = row.id.replace('tr-', '');
    result.push({
      from: document.getElementById('tr-from-' + id).value.trim(),
      sym:  document.getElementById('tr-sym-'  + id).value.trim(),
      to:   document.getElementById('tr-to-'   + id).value.trim(),
    });
  });
  return result;
}

/* ══════════════════════════════════════════════
   PARSE CURRENT FORM INTO NFA DEF
══════════════════════════════════════════════ */
function parseFormNFA() {
  const states   = parseList(document.getElementById('inp-states').value);
  const alphabet = parseList(document.getElementById('inp-alpha').value);
  const start    = document.getElementById('inp-start').value.trim();
  const finals   = parseList(document.getElementById('inp-finals').value);

  // build transition map
  const nfaTrans = {};
  getTransRows().forEach(r => {
    if (!r.from || !r.sym || !r.to) return;
    const toStates = parseList(r.to);
    const key      = r.from + '|' + r.sym;
    nfaTrans[key]  = [...(nfaTrans[key] || []), ...toStates];
  });

  return { states, alphabet, start, finals, nfaTrans };
}

/* ══════════════════════════════════════════════
   LIVE PREVIEW (updates NFA graph as user types)
══════════════════════════════════════════════ */
function livePreview() {
  const nfa    = parseFormNFA();
  const canvas = document.getElementById('nfa-preview-canvas');
  if (nfa.states.length > 0 && nfa.start) {
    drawNFAGraph(canvas, nfa);
  } else {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

/* ══════════════════════════════════════════════
   ERROR HANDLING
══════════════════════════════════════════════ */
function showError(msg) {
  const b = document.getElementById('error-box');
  b.textContent = '⚠  ' + msg;
  b.style.display = 'block';
}
function clearError() {
  document.getElementById('error-box').style.display = 'none';
}

/* ══════════════════════════════════════════════
   CONFIRM NFA — move to step 2
══════════════════════════════════════════════ */
function confirmNFA() {
  clearError();
  const nfa = parseFormNFA();

  if (!nfa.states.length)  { showError('Please enter at least one state.'); return; }
  if (!nfa.alphabet.length){ showError('Please enter the alphabet.'); return; }
  if (!nfa.start)          { showError('Please enter a start state.'); return; }
  if (!nfa.states.includes(nfa.start)) {
    showError(`Start state "${nfa.start}" is not in the states list.`); return;
  }
  for (const f of nfa.finals) {
    if (!nfa.states.includes(f)) {
      showError(`Final state "${f}" is not in the states list.`); return;
    }
  }

  currentNFA = nfa;
  showStep('step-confirm');

  // draw confirm NFA graph
  setTimeout(() => {
    drawNFAGraph(document.getElementById('nfa-confirm-canvas'), nfa);
    renderNFASummary(nfa);
  }, 60);
}

/* ══════════════════════════════════════════════
   NFA SUMMARY PANEL
══════════════════════════════════════════════ */
function renderNFASummary(nfa) {
  const el = document.getElementById('nfa-summary');

  const statesTags = nfa.states.map(s => {
    const cls = s === nfa.start ? 'pink' : nfa.finals.includes(s) ? 'green' : '';
    return `<span class="tag ${cls}">${s}</span>`;
  }).join('');

  const finalsTags = nfa.finals.length
    ? nfa.finals.map(f => `<span class="tag green">${f}</span>`).join('')
    : '<span style="color:#444">none</span>';

  // build transitions text
  const transLines = Object.entries(nfa.nfaTrans).map(([key, tos]) => {
    const [from, sym] = key.split('|');
    return `δ(${from}, ${sym}) = {${tos.join(', ')}}`;
  });

  el.innerHTML = `
    <div class="summary-row">
      <div class="summary-key">States (${nfa.states.length})</div>
      <div class="summary-val">${statesTags}</div>
    </div>
    <div class="summary-row">
      <div class="summary-key">Alphabet</div>
      <div class="summary-val">${nfa.alphabet.map(a => `<span class="tag">${a}</span>`).join('')}</div>
    </div>
    <div class="summary-row">
      <div class="summary-key">Start State</div>
      <div class="summary-val"><span class="tag pink">${nfa.start} ★</span></div>
    </div>
    <div class="summary-row">
      <div class="summary-key">Final States</div>
      <div class="summary-val">${finalsTags}</div>
    </div>
    <div class="summary-row">
      <div class="summary-key">Transitions</div>
      <div class="summary-val" style="font-size:0.75rem; line-height:1.9">
        ${transLines.length ? transLines.join('<br>') : '<span style="color:#444">none defined</span>'}
      </div>
    </div>
    <div class="summary-row">
      <div class="summary-key">Type</div>
      <div class="summary-val" style="color:var(--cyan-dim); font-size:0.75rem">
        ${nfa.alphabet.includes('ε') ? 'ε-NFA (has epsilon transitions)' : 'NFA (no epsilon transitions)'}
      </div>
    </div>
  `;
}

/* ══════════════════════════════════════════════
   RUN CONVERSION — subset construction
══════════════════════════════════════════════ */
function runConversion() {
  const { states, alphabet, start, finals, nfaTrans } = currentNFA;
  dfaResult = subsetConstruction(states, alphabet, start, finals, nfaTrans);

  showStep('step-output');

  setTimeout(() => {
    drawDFAGraph(document.getElementById('dfa-canvas'), dfaResult);
    renderDFAInfo(dfaResult);
    renderSubsetTable(dfaResult);
    renderTransitionTable(dfaResult);
  }, 60);
}

/* ══════════════════════════════════════════════
   DFA INFO PANEL
══════════════════════════════════════════════ */
function renderDFAInfo(result) {
  const { dfaStates, startKey, nonEps } = result;
  const el = document.getElementById('dfa-info-content');

  const allStates  = Object.values(dfaStates);
  const startInfo  = dfaStates[startKey];
  const finals     = allStates.filter(s => s.isFinal);
  const deadStates = allStates.filter(s => s.isDead);
  const midStates  = allStates.filter(s => !s.isFinal && !s.isDead && s.name !== startInfo.name);

  const tag = (s, cls='') => `<span class="tag ${cls}">${s}</span>`;

  el.innerHTML = `
    <div class="info-block">
      <div class="info-key">Start State</div>
      <div class="info-val">${tag(startInfo.name + ' ★', 'pink')}</div>
      <div class="info-note">NFA subset: {${startKey}}</div>
    </div>

    <div class="info-block">
      <div class="info-key">Final States (${finals.length})</div>
      <div class="info-val">
        ${finals.length
          ? finals.map(s => `${tag(s.name, 'green')}<br><span class="info-note" style="margin-left:6px">subset: {${s.states.join(', ')}}</span>`).join('')
          : '<span style="color:#444">none</span>'}
      </div>
    </div>

    <div class="info-block">
      <div class="info-key">All DFA States (${allStates.length})</div>
      <div class="info-val">
        ${allStates.map(s =>
          s.isDead ? tag(s.name, 'gray') :
          s.isFinal ? tag(s.name, 'green') :
          s.name === startInfo.name ? tag(s.name, 'pink') :
          tag(s.name)
        ).join('')}
      </div>
    </div>

    <div class="info-block">
      <div class="info-key">Alphabet</div>
      <div class="info-val">${nonEps.map(a => tag(a)).join('')}</div>
    </div>

    ${deadStates.length ? `
    <div class="info-block">
      <div class="info-key">Dead / Trap States</div>
      <div class="info-val">${tag('∅', 'gray')}</div>
      <div class="info-note">[trap state — added by subset construction. once entered, cannot reach a final state]</div>
    </div>` : ''}

    <div class="info-block">
      <div class="info-key">NFA → DFA State Mapping</div>
      <div class="info-val" style="font-size:0.72rem; line-height:2">
        ${allStates.map(s =>
          `<span style="color:var(--cyan-dim)">${s.name}</span> = {${s.states.join(', ') || '∅'}}`
        ).join('<br>')}
      </div>
    </div>
  `;
}

/* ══════════════════════════════════════════════
   SUBSET CONSTRUCTION STEP TABLE
══════════════════════════════════════════════ */
function renderSubsetTable(result) {
  const { dfaStates, steps, startKey, nonEps } = result;
  const tbl = document.getElementById('step-table');
  tbl.innerHTML = '';

  // header
  const thead = document.createElement('thead');
  thead.innerHTML = `<tr>
  <th>DFA State</th>
  <th>NFA Subset</th>
  <th>Accepts?</th>
  ${nonEps.map(a => `<th>δ(state, ${a})</th>`).join('')}
</tr>`;
  tbl.appendChild(thead);

  const tbody = document.createElement('tbody');
  steps.forEach(step => {
    const info = dfaStates[step.key];
    if (!info) return;
    const isStart = step.key === startKey;
    const subsetLabel = step.key === '∅' ? '∅' : `{${step.key}}`;

    let row = `<tr>
      <td class="${isStart ? 'is-start' : info.isFinal ? 'is-final' : ''}">${info.name}${isStart ? ' ★' : ''}</td>
      <td>${subsetLabel}</td>
      <td class="${step.isFinal ? 'yes' : 'no'}">${step.isFinal ? '✓ FINAL' : '—'}</td>
      ${nonEps.map(a => {
        const destKey  = step.transitions[a];
        const destInfo = destKey ? dfaStates[destKey] : null;
        const destName = destInfo ? destInfo.name : '∅';
        const isDead   = !destKey || destKey === '∅';
        return `<td class="${isDead ? 'is-dead' : ''}">${destName}</td>`;
      }).join('')}
    </tr>`;
    tbody.innerHTML += row;
  });
  tbl.appendChild(tbody);
}

/* ══════════════════════════════════════════════
   DFA TRANSITION TABLE
══════════════════════════════════════════════ */
function renderTransitionTable(result) {
  const { dfaStates, dfaTrans, startKey, nonEps } = result;
  const tbl = document.getElementById('trans-table');
  tbl.innerHTML = '';

  const thead = document.createElement('thead');
  thead.innerHTML = `<tr>
    <th>State</th>
    <th>Type</th>
    ${nonEps.map(a => `<th>${a}</th>`).join('')}
  </tr>`;
  tbl.appendChild(thead);

  const tbody = document.createElement('tbody');
  Object.entries(dfaStates).forEach(([key, info]) => {
    const isStart = key === startKey;
    const type    = info.isDead ? 'Dead/Trap' : isStart && info.isFinal ? 'Start + Final' :
                    isStart ? 'Start' : info.isFinal ? 'Final' : 'Middle';
    const typeCls = info.isDead ? 'is-dead' : isStart ? 'is-start' : info.isFinal ? 'is-final' : '';

    let row = `<tr>
      <td class="${typeCls}">${info.name}${isStart ? ' ★' : ''}</td>
      <td class="${typeCls}">${type}</td>
      ${nonEps.map(a => {
        const destKey  = dfaTrans[key + '|' + a];
        const destInfo = destKey ? dfaStates[destKey] : null;
        const destName = destInfo ? destInfo.name : '∅';
        const isDead   = !destKey || destKey === '∅';
        return `<td class="${isDead ? 'is-dead' : ''}">${destName}</td>`;
      }).join('')}
    </tr>`;
    tbody.innerHTML += row;
  });
  tbl.appendChild(tbody);
}

/* ══════════════════════════════════════════════
   PRESETS
══════════════════════════════════════════════ */
function clearTransRows() {
  document.getElementById('trans-list').innerHTML = '';
  transRowId = 0;
}

function loadPreset(name) {
  clearTransRows();
  if (name === 'none') {
  document.getElementById('inp-states').value = '';
  document.getElementById('inp-alpha').value  = '';
  document.getElementById('inp-start').value  = '';
  document.getElementById('inp-finals').value = '';
  addTransRow();
  livePreview();
  return;
}
  const presets = {
    endsAB: {
      states: 'q0, q1, q2', alpha: 'a, b',
      start: 'q0', finals: 'q2',
      trans: [['q0','a','q0, q1'],['q0','b','q0'],['q1','b','q2']]
    },
    even0: {
      states: 'q0, q1', alpha: '0, 1',
      start: 'q0', finals: 'q0',
      trans: [['q0','0','q1'],['q0','1','q0'],['q1','0','q0'],['q1','1','q1']]
    },
    epsilon: {
      states: 'q0, q1, q2', alpha: 'a, b, ε',
      start: 'q0', finals: 'q2',
      trans: [['q0','ε','q1'],['q1','a','q1'],['q1','b','q2'],['q2','a','q2']]
    },
  };
  const p = presets[name];
  document.getElementById('inp-states').value = p.states;
  document.getElementById('inp-alpha').value  = p.alpha;
  document.getElementById('inp-start').value  = p.start;
  document.getElementById('inp-finals').value = p.finals;
  p.trans.forEach(([f, s, t]) => addTransRow(f, s, t));
  livePreview();
}

/* ══════════════════════════════════════════════
   INIT — start with one empty transition row
══════════════════════════════════════════════ */
window.addEventListener('DOMContentLoaded', () => {
  addTransRow();
});