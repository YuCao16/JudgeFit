/* Interactive hero radar — two side-by-side Plotly polar charts.
   User clicks VLM pills to toggle each polygon on the radar. */

const RADAR_DEFAULT_SELECTED = new Set([
  "gemini3flashthink",
  "gemma4-31b",
  "qwen3-vl-8b-instruct",
  "mimov2think",
  "rekaedge",
  "glm46v",
]);

let radarData;
let selected = new Set(RADAR_DEFAULT_SELECTED);

fetch('static/data/radar_data.json')
  .then(r => r.json())
  .then(data => {
    radarData = data;
    renderPicker();
    renderRadars();
  });

function makeTraces(scoreKey, dims, labels) {
  return radarData.vlms
    .filter(v => selected.has(v.short))
    .map(v => ({
      type: 'scatterpolar',
      r: [...v[scoreKey], v[scoreKey][0]],
      theta: [...labels, labels[0]],
      mode: 'lines+markers',
      name: v.display,
      line: { color: v.color, width: 2.5 },
      marker: { color: v.color, size: 7 },
      fill: 'toself',
      fillcolor: hexToRgba(v.color, 0.10),
      hovertemplate: '<b>' + v.display + '</b><br>%{theta}: %{r:.2f}<extra></extra>',
    }));
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function commonLayout(title) {
  // Compute a shared vmax across BOTH charts so the two radars are
  // visually comparable, scaled by the currently selected VLMs only.
  const visibleVLMs = radarData.vlms.filter(v => selected.has(v.short));
  const allVals = visibleVLMs.flatMap(v => [...v.phygen, ...v.canonical]);
  const vmax = allVals.length
    ? Math.max(...allVals) * 1.05
    : 5;

  return {
    title: { text: title, font: { size: 16, family: "'Google Sans', sans-serif" } },
    polar: {
      radialaxis: {
        visible: true,
        range: [0, vmax],
        tickfont: { size: 10, color: '#777' },
        gridcolor: '#e2e8f0',
      },
      angularaxis: {
        tickfont: { size: 12, family: "'Google Sans', sans-serif", color: '#333' },
        gridcolor: '#e2e8f0',
        linecolor: '#bbb',
      },
      bgcolor: 'rgba(0,0,0,0)',
    },
    showlegend: false,
    margin: { l: 50, r: 50, t: 60, b: 30 },
    height: 460,
    paper_bgcolor: 'rgba(0,0,0,0)',
    font: { family: "'Google Sans', sans-serif" },
  };
}

function renderRadars() {
  const phygenTraces = makeTraces('phygen', radarData.phygen_dims, radarData.phygen_labels);
  const canonicalTraces = makeTraces('canonical', radarData.canonical_dims, radarData.canonical_labels);

  const config = {
    displayModeBar: false,
    responsive: true,
  };

  Plotly.react('radar-phygen', phygenTraces, commonLayout('phygen 4-domain'), config);
  Plotly.react('radar-canonical', canonicalTraces, commonLayout('JudgeFit refined 5-type'), config);

  // Force resize so Plotly picks up the actual flex width
  requestAnimationFrame(() => {
    Plotly.Plots.resize(document.getElementById('radar-phygen'));
    Plotly.Plots.resize(document.getElementById('radar-canonical'));
  });
}

// Resize on viewport changes too
window.addEventListener('resize', () => {
  if (!radarData) return;
  Plotly.Plots.resize(document.getElementById('radar-phygen'));
  Plotly.Plots.resize(document.getElementById('radar-canonical'));
});

function renderPicker() {
  const picker = document.getElementById('radar-picker');
  if (!picker) return;
  picker.innerHTML = '';                  // guard against duplicates

  const pillsRow = document.createElement('div');
  pillsRow.className = 'radar-pills';

  // Sort: by family then display
  const sorted = [...radarData.vlms].sort((a, b) =>
    a.family.localeCompare(b.family) || a.display.localeCompare(b.display)
  );

  sorted.forEach(v => {
    const pill = document.createElement('button');
    pill.className = 'radar-pill';
    pill.dataset.short = v.short;
    pill.style.setProperty('--vlm-color', v.color);
    pill.innerHTML = `<span class="vlm-color-dot" style="background:${v.color}"></span>${v.display}`;
    pill.onclick = () => {
      if (selected.has(v.short)) selected.delete(v.short);
      else selected.add(v.short);
      updatePillStates();
      renderRadars();
    };
    pillsRow.appendChild(pill);
  });
  picker.appendChild(pillsRow);

  updatePillStates();
}

function updatePillStates() {
  document.querySelectorAll('.radar-pill').forEach(p => {
    p.classList.toggle('selected', selected.has(p.dataset.short));
  });
}
