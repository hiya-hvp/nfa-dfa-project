/* ══════════════════════════════════════════════
   NFA.JS — Subset Construction Algorithm
   Exports: subsetConstruction()
══════════════════════════════════════════════ */

function parseList(s) {
  return s.split(',').map(x => x.trim()).filter(Boolean);
}

/* Epsilon closure of a set of states */
function epsilonClosure(states, nfaTrans) {
  const closure = new Set(states);
  const stack   = [...states];
  while (stack.length) {
    const s   = stack.pop();
    const epsSym = nfaTrans[s + '|ε'] ? 'ε' : 'e';
const key = s + '|' + epsSym;
    if (nfaTrans[key]) {
      nfaTrans[key].forEach(t => {
        if (!closure.has(t)) { closure.add(t); stack.push(t); }
      });
    }
  }
  return [...closure].sort();
}

/* Move: states reachable from S on symbol (no ε-closure) */
function move(states, sym, nfaTrans) {
  const result = new Set();
  states.forEach(s => {
    const key = s + '|' + sym;
    if (nfaTrans[key]) nfaTrans[key].forEach(t => result.add(t));
  });
  return [...result];
}

function setKey(arr) {
  return arr.length ? arr.slice().sort().join(',') : '∅';
}

/* ── Main Algorithm ── */
function subsetConstruction(nfaStates, alphabet, start, nfaFinals, nfaTrans) {
  const nonEps = alphabet.filter(a => a !== 'ε' && a !== 'e');
  const startStates = epsilonClosure([start], nfaTrans);
  const startKey    = setKey(startStates);

  const dfaStates = {};  // key → { states, isFinal, name, isDead }
  const dfaTrans  = {};  // "fromKey|sym" → destKey
  const steps     = [];  // for step-by-step table
  const queue     = [startStates];
  const visited   = new Set([startKey]);
  let   nameIdx   = 0;

  function registerState(key, statesArr) {
    if (!dfaStates[key]) {
      const isFinal = statesArr.some(s => nfaFinals.includes(s));
      const isDead  = key === '∅';
      dfaStates[key] = {
        states:  statesArr,
        isFinal,
        isDead,
        name: isDead ? '∅' : 'D' + nameIdx++,
      };
    }
    return dfaStates[key];
  }

  registerState(startKey, startStates);

  while (queue.length) {
    const current = queue.shift();
    const curKey  = setKey(current);
    registerState(curKey, current);

    const step = {
      key:         curKey,
      transitions: {},
      isFinal:     current.some(s => nfaFinals.includes(s)),
      isStart:     curKey === startKey,
    };

    nonEps.forEach(sym => {
      const moved    = move(current, sym, nfaTrans);
      const closed   = epsilonClosure(moved, nfaTrans);
      const destKey  = setKey(closed);

      registerState(destKey, closed);

      if (!visited.has(destKey)) {
        visited.add(destKey);
        queue.push(closed);
      }

      dfaTrans[curKey + '|' + sym] = destKey;
      step.transitions[sym]        = destKey;
    });

    steps.push(step);
  }

  return { dfaStates, dfaTrans, steps, startKey, nonEps };
}