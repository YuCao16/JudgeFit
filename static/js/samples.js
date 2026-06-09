/* Same Video, Different Eyes —
   Left column: <video> + prompt + sample picker.
   Right column: VLM error blocks (default 4 curated VLMs, "show more" expands). */

// Number of VLMs to show by default; selected dynamically as the top-N
// by refine spearman in the leaderboard.
const SAMPLE_DEFAULT_COUNT = 4;

let samplesData;
let vlmRefineMap;            // short → refine score (for sorting)
let activeSample = 0;
let showAllVLMs = false;

Promise.all([
  fetch('static/data/sample_comparisons.json').then(r => r.json()),
  fetch('static/data/leaderboard.json').then(r => r.json()),
]).then(([samples, lb]) => {
  samplesData = samples;
  vlmRefineMap = Object.fromEntries(lb.map(r => [r.vlm, r.refine]));
  renderAll();
});

function renderAll() {
  renderSamplePicker();
  renderSample(activeSample);
}

function renderSamplePicker() {
  const picker = document.getElementById('sample-picker');
  picker.innerHTML = '';
  samplesData.forEach((s, i) => {
    const btn = document.createElement('button');
    btn.className = 'sample-pill' + (i === activeSample ? ' active' : '');
    btn.textContent = `Video ${i + 1}`;
    btn.title = s.prompt;
    btn.onclick = () => {
      activeSample = i;
      showAllVLMs = false;
      document.querySelectorAll('.sample-pill').forEach((b, j) =>
        b.classList.toggle('active', j === i));
      renderSample(i);
    };
    picker.appendChild(btn);
  });
}

function renderSample(idx) {
  const s = samplesData[idx];
  const display = document.getElementById('sample-display');

  // Sort all VLMs by refine spearman desc (matches leaderboard order)
  const sortedVlms = Object.entries(s.vlms).sort(([sa], [sb]) => {
    const ra = vlmRefineMap[sa] ?? -Infinity;
    const rb = vlmRefineMap[sb] ?? -Infinity;
    return rb - ra;
  });

  // Default = top-N by refine; "show more" reveals the rest.
  const defaultEntries = sortedVlms.slice(0, SAMPLE_DEFAULT_COUNT);
  const otherEntries   = sortedVlms.slice(SAMPLE_DEFAULT_COUNT);

  const shownEntries = showAllVLMs
    ? sortedVlms
    : defaultEntries;

  const blocks = shownEntries.map(([short, vlm]) => {
    const errs = vlm.errors.map(e => {
      // ── severity → /5 score ───────────────────────────────────────
      const sev = (e.severity || '').toLowerCase().trim();
      const sevToScore = {
        severe:    5,
        moderate:  3,
        minor:     1,
        mild:      1,
        '严重':    5,
        '中度':    3,
        '轻微':    1,
      };
      const score = sevToScore[sev];
      const sevKey   = score === 5 ? 'severe' : score === 3 ? 'moderate' : score === 1 ? 'minor' : 'unknown';
      const labelTxt = score === 5 ? 'severe'
                     : score === 3 ? 'moderate'
                     : score === 1 ? 'minor'
                     : (e.severity || '');
      const sevTag = score !== undefined
        ? `<span class="error-severity sev-${sevKey}">
             <span class="sev-label">${labelTxt}</span>
             <span class="sev-score">${score}/5</span>
           </span>`
        : '';

      // ── principle → (rule name) + (explanation) ─────────────────
      // Split only on a dash that has whitespace on BOTH sides so we don't
      // chop words like "action-reaction". Em-dash, en-dash or " - " all OK.
      let ruleName = '', ruleExpl = '';
      const principle = (e.principle || '').trim();
      if (principle) {
        const splitMatch = principle.match(/^(.+?)\s+[—–\-]\s+(.+)$/);
        if (splitMatch && splitMatch[1].length < 120) {
          ruleName = splitMatch[1].trim();
          ruleExpl = splitMatch[2].trim();
        } else {
          ruleName = principle;
        }
      }
      const ruleTag = ruleName
        ? `<span class="error-rule">${escapeHtmlS(ruleName)}</span>`
        : '';
      const explTxt = ruleExpl
        ? `<span class="error-rule-expl">${escapeHtmlS(ruleExpl)}</span>`
        : '';

      return `
        <div class="error-item">
          <div class="error-meta-row">
            ${ruleTag}${sevTag}${explTxt}
          </div>
          <div class="error-what">${escapeHtmlS(e.what)}</div>
        </div>`;
    }).join('');

    return `
      <div class="vlm-error-block" style="--vlm-color:${vlm.color}">
        <div class="vlm-error-block-header">
          <span class="vlm-error-block-name">${vlm.display}</span>
          <span class="vlm-family-small">${vlm.family}</span>
        </div>
        ${errs}
      </div>
    `;
  }).join('');

  const moreBtn = otherEntries.length > 0
    ? `<button class="show-more-btn" onclick="toggleShowAllVLMs()">
         ${showAllVLMs
           ? `▴ Show fewer (back to ${defaultEntries.length})`
           : `▾ Show ${otherEntries.length} more VLMs (showing ${defaultEntries.length} of ${sortedVlms.length})`}
       </button>`
    : '';

  // Left column: video + prompt + picker
  // Right column: VLM errors
  display.innerHTML = `
    <div class="sample-grid">
      <div class="sample-video-pane">
        <video class="sample-video"
               src="static/videos/${s.video_name}.mp4"
               autoplay loop muted playsinline
               onerror="this.style.display='none'; this.nextElementSibling.style.display='block'"></video>
        <div class="sample-video-fallback" style="display:none">
          <div class="fallback-icon">📹</div>
          <div class="fallback-name">${s.video_name}.mp4</div>
          <div class="fallback-note">Video file not yet uploaded.</div>
        </div>
        <div class="sample-prompt-block">
          <div class="sample-prompt-label">Prompt</div>
          <div class="sample-prompt">${escapeHtmlS(s.prompt)}</div>
        </div>
      </div>
      <div class="sample-errors-pane">
        ${blocks}
        ${moreBtn}
      </div>
    </div>
  `;
}

function toggleShowAllVLMs() {
  showAllVLMs = !showAllVLMs;
  renderSample(activeSample);
}

function escapeHtmlS(s) {
  if (!s) return '';
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
