/* Examples by category — just the 2 typical videos per type, no VLM error
   blocks. Picker pills on top switch categories. */

const CAT_DROPPED_TYPES = new Set(['statics']);

let catData;
let catActiveType;

const C_escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const C_prettyName = (s) => (s || '').replace(/_/g, ' ');

fetch('static/data/videos_by_type.json')
  .then(r => r.json())
  .then(d => {
    catData = d;
    catData.types = d.types.filter(t => !CAT_DROPPED_TYPES.has(t));
    catActiveType = catData.types[0];
    renderCatPicker();
    renderCatExamples();
  });

function renderCatPicker() {
  const picker = document.getElementById('cat-picker');
  if (!picker) return;
  picker.innerHTML = '';
  catData.types.forEach(t => {
    const btn = document.createElement('button');
    btn.className = 'cat-pill' + (t === catActiveType ? ' active' : '');
    btn.dataset.type = t;
    btn.textContent = C_prettyName(t);
    btn.onclick = () => {
      catActiveType = t;
      document.querySelectorAll('.cat-pill').forEach(b =>
        b.classList.toggle('active', b.dataset.type === t));
      renderCatExamples();
    };
    picker.appendChild(btn);
  });
}

function renderCatExamples() {
  const wrap = document.getElementById('cat-examples');
  if (!wrap) return;
  const videos = catData.by_type[catActiveType] || [];
  if (videos.length === 0) {
    wrap.innerHTML = '<p class="cat-no-examples">No examples found for this category.</p>';
    return;
  }
  wrap.innerHTML = videos.map(renderOneCard).join('');
}

function renderOneCard(v) {
  return `
    <div class="cat-card">
      <video class="cat-video"
             src="static/videos/${v.video_name}.mp4"
             autoplay loop muted playsinline
             onerror="this.style.display='none'; this.nextElementSibling.style.display='block'"></video>
      <div class="cat-video-fallback" style="display:none">
        <div class="fallback-icon">📹</div>
        <div class="fallback-name">${v.video_name}.mp4</div>
      </div>
      <div class="cat-prompt-block">
        <div class="cat-prompt-label">Prompt</div>
        <div class="cat-prompt">${C_escapeHtml(v.prompt)}</div>
      </div>
    </div>
  `;
}
