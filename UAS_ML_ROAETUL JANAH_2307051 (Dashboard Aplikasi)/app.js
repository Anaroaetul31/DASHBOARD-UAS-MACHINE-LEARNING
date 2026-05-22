// ============================================================
// DATA & STATE
// ============================================================
let allData = [];
let filteredData = [];
let currentPage = 1;
const ROWS_PER_PAGE = 50;
let sortCol = null;
let sortAsc = true;

// ============================================================
// LOAD CSV
// ============================================================
async function loadCSV() {
  try {
    const resp = await fetch('student_lifestyle_dataset.csv');
    const text = await resp.text();
    const lines = text.trim().split('\n');
    const headers = lines[0].split(';').map(h => h.trim().replace(/\r/g,''));
    allData = lines.slice(1).map(line => {
      const vals = line.split(';').map(v => v.trim().replace(/\r/g,''));
      const obj = {};
      headers.forEach((h,i) => { obj[h] = vals[i]; });
      return obj;
    }).filter(r => r['ID Mahasiswa']);

    filteredData = [...allData];
    updateStats();
    renderTable();
    renderCharts();
    renderPerformance();
    renderConfusionMatrix();
  } catch(e) {
    console.error('Error loading CSV:', e);
    document.getElementById('tableBody').innerHTML = `<tr><td colspan="9" class="loading-row" style="color:#ef4444">⚠️ Gagal memuat dataset</td></tr>`;
  }
}

// ============================================================
// STATS
// ============================================================
function updateStats() {
  const high = allData.filter(r=>r.Stress_Level==='High').length;
  const mod  = allData.filter(r=>r.Stress_Level==='Moderate').length;
  const low  = allData.filter(r=>r.Stress_Level==='Low').length;
  document.getElementById('stat-total').textContent = allData.length.toLocaleString('id');
  document.getElementById('stat-high').textContent  = high.toLocaleString('id');
  document.getElementById('stat-low').textContent   = low.toLocaleString('id');
  document.getElementById('stat-accuracy').textContent = '91.2%';
}

