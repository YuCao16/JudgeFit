/* Leaderboard table — DataTables + family filter + hoverable
   refined-taxonomy dim chips (definition + verdict on hover). */

const fmt = (v, fixed = 3) =>
  v === null || v === undefined ? '—' : (typeof v === 'number' ? v.toFixed(fixed) : v);

const fmtGain = (v) => {
  if (v === null || v === undefined) return '<span class="gain-zero">—</span>';
  const cls = v > 0.005 ? 'gain-pos' : v < -0.005 ? 'gain-neg' : 'gain-zero';
  const sign = v > 0 ? '+' : '';
  return `<span class="${cls}">${sign}${v.toFixed(3)}</span>`;
};

const rankClass = (r) => r === 1 ? 'rank-1' : r === 2 ? 'rank-2' : r === 3 ? 'rank-3' : '';

const prettyDim = (name) => (name || '').replace(/_/g, ' ');

const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

let dt;
let lbData;
let perVlmData;
let activeFamily = 'all';

Promise.all([
  fetch('static/data/leaderboard.json').then(r => r.json()),
  fetch('static/data/per_vlm.json').then(r => r.json()),
]).then(([lb, pv]) => {
  lbData = lb;
  perVlmData = pv;
  renderTable();
  renderFamilyFilter();
});

function renderDimChips(short) {
  const vlm = perVlmData[short];
  if (!vlm) return '';
  return vlm.refined_dims.map(d => {
    const verdict = d.verdict || '—';
    const beta  = (d.beta_std    ?? null) !== null ? d.beta_std.toFixed(3)    : '—';
    const rho   = (d.spearman_dim ?? null) !== null ? d.spearman_dim.toFixed(3) : '—';
    const defn  = escapeHtml(d.definition || '');
    const tipHtml = `
      <div class="dim-tip">
        <div class="dim-tip-defn">${defn}</div>
        <div class="dim-tip-row">
          <span class="dim-tip-verdict verdict-${verdict}">${verdict}</span>
          <span class="dim-tip-stat">β = ${beta}</span>
          <span class="dim-tip-stat">ρ = ${rho}</span>
        </div>
      </div>`;
    return `
      <span class="dim-chip verdict-bg-${verdict}" tabindex="0">
        ${escapeHtml(prettyDim(d.name))}
        ${tipHtml}
      </span>`;
  }).join('');
}

function renderTable() {
  const rows = lbData
    .filter(r => activeFamily === 'all' || r.family === activeFamily)
    .map(r => [
      `<span class="${rankClass(r.rank)}">${r.rank}</span>`,
      `<strong>${r.display}</strong>`,
      `<span class="family-dot" style="background:${r.color}"></span>${r.family}`,
      `<span class="metric">${fmt(r.phygen)}</span>`,
      `<span class="metric">${fmt(r.seed)}</span>`,
      `<span class="metric"><strong>${fmt(r.refine)}</strong></span>`,
      fmtGain(r.gain_phygen),
      `<div class="dim-chips-cell">${renderDimChips(r.vlm)}</div>`,
    ]);

  if (dt) dt.destroy();

  $('#leaderboard-table tbody').empty();
  rows.forEach(row => {
    const tr = $('<tr>');
    row.forEach(cell => tr.append($('<td>').html(cell)));
    $('#leaderboard-table tbody').append(tr);
  });

  // Right-align numeric columns
  $('#leaderboard-table tbody td').each(function (i) {
    const col = i % 8;
    if ([0, 3, 4, 5, 6].includes(col)) $(this).addClass('tc');
  });

  dt = $('#leaderboard-table').DataTable({
    paging: false,
    info: false,
    searching: false,
    order: [[0, 'asc']],                         // default by rank; data is pre-sorted by Refine
    autoWidth: false,
    columnDefs: [
      { targets: [0, 3, 4, 5, 6], className: 'tc' },
      { targets: [1, 2], orderable: false },     // VLM + Family not sortable
      { targets: [7], orderable: false, className: 'col-dims' },
    ],
  });
}

function renderFamilyFilter() {
  const families = [...new Set(lbData.map(r => r.family))].sort();
  const container = document.getElementById('family-filter');
  container.innerHTML = '';

  const allBtn = document.createElement('button');
  allBtn.className = 'family-pill active';
  allBtn.dataset.family = 'all';
  allBtn.textContent = 'All';
  allBtn.onclick = () => setFamily('all');
  container.appendChild(allBtn);

  families.forEach(f => {
    const color = lbData.find(r => r.family === f).color;
    const btn = document.createElement('button');
    btn.className = 'family-pill';
    btn.dataset.family = f;
    btn.innerHTML = `<span class="family-dot" style="background:${color}"></span>${f}`;
    btn.onclick = () => setFamily(f);
    container.appendChild(btn);
  });
}

function setFamily(family) {
  activeFamily = family;
  document.querySelectorAll('.family-pill').forEach(b =>
    b.classList.toggle('active', b.dataset.family === family));
  renderTable();
}

