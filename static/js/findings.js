/* Cross-VLM Findings — coverage matrix.
   Rows = VLMs (extensible). Cols = canonical physics types (bounded:
   kinematics, dynamics, material_mechanics, fluid_mechanics,
   conservation_laws, optics, thermodynamics). 'statics' is dropped.
   Each cell shows the fraction of atomics in that type covered by
   the VLM. Hover to see the per-atomic breakdown. */

const F_DROPPED_TYPES = new Set(['statics']);

const F_escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const F_prettyName = (s) => (s || '').replace(/_/g, ' ');

fetch('static/data/atomic_matrix.json')
  .then(r => r.json())
  .then(data => renderMatrix(data));

function renderMatrix(data) {
  const root = document.getElementById('atomic-matrix');
  if (!root) return;
  root.innerHTML = '';

  // Active type list (drop statics)
  const types = data.types.filter(t => !F_DROPPED_TYPES.has(t));

  // Atomics grouped by type for quick lookup
  const atomicsByType = {};
  types.forEach(t => { atomicsByType[t] = []; });
  data.atomics.forEach(a => {
    if (atomicsByType[a.type]) atomicsByType[a.type].push(a);
  });

  // Build the table
  const tbl = document.createElement('table');
  tbl.className = 'coverage-matrix-table';

  // Header row
  const thead = document.createElement('thead');
  const trHead = document.createElement('tr');
  ['', ''].forEach(() => {
    const th = document.createElement('th');
    th.className = 'corner';
    trHead.appendChild(th);
  });
  types.forEach(t => {
    const th = document.createElement('th');
    th.className = 'type-col-head';
    const total = atomicsByType[t].length;
    th.innerHTML = `
      <div class="type-name">${F_prettyName(t)}</div>
      <div class="type-denom">/${total}</div>`;
    trHead.appendChild(th);
  });
  thead.appendChild(trHead);
  tbl.appendChild(thead);

  // Body rows
  const tbody = document.createElement('tbody');
  data.vlms.forEach(v => {
    const tr = document.createElement('tr');

    // VLM display + family
    const tdName = document.createElement('td');
    tdName.className = 'vlm-row-head';
    tdName.innerHTML = `
      <span class="vlm-rank">#${v.rank}</span>
      <span class="vlm-color-dot" style="background:${v.color}"></span>
      <span class="vlm-display-name">${F_escapeHtml(v.display)}</span>`;
    tr.appendChild(tdName);

    // Family chip
    const tdFam = document.createElement('td');
    tdFam.className = 'vlm-family-chip-cell';
    tdFam.innerHTML = `<span class="vlm-family-chip"
                              style="color:${v.color};border-color:${v.color}40">
                         ${F_escapeHtml(v.family)}
                       </span>`;
    tr.appendChild(tdFam);

    // For each type, build a coverage cell
    const matrix = data.matrix[v.short] || {};
    types.forEach(t => {
      const atomics = atomicsByType[t];
      const total = atomics.length;

      const coveredAtomics = [];
      const missingAtomics = [];
      atomics.forEach(a => {
        const entries = matrix[a.name];
        if (entries && entries.length) {
          coveredAtomics.push({ atomic: a, entries });
        } else {
          missingAtomics.push(a);
        }
      });
      const n = coveredAtomics.length;

      const td = document.createElement('td');
      td.className = 'coverage-cell';
      const ratio = total > 0 ? n / total : 0;
      td.style.setProperty('--coverage', ratio.toFixed(3));
      td.classList.add(
        n === 0 ? 'cov-zero' :
        ratio < 0.5 ? 'cov-low' :
        ratio < 1.0 ? 'cov-mid' : 'cov-full'
      );

      td.innerHTML = `
        <span class="cov-frac"><strong>${n}</strong>/${total}</span>
        ${buildCovTooltip(v, t, coveredAtomics, missingAtomics)}`;
      td.tabIndex = 0;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  tbl.appendChild(tbody);
  root.appendChild(tbl);
}

function buildCovTooltip(vlm, type, covered, missing) {
  const head = `
    <div class="cell-tip-head">
      <strong>${F_escapeHtml(vlm.display)}</strong>
      <span class="muted">${F_escapeHtml(vlm.family)}</span>
    </div>
    <div class="cell-tip-atomic">
      <em>${F_prettyName(type)}</em> coverage:
      <strong>${covered.length} / ${covered.length + missing.length}</strong>
    </div>`;

  const covBlocks = covered.map(c => {
    // Pick the first dim (primary one) for the verdict colour
    const e = c.entries[0];
    return `
      <div class="cell-tip-dim">
        <div class="cell-tip-dim-head">
          <span class="dim-row-name">
            <span class="cov-mark">✓</span>
            ${F_prettyName(c.atomic.name)}
          </span>
          <span class="verdict-${e.verdict}">${e.verdict}</span>
        </div>
        <div class="cell-tip-dim-defn">
          via dim <em>${F_escapeHtml(F_prettyName(e.dim_name))}</em>
        </div>
      </div>`;
  }).join('');

  const missBlocks = missing.map(a => `
    <div class="cell-tip-dim cell-tip-miss">
      <span class="cov-mark cov-miss">✗</span>
      <span class="muted">${F_prettyName(a.name)}</span> — not covered
    </div>`).join('');

  return `<div class="cell-tip">${head}${covBlocks}${missBlocks}</div>`;
}