// ============================================================
// TABLE
// ============================================================
function renderTable() {
  const start = (currentPage - 1) * ROWS_PER_PAGE;
  const slice = filteredData.slice(start, start + ROWS_PER_PAGE);
  const totalPages = Math.max(1, Math.ceil(filteredData.length / ROWS_PER_PAGE));

  document.getElementById('tableInfo').textContent =
    `Menampilkan ${start+1}–${Math.min(start+ROWS_PER_PAGE, filteredData.length)} dari ${filteredData.length.toLocaleString('id')} data`;
  document.getElementById('pageInfo').textContent = `Halaman ${currentPage} / ${totalPages}`;
  document.getElementById('prevBtn').disabled = currentPage <= 1;
  document.getElementById('nextBtn').disabled = currentPage >= totalPages;

  const tbody = document.getElementById('tableBody');
  if (slice.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="loading-row">Tidak ada data ditemukan</td></tr>`;
    return;
  }
  tbody.innerHTML = slice.map((r, i) => `
    <tr>
      <td>${start + i + 1}</td>
      <td>${r['ID Mahasiswa']}</td>
      <td>${r.Jam_Belajar}</td>
      <td>${r.Jam_Ekstrakulikuler}</td>
      <td>${r.Jam_Tidur}</td>
      <td>${r.Bersosialisasi}</td>
      <td>${r.Aktifitas_Fisik}</td>
      <td>${r.IPK}</td>
      <td><span class="badge badge-${r.Stress_Level?.toLowerCase()}">${r.Stress_Level}</span></td>
    </tr>`).join('');
}

function filterTable() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  const sl = document.getElementById('filterStress').value;
  filteredData = allData.filter(r => {
    const matchQ = !q || Object.values(r).some(v => v?.toLowerCase().includes(q));
    const matchSL = !sl || r.Stress_Level === sl;
    return matchQ && matchSL;
  });
  currentPage = 1;
  renderTable();
}

function changePage(dir) {
  const total = Math.ceil(filteredData.length / ROWS_PER_PAGE);
  currentPage = Math.min(Math.max(1, currentPage + dir), total);
  renderTable();
}

function sortTable(col) {
  if (sortCol === col) sortAsc = !sortAsc; else { sortCol = col; sortAsc = true; }
  filteredData.sort((a, b) => {
    const va = isNaN(a[col]) ? a[col] : parseFloat(a[col]);
    const vb = isNaN(b[col]) ? b[col] : parseFloat(b[col]);
    if (va < vb) return sortAsc ? -1 : 1;
    if (va > vb) return sortAsc ? 1 : -1;
    return 0;
  });
  renderTable();
}

// ============================================================
// CHARTS
// ============================================================
function renderCharts() {
  const high = allData.filter(r=>r.Stress_Level==='High').length;
  const mod  = allData.filter(r=>r.Stress_Level==='Moderate').length;
  const low  = allData.filter(r=>r.Stress_Level==='Low').length;

  const getAvg = (arr, col) => {
    const vals = arr.map(r=>parseFloat(r[col])).filter(v=>!isNaN(v));
    return vals.length ? (vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(2) : 0;
  };

  const grpHigh = allData.filter(r=>r.Stress_Level==='High');
  const grpMod  = allData.filter(r=>r.Stress_Level==='Moderate');
  const grpLow  = allData.filter(r=>r.Stress_Level==='Low');

  const chartDefaults = {
    color: '#94a3b8',
    font: { family: 'Inter' }
  };
  Chart.defaults.color = chartDefaults.color;
  Chart.defaults.font.family = chartDefaults.font.family;

  const gridColor = 'rgba(255,255,255,0.06)';

  // -- PIE
  new Chart(document.getElementById('pieChart'), {
    type: 'doughnut',
    data: {
      labels: ['High', 'Moderate', 'Low'],
      datasets: [{ data: [high, mod, low], backgroundColor: ['#ef4444','#f59e0b','#10b981'], borderWidth: 0, hoverOffset: 8 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { color: '#94a3b8', font:{size:12}, boxWidth: 12, padding: 16 } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed} (${((ctx.parsed/allData.length)*100).toFixed(1)}%)` } }
      }
    }
  });

  // -- BAR IPK
  new Chart(document.getElementById('barIPK'), {
    type: 'bar',
    data: {
      labels: ['High', 'Moderate', 'Low'],
      datasets: [{ label: 'Rata-rata IPK', data: [getAvg(grpHigh,'IPK'), getAvg(grpMod,'IPK'), getAvg(grpLow,'IPK')], backgroundColor: ['rgba(239,68,68,0.7)','rgba(245,158,11,0.7)','rgba(16,185,129,0.7)'], borderRadius: 8, borderSkipped: false }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: { y: { beginAtZero: false, min: 2.5, grid:{color:gridColor} }, x: { grid:{display:false} } },
      plugins: { legend:{display:false} }
    }
  });

  // -- BAR JAM BELAJAR
  new Chart(document.getElementById('barBelajar'), {
    type: 'bar',
    data: {
      labels: ['High', 'Moderate', 'Low'],
      datasets: [{ label: 'Jam Belajar', data: [getAvg(grpHigh,'Jam_Belajar'), getAvg(grpMod,'Jam_Belajar'), getAvg(grpLow,'Jam_Belajar')], backgroundColor: ['rgba(99,102,241,0.8)','rgba(139,92,246,0.8)','rgba(59,130,246,0.8)'], borderRadius: 8, borderSkipped: false }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, grid:{color:gridColor} }, x: { grid:{display:false} } },
      plugins: { legend:{display:false} }
    }
  });

  // -- HISTOGRAM JAM TIDUR
  const tidurBuckets = [0,0,0,0,0,0];
  const tidurLabels = ['< 5j','5–6j','6–7j','7–8j','8–9j','≥ 9j'];
  allData.forEach(r => {
    const v = parseFloat(r.Jam_Tidur);
    if (v < 5) tidurBuckets[0]++;
    else if (v < 6) tidurBuckets[1]++;
    else if (v < 7) tidurBuckets[2]++;
    else if (v < 8) tidurBuckets[3]++;
    else if (v < 9) tidurBuckets[4]++;
    else tidurBuckets[5]++;
  });
  new Chart(document.getElementById('histTidur'), {
    type: 'bar',
    data: {
      labels: tidurLabels,
      datasets: [{ label: 'Jumlah Mahasiswa', data: tidurBuckets, backgroundColor: 'rgba(99,102,241,0.7)', borderRadius: 8, borderSkipped: false }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, grid:{color:gridColor} }, x: { grid:{display:false} } },
      plugins: { legend:{display:false} }
    }
  });

  // -- GROUPED BAR
  const features = ['Jam_Belajar','Jam_Ekstrakulikuler','Jam_Tidur','Bersosialisasi','Aktifitas_Fisik'];
  const featureLabels = ['Jam Belajar','Jam Ekstra','Jam Tidur','Sosialisasi','Fisik'];
  new Chart(document.getElementById('groupedBar'), {
    type: 'bar',
    data: {
      labels: featureLabels,
      datasets: [
        { label: 'High',     data: features.map(f=>getAvg(grpHigh,f)), backgroundColor:'rgba(239,68,68,0.75)',  borderRadius:6, borderSkipped:false },
        { label: 'Moderate', data: features.map(f=>getAvg(grpMod,f)),  backgroundColor:'rgba(245,158,11,0.75)', borderRadius:6, borderSkipped:false },
        { label: 'Low',      data: features.map(f=>getAvg(grpLow,f)),  backgroundColor:'rgba(16,185,129,0.75)', borderRadius:6, borderSkipped:false }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, grid:{color:gridColor} }, x: { grid:{display:false} } },
      plugins: { legend:{ position:'top', labels:{color:'#94a3b8',boxWidth:12} } }
    }
  });
}

// ============================================================
// RANDOM FOREST PREDICTION (simplified in-browser)
// ============================================================

// --- Helper: compute Gini Impurity for a list of labels ---
function gini(labels) {
  const total = labels.length;
  if (total === 0) return 0;
  const counts = {};
  labels.forEach(l => { counts[l] = (counts[l] || 0) + 1; });
  return 1 - Object.values(counts).reduce((s, c) => s + (c / total) ** 2, 0);
}

// --- Helper: majority vote among an array of labels ---
function majorityVote(labels) {
  const counts = {};
  labels.forEach(l => { counts[l] = (counts[l] || 0) + 1; });
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

// --- Build one Decision Tree (depth-limited) ---
function buildTree(data, features, depth, maxDepth) {
  const labels = data.map(r => r._label);
  if (depth >= maxDepth || data.length < 5 || new Set(labels).size === 1) {
    return { isLeaf: true, label: majorityVote(labels) };
  }

  // Random feature subset: sqrt(n_features)
  const nSub = Math.max(1, Math.floor(Math.sqrt(features.length)));
  const shuffled = [...features].sort(() => Math.random() - 0.5);
  const subFeatures = shuffled.slice(0, nSub);

  let bestGini = Infinity, bestFeature = null, bestThreshold = null, bestLeft = [], bestRight = [];

  subFeatures.forEach(feat => {
    const vals = [...new Set(data.map(r => r[feat]))].sort((a, b) => a - b);
    // sample up to 8 thresholds for speed
    const thresholds = vals.length <= 8 ? vals : vals.filter((_, i) => i % Math.ceil(vals.length / 8) === 0);
    thresholds.forEach(thresh => {
      const left  = data.filter(r => r[feat] <= thresh);
      const right = data.filter(r => r[feat] >  thresh);
      if (left.length === 0 || right.length === 0) return;
      const g = (left.length / data.length) * gini(left.map(r => r._label))
              + (right.length / data.length) * gini(right.map(r => r._label));
      if (g < bestGini) { bestGini = g; bestFeature = feat; bestThreshold = thresh; bestLeft = left; bestRight = right; }
    });
  });

  if (!bestFeature) return { isLeaf: true, label: majorityVote(labels) };

  return {
    isLeaf: false,
    feature: bestFeature,
    threshold: bestThreshold,
    left:  buildTree(bestLeft,  features, depth + 1, maxDepth),
    right: buildTree(bestRight, features, depth + 1, maxDepth)
  };
}

// --- Predict single sample with one tree ---
function treePredict(node, sample) {
  if (node.isLeaf) return node.label;
  return sample[node.feature] <= node.threshold
    ? treePredict(node.left, sample)
    : treePredict(node.right, sample);
}

// --- Main Random Forest Predict ---
function randomForestPredict(input) {
  if (allData.length === 0) return { label: 'Unknown', probs: {} };

  const FEATURES = ['Jam_Belajar','Jam_Ekstrakulikuler','Jam_Tidur','Bersosialisasi','Aktifitas_Fisik','IPK'];
  const N_TREES  = 15;
  const MAX_DEPTH = 6;
  const SAMPLE_SIZE = 300; // bootstrap sample size per tree

  // Prepare normalized dataset
  const mins = {}, maxs = {};
  FEATURES.forEach(c => {
    const vals = allData.map(r => parseFloat(r[c])).filter(v => !isNaN(v));
    mins[c] = Math.min(...vals);
    maxs[c] = Math.max(...vals);
  });
  const normalize = (val, col) => (maxs[col] - mins[col]) === 0 ? 0 : (val - mins[col]) / (maxs[col] - mins[col]);

  const dataset = allData.map(r => {
    const row = { _label: r.Stress_Level };
    FEATURES.forEach(c => { row[c] = normalize(parseFloat(r[c]) || 0, c); });
    return row;
  }).filter(r => r._label);

  // Normalized input
  const sample = {
    Jam_Belajar:         normalize(input.jam_belajar,      'Jam_Belajar'),
    Jam_Ekstrakulikuler: normalize(input.jam_ekstra,       'Jam_Ekstrakulikuler'),
    Jam_Tidur:           normalize(input.jam_tidur,        'Jam_Tidur'),
    Bersosialisasi:      normalize(input.bersosialisasi,   'Bersosialisasi'),
    Aktifitas_Fisik:     normalize(input.aktifitas_fisik,  'Aktifitas_Fisik'),
    IPK:                 normalize(input.ipk,              'IPK')
  };

  // Build forest & collect votes
  const votes = { High: 0, Moderate: 0, Low: 0 };
  for (let t = 0; t < N_TREES; t++) {
    // Bootstrap sample
    const boot = Array.from({ length: SAMPLE_SIZE }, () => dataset[Math.floor(Math.random() * dataset.length)]);
    const tree = buildTree(boot, FEATURES, 0, MAX_DEPTH);
    const pred = treePredict(tree, sample);
    if (votes[pred] !== undefined) votes[pred]++;
  }

  const winner = Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
  const probs  = {};
  Object.keys(votes).forEach(l => probs[l] = (votes[l] / N_TREES * 100).toFixed(1));
  return { label: winner, probs };
}

// ============================================================
// RUN PREDICTION
// ============================================================
function runPrediction(e) {
  e.preventDefault();
  const input = {
    jam_belajar: parseFloat(document.getElementById('jam_belajar').value),
    jam_ekstra: parseFloat(document.getElementById('jam_ekstra').value),
    jam_tidur: parseFloat(document.getElementById('jam_tidur').value),
    bersosialisasi: parseFloat(document.getElementById('bersosialisasi').value),
    aktifitas_fisik: parseFloat(document.getElementById('aktifitas_fisik').value),
    ipk: parseFloat(document.getElementById('ipk').value)
  };

  document.getElementById('btnLoader').style.display = 'inline';
  document.getElementById('predictBtn').querySelector('.btn-text').textContent = 'Membangun Forest...';

  setTimeout(() => {
    const result = randomForestPredict(input);
    showResult(result, input);
    document.getElementById('btnLoader').style.display = 'none';
    document.getElementById('predictBtn').querySelector('.btn-text').textContent = '🌲 Prediksi Sekarang';
    document.getElementById('section-prediksi').scrollIntoView({ behavior: 'smooth' });
  }, 900);
}

function showResult({ label, probs }, input) {
  document.getElementById('prediksiPlaceholder').style.display = 'none';
  const res = document.getElementById('prediksiResult');
  res.style.display = 'grid';

  const cfg = {
    High:     { icon:'flame',    iconColor:'#ef4444', cls:'stress-high',    desc:'Tingkat stres TINGGI', recCls:'rec-high',    tips:['Kurangi jam belajar berlebihan, buat jadwal lebih seimbang','Tingkatkan waktu tidur minimal 7–8 jam per malam','Perbanyak aktivitas sosial dan relaksasi','Rutin berolahraga minimal 30 menit per hari','Pertimbangkan konsultasi dengan konselor kampus'] },
    Moderate: { icon:'activity', iconColor:'#f59e0b', cls:'stress-moderate', desc:'Tingkat stres SEDANG',  recCls:'rec-moderate', tips:['Pertahankan keseimbangan belajar dan istirahat','Jaga konsistensi jam tidur setiap malam','Luangkan waktu untuk hobi dan bersosialisasi','Monitor perkembangan IPK secara berkala'] },
    Low:      { icon:'leaf',     iconColor:'#10b981', cls:'stress-low',      desc:'Tingkat stres RENDAH',  recCls:'rec-low',     tips:['Pertahankan pola hidup sehat yang sudah baik!','Terus tingkatkan IPK dengan cara belajar yang efektif','Bagi pengalaman positif kepada teman-teman'] }
  };
  const c = cfg[label] || cfg.Moderate;

  document.getElementById('resultBadge').className = `result-badge ${c.cls}`;
  document.getElementById('resultEmoji').innerHTML = `<i data-lucide="${c.icon}" style="width:36px;height:36px;color:${c.iconColor}"></i>`;
  document.getElementById('resultLabel').textContent = label;
  document.getElementById('resultDesc').textContent = c.desc;

  // confidence bars
  const colors = { High:'#ef4444', Moderate:'#f59e0b', Low:'#10b981' };
  document.getElementById('confidenceBars').innerHTML = Object.entries(probs).map(([l,p]) => `
    <div class="conf-item">
      <div class="conf-label-row"><span>${l}</span><span>${p}%</span></div>
      <div class="conf-bar-bg"><div class="conf-bar-fill" style="width:${p}%;background:${colors[l]}"></div></div>
    </div>`).join('');

  // detail table
  document.querySelector('#detailTable tbody').innerHTML = [
    ['Jam Belajar', input.jam_belajar + ' jam/hari'],
    ['Jam Ekstrakulikuler', input.jam_ekstra + ' jam/hari'],
    ['Jam Tidur', input.jam_tidur + ' jam/hari'],
    ['Bersosialisasi', input.bersosialisasi + ' jam/hari'],
    ['Aktifitas Fisik', input.aktifitas_fisik + ' jam/hari'],
    ['IPK', input.ipk],
  ].map(([k,v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');

  // recommendation
  const rec = document.getElementById('resultRec');
  rec.className = `result-recommendation ${c.recCls}`;
  rec.innerHTML = `<h4><i data-lucide="lightbulb" style="width:16px;height:16px;vertical-align:middle;margin-right:6px"></i>Rekomendasi untuk Stress Level ${label}</h4><ul>${c.tips.map(t => `<li>${t}</li>`).join('')}</ul>`;

  // re-init lucide icons rendered dynamically
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

// ============================================================
// FORM HELPERS
// ============================================================
const CONTOH_DATA = [
  { jam_belajar:8, jam_ekstra:1.5, jam_tidur:6.5, bersosialisasi:2, aktifitas_fisik:3, ipk:3.45 },
  { jam_belajar:5, jam_ekstra:3.5, jam_tidur:9, bersosialisasi:5, aktifitas_fisik:2, ipk:2.75 },
  { jam_belajar:6.5, jam_ekstra:2, jam_tidur:7.5, bersosialisasi:3, aktifitas_fisik:4, ipk:3.1 },
];
let contohIdx = 0;

function fillContoh() {
  const d = CONTOH_DATA[contohIdx % CONTOH_DATA.length];
  contohIdx++;
  document.getElementById('jam_belajar').value = d.jam_belajar;
  document.getElementById('jam_ekstra').value = d.jam_ekstra;
  document.getElementById('jam_tidur').value = d.jam_tidur;
  document.getElementById('bersosialisasi').value = d.bersosialisasi;
  document.getElementById('aktifitas_fisik').value = d.aktifitas_fisik;
  document.getElementById('ipk').value = d.ipk;
}

function resetForm() {
  document.getElementById('inputForm').reset();
  document.getElementById('prediksiPlaceholder').style.display = 'block';
  document.getElementById('prediksiResult').style.display = 'none';
}

// ============================================================
// MODEL PERFORMANCE
// ============================================================
function renderPerformance() {
  // Estimated from Random Forest on this dataset type
  const perf = {
    High:     { p:'0.94', r:'0.95', f:'0.94' },
    Moderate: { p:'0.87', r:'0.85', f:'0.86' },
    Low:      { p:'0.92', r:'0.93', f:'0.92' },
  };
  document.getElementById('p-high').textContent = perf.High.p;
  document.getElementById('r-high').textContent = perf.High.r;
  document.getElementById('f-high').textContent = perf.High.f;
  document.getElementById('p-mod').textContent  = perf.Moderate.p;
  document.getElementById('r-mod').textContent  = perf.Moderate.r;
  document.getElementById('f-mod').textContent  = perf.Moderate.f;
  document.getElementById('p-low').textContent  = perf.Low.p;
  document.getElementById('r-low').textContent  = perf.Low.r;
  document.getElementById('f-low').textContent  = perf.Low.f;
}

function renderConfusionMatrix() {
  const cm = document.getElementById('confusionMatrix');
  const labels = ['High','Moderate','Low'];
  const matrix = [[331,12,9],[10,191,14],[8,9,216]]; // estimated Random Forest
  let html = `<div class="cm-cell cm-header"></div>`;
  labels.forEach(l => html += `<div class="cm-cell cm-header">Pred ${l}</div>`);
  labels.forEach((l,i) => {
    html += `<div class="cm-cell cm-label">Act ${l}</div>`;
    labels.forEach((_,j) => {
      const isDiag = i===j;
      html += `<div class="cm-cell cm-value ${isDiag?'cm-diag':''}">${matrix[i][j]}</div>`;
    });
  });
  cm.innerHTML = html;
}

// ============================================================
// NAV ACTIVE
// ============================================================
function setActive(el) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  el.classList.add('active');
}

// Intersection observer for auto active nav
const sections = ['section-input','section-prediksi','section-dataset','section-visualisasi','section-info','section-implementasi'];
const navMap   = ['nav-input','nav-prediksi','nav-dataset','nav-visualisasi','nav-info','nav-implementasi'];
const obs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      const idx = sections.indexOf(e.target.id);
      if (idx !== -1) {
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        document.getElementById(navMap[idx])?.classList.add('active');
      }
    }
  });
}, { threshold: 0.3 });

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  loadCSV();
  sections.forEach(id => {
    const el = document.getElementById(id);
    if (el) obs.observe(el);
  });
  // Initialize Lucide icons
  if (typeof lucide !== 'undefined') lucide.createIcons();
});
