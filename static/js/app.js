const loads  = [];
const charts = {};

let swEnabled = false;
let swMode    = 'auto';

function getSectionVolume() {
  const L  = parseFloat($('beamLength').value) || 5;
  const st = $('sectionType').value;
  let A = 0;
  if (st === 'rectangular') {
    const b = (+$('secWidth').value  || 50)  * 1e-3;
    const h = (+$('secHeight').value || 100) * 1e-3;
    A = b * h;
  } else if (st === 'circular') {
    const d = (+$('secDia').value || 100) * 1e-3;
    A = Math.PI * (d/2)**2;
  } else {
    const bf = (+$('iFw').value || 100) * 1e-3;
    const ht = (+$('iH').value  || 200) * 1e-3;
    const tf = (+$('iFt').value || 10)  * 1e-3;
    const tw = (+$('iWt').value || 6)   * 1e-3;
    const hw = ht - 2*tf;
    A = 2*bf*tf + hw*tw;
  }
  return A * L;
}

function getSelfWeightN() {
  if (!swEnabled) return 0;
  if (swMode === 'manual') {
    return (+$('swMass').value || 0) * 9.81;
  }
  const rho = +$('swDensity').value || 7850;
  const V   = getSectionVolume();
  return rho * V * 9.81;
}

function updateSWDisplay() {
  const W = getSelfWeightN();
  const el = $('swWeightDisplay');
  if (el) el.textContent = `Weight: ${(W/1000).toFixed(2)} kN`;
}

function setSWMode(mode) {
  swMode = mode;
  $('swModeAuto').classList.toggle('active',   mode === 'auto');
  $('swModeManual').classList.toggle('active', mode === 'manual');
  $('swAutoFields').style.display   = mode === 'auto'   ? 'flex' : 'none';
  $('swManualFields').style.display = mode === 'manual' ? 'flex' : 'none';
  updateSWDisplay();
  drawBeamDiagram();
}
let editingIndex = null;

const $ = id => document.getElementById(id);

const beamTypeEl  = $('beamType');
const sectionType = $('sectionType');
const materialEl  = $('material');

const MATERIAL_PRESETS = {
  structural_steel: { E: 200, sigma_y: 250 },
  aluminium_6061:   { E: 69,  sigma_y: 276 },
};

const C = {
  blue:    '#5b9bd5',
  orange:  '#e08b4f',
  green:   '#5cb874',
  purple:  '#a985e8',
  yellow:  '#d9a54c',
  muted:   '#8f8f8f',
  label:   '#6d6d6d',
  border:  '#2c2c2c',
  ink:     '#c4c4c4',
  text:    '#dcdcdc',
  panel:   '#242424',
};

const LOAD_PALETTE = [
  { stroke: '#5b9bd5', fill: '#1c2836', dim: 'rgba(91,155,213,0.12)' },
  { stroke: '#e08b4f', fill: '#2e2118', dim: 'rgba(224,139,79,0.12)' },
  { stroke: '#5cb874', fill: '#19291e', dim: 'rgba(92,184,116,0.12)' },
  { stroke: '#a985e8', fill: '#251e33', dim: 'rgba(169,133,232,0.12)'},
  { stroke: '#d9a54c', fill: '#2b2416', dim: 'rgba(217,165,76,0.12)' },
  { stroke: '#4eb8c7', fill: '#17282b', dim: 'rgba(78,184,199,0.12)' },
  { stroke: '#d96b85', fill: '#2b1a1f', dim: 'rgba(217,107,133,0.12)'},
  { stroke: '#9cc758', fill: '#212917', dim: 'rgba(156,199,88,0.12)' },
];

function updateSpecBar() {}

document.querySelectorAll('.dock-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const view = tab.dataset.view;
    const dock = $('plotsDock');
    if (!dock) return;
    document.querySelectorAll('.dock-tab').forEach(t => t.classList.toggle('active', t === tab));
    dock.classList.remove('view-grid', 'view-stack', 'view-single');
    dock.querySelectorAll('.plot-pane').forEach(p => p.classList.remove('is-active'));
    if (view === 'grid') {
      dock.classList.add('view-grid');
    } else if (view === 'stack') {
      dock.classList.add('view-stack');
    } else {
      dock.classList.add('view-single');
      const target = dock.querySelector(`.plot-pane[data-pane="${view}"]`);
      if (target) target.classList.add('is-active');
    }
    Object.values(charts).forEach(ch => ch && ch.resize());
  });
});



beamTypeEl.addEventListener('change', () => {
  const t = beamTypeEl.value;
  $('supportsBlock').style.display = (t === 'overhanging' || t === 'continuous') ? 'flex' : 'none';
  const L = parseFloat($('beamLength').value) || 5;
  if (t === 'continuous')  $('supportsInput').value = `0, ${(L/2).toFixed(1)}, ${L}`;
  if (t === 'overhanging') $('supportsInput').value = `0, ${L}`;
  updateSpecBar();
  drawBeamDiagram();
});

sectionType.addEventListener('change', () => {
  $('rectFields').style.display = sectionType.value === 'rectangular' ? 'grid' : 'none';
  $('circFields').style.display = sectionType.value === 'circular'    ? 'flex' : 'none';
  $('iFields').style.display    = sectionType.value === 'i_section'   ? 'flex' : 'none';
  updateSpecBar();
});

materialEl.addEventListener('change', () => {
  const p = MATERIAL_PRESETS[materialEl.value];
  if (p) { $('matE').value = p.E; $('matSy').value = p.sigma_y; }
  $('matE').disabled  = !!p;
  $('matSy').disabled = !!p;
  updateSpecBar();
});
materialEl.dispatchEvent(new Event('change'));

$('selfWeightToggle').addEventListener('change', function() {
  swEnabled = this.checked;
  $('selfWeightPanel').style.display = swEnabled ? 'flex' : 'none';
  updateSWDisplay();
  drawBeamDiagram();
});
['swDensity', 'swMass', 'beamLength', 'secWidth', 'secHeight', 'secDia', 'iFw', 'iH', 'iFt', 'iWt'].forEach(id => {
  const el = $(id);
  if (el) el.addEventListener('input', () => { updateSWDisplay(); updateSpecBar(); drawBeamDiagram(); });
});

$('beamLength').addEventListener('input', () => {
  const L = parseFloat($('beamLength').value) || 5;
  const t = beamTypeEl.value;
  if (t === 'continuous')  $('supportsInput').value = `0, ${(L/2).toFixed(1)}, ${L}`;
  if (t === 'overhanging') $('supportsInput').value = `0, ${L}`;
  drawBeamDiagram();
});

$('supportsInput').addEventListener('input', drawBeamDiagram);


function syncMomDirButtons() {
  const val = parseFloat($('momMag').value);
  const isCW = !isNaN(val) && val < 0;
  if ($('momDirCCW')) $('momDirCCW').classList.toggle('active', !isCW);
  if ($('momDirCW'))  $('momDirCW').classList.toggle('active', isCW);
}

if ($('momDirCCW') && $('momDirCW')) {
  $('momDirCCW').addEventListener('click', () => {
    const v = Math.abs(parseFloat($('momMag').value) || 10);
    $('momMag').value = v;
    syncMomDirButtons();
  });
  $('momDirCW').addEventListener('click', () => {
    const v = Math.abs(parseFloat($('momMag').value) || 10);
    $('momMag').value = -v;
    syncMomDirButtons();
  });
  $('momMag').addEventListener('input', syncMomDirButtons);
}

function openAddModal() {
  editingIndex = null;
  $('modalTitle').textContent = 'Add load';
  $('confirmLoad').textContent = 'Add load';
  $('newLoadType').value = 'udl';
  $('udlMag').value  = 10;   $('udlX0').value  = 0;  $('udlX1').value  = parseFloat($('beamLength').value) || 5;
  $('vdlW0').value   = 0;    $('vdlW1').value   = 10; $('vdlX0').value  = 0; $('vdlX1').value = parseFloat($('beamLength').value) || 5;
  $('ptMag').value   = 25;   $('ptX').value     = (parseFloat($('beamLength').value) || 5) / 2;
  $('momMag').value  = 10;   $('momX').value    = (parseFloat($('beamLength').value) || 5) / 2;
  syncMomDirButtons();
  $('newLoadType').dispatchEvent(new Event('change'));
  $('loadModal').style.display = 'flex';
}

function openEditModal(i) {
  editingIndex = i;
  const ld = loads[i];
  $('modalTitle').textContent = 'Edit load';
  $('confirmLoad').textContent = 'Save changes';

  $('newLoadType').value = ld.type;
  $('newLoadType').dispatchEvent(new Event('change'));

  if (ld.type === 'udl') {
    $('udlMag').value = ld.magnitude;
    $('udlX0').value  = ld.x_start;
    $('udlX1').value  = ld.x_end;
  } else if (ld.type === 'vdl') {
    $('vdlW0').value  = ld.w_start;
    $('vdlW1').value  = ld.w_end;
    $('vdlX0').value  = ld.x_start;
    $('vdlX1').value  = ld.x_end;
  } else if (ld.type === 'point') {
    $('ptMag').value  = ld.magnitude;
    $('ptX').value    = ld.x;
  } else if (ld.type === 'moment') {
    $('momMag').value = ld.magnitude;
    $('momX').value   = ld.x;
    syncMomDirButtons();
  }
  $('loadModal').style.display = 'flex';
}

$('addLoadBtn').addEventListener('click', openAddModal);
$('cancelLoad').addEventListener('click', () => { $('loadModal').style.display = 'none'; });
if ($('closeModalX')) {
  $('closeModalX').addEventListener('click', () => { $('loadModal').style.display = 'none'; });
}
$('loadModal').addEventListener('click', e => {
  if (e.target === $('loadModal')) $('loadModal').style.display = 'none';
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('loadModal').style.display !== 'none') {
    $('loadModal').style.display = 'none';
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    runAnalysis();
  }
});

$('newLoadType').addEventListener('change', () => {
  const t = $('newLoadType').value;
  $('udlFields').style.display    = t === 'udl'    ? 'block' : 'none';
  $('vdlFields').style.display    = t === 'vdl'    ? 'block' : 'none';
  $('pointFields').style.display  = t === 'point'  ? 'block' : 'none';
  $('momentFields').style.display = t === 'moment' ? 'block' : 'none';
});
$('newLoadType').dispatchEvent(new Event('change'));

$('confirmLoad').addEventListener('click', () => {
  const t = $('newLoadType').value;
  const L = parseFloat($('beamLength').value) || 5;
  let load = null;

  if (t === 'udl') {
    load = { type: 'udl', magnitude: +$('udlMag').value || 10,
             x_start: +$('udlX0').value || 0, x_end: +$('udlX1').value || L };
  } else if (t === 'vdl') {
    load = { type: 'vdl', w_start: +$('vdlW0').value || 0, w_end: +$('vdlW1').value || 10,
             x_start: +$('vdlX0').value || 0, x_end: +$('vdlX1').value || L };
  } else if (t === 'point') {
    load = { type: 'point', magnitude: +$('ptMag').value || 25, x: +$('ptX').value };
  } else if (t === 'moment') {
    load = { type: 'moment', magnitude: +$('momMag').value || 10, x: +$('momX').value };
  }

  if (load) {
    if (editingIndex !== null) {
      loads[editingIndex] = load; 
    } else {
      loads.push(load);
    }
    renderLoadList();
    drawBeamDiagram();
  }
  $('loadModal').style.display = 'none';
});

function renderLoadList() {
  const container = $('loadList');
  container.innerHTML = '';
  const badge = $('loadCountBadge');
  if (badge) badge.textContent = loads.length;
  loads.forEach((ld, i) => {
    let label = '';
    if (ld.type === 'udl')    label = `UDL  ${ld.magnitude} kN/m  [${ld.x_start}–${ld.x_end} m]`;
    if (ld.type === 'vdl')    label = `VDL  ${ld.w_start}→${ld.w_end} kN/m  [${ld.x_start}–${ld.x_end} m]`;
    if (ld.type === 'point')  label = `Point  ${ld.magnitude} kN  @ x=${ld.x} m`;
    if (ld.type === 'moment') label = `Moment  ${ld.magnitude < 0 ? '↻' : '↺'} ${ld.magnitude} kN·m  @ x=${ld.x} m`;

    const pal = LOAD_PALETTE[i % LOAD_PALETTE.length];
    const div = document.createElement('div');
    div.className = 'load-row';
    div.innerHTML = `
      <div class="load-dot" style="background:${pal.stroke}"></div>
      <span class="load-label">${label}</span>
      <button class="load-edit" data-i="${i}" title="Edit">✎</button>
      <button class="load-del"  data-i="${i}" title="Delete">✕</button>`;
    container.appendChild(div);
  });

  container.querySelectorAll('.load-edit').forEach(btn =>
    btn.addEventListener('click', e => openEditModal(+e.currentTarget.dataset.i))
  );
  container.querySelectorAll('.load-del').forEach(btn =>
    btn.addEventListener('click', e => {
      loads.splice(+e.currentTarget.dataset.i, 1);
      renderLoadList();
      drawBeamDiagram();
    })
  );
}


$('analyseBtn').addEventListener('click', runAnalysis);

async function runAnalysis() {
  const btn = $('analyseBtn');
  btn.disabled = true; btn.textContent = 'Analysing…';
  $('errorBanner').style.display = 'none';

  const L  = parseFloat($('beamLength').value)  || 5;
  const n  = parseInt($('nSegments').value)      || 1000;
  const bt = beamTypeEl.value;
  const st = sectionType.value;

  const secCfg = { section_type: st };
  if (st === 'rectangular') { secCfg.width = +$('secWidth').value; secCfg.height = +$('secHeight').value; }
  else if (st === 'circular') { secCfg.diameter = +$('secDia').value; }
  else { secCfg.width = +$('iFw').value; secCfg.height = +$('iH').value;
         secCfg.flange_thick = +$('iFt').value; secCfg.web_thick = +$('iWt').value; }

  const matCfg = { material: materialEl.value, E: +$('matE').value, sigma_y: +$('matSy').value };

  let supports = [];
  if (bt === 'overhanging' || bt === 'continuous')
    supports = $('supportsInput').value.split(',').map(v => parseFloat(v.trim())).filter(v => !isNaN(v));

  const allLoads = [...loads];
  if (swEnabled) {
    const W_kN = getSelfWeightN() / 1e3;
    allLoads.push({ type: 'point', magnitude: W_kN, x: L / 2, _isSelfWeight: true });
  }

  try {
    const res = await fetch('/api/analyse', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ beam_type: bt, length: L, n_segments: n,
                                section: secCfg, material: matCfg, loads: allLoads, supports }),
    });

    let data;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await res.json();
    } else {
      const text = await res.text();
      throw new Error(`Server returned non-JSON response (${res.status}): ${text.slice(0, 200)}`);
    }

    if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);

    updateMetrics(data.results);
    window._lastZ = data.results._Z_m3 || null;
    drawCharts(data);
    drawBeamDiagram(data);
  } catch (err) {
    $('errorBanner').textContent = 'Error: ' + err.message;
    $('errorBanner').style.display = 'block';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Analyse';
  }
}

function updateMetrics(r) {
  $('v-sf').textContent    = r.safety_factor;
  $('v-sigma').innerHTML   = `${r.max_bending_stress_MPa} <span class="metric-unit">MPa</span>`;
  $('v-def').innerHTML     = `${r.max_deflection_mm} <span class="metric-unit">mm</span>`;
  $('v-shear').innerHTML   = `${r.max_shear_kN} <span class="metric-unit">kN</span>`;
  const card = $('m-sf');
  card.classList.remove('safe', 'warn', 'danger');
  const sf = parseFloat(r.safety_factor);
  if (!isNaN(sf)) {
    if (sf >= 2.5) card.classList.add('safe');
    else if (sf >= 1.5) card.classList.add('warn');
    else card.classList.add('danger');
  } else if (r.safety_factor === '∞') {
    card.classList.add('safe');
  }
}

function makeChartCfg(color, label, yLabel) {
  return {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label, data: [], borderColor: color, borderWidth: 1.9,
        pointRadius: 0, pointHoverRadius: 4, pointHoverBackgroundColor: color,
        fill: true, backgroundColor: color + '1a', tension: 0.25,
      }],
    },
    options: {
      animation: false, responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { right: 8, top: 4 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#242424',
          titleColor: '#9a9a9a',
          bodyColor: '#dcdcdc',
          borderColor: '#474747',
          borderWidth: 1,
          cornerRadius: 2,
          padding: 7,
          titleFont: { family: "Consolas, ui-monospace, monospace", size: 10.5 },
          bodyFont:  { family: "Consolas, ui-monospace, monospace", size: 11.5 },
          callbacks: {
            title: items => `x = ${(+items[0].label).toFixed(2)} m`,
          },
        },
      },
      scales: {
        x: {
          display: true,
          ticks: {
            color: C.muted,
            font: { family: "Consolas, ui-monospace, monospace", size: 10.5 },
            maxRotation: 0,
            autoSkip: true,
            autoSkipPadding: 30,
            maxTicksLimit: 6,
            callback: function(val, idx, ticks) {
              const total = ticks.length;
              const label = (+this.getLabelForValue(val)).toFixed(2);
              if (idx === total - 1) return label;
              if (idx === 0)         return label;
              if (idx === total - 2) return null;
              return label;
            },
          },
          grid: { color: C.border },
          border: { color: '#3a3a3a' },
          title: {
            display: true,
            text: 'Position  x (m)',
            color: C.label,
            font: { family: '"Inter", system-ui, sans-serif', size: 11 },
            padding: { top: 4 },
          },
        },
        y: {
          ticks: {
            color: C.muted,
            font: { family: "Consolas, ui-monospace, monospace", size: 10.5 },
            maxTicksLimit: 6,
            callback: v => v.toFixed(v === 0 ? 0 : 2),
          },
          grid: {
            color: ctx => ctx.tick.value === 0 ? 'rgba(220,220,220,0.25)' : C.border,
            lineWidth: ctx => ctx.tick.value === 0 ? 1.3 : 1,
          },
          border: { color: '#3a3a3a' },
          title: {
            display: true,
            text: yLabel || '',
            color: C.label,
            font: { family: '"Inter", system-ui, sans-serif', size: 11 },
            padding: { bottom: 4 },
          },
        },
      },
    },
  };
}

function initCharts() {
  charts.sfd = new Chart($('chartSFD'), makeChartCfg(C.blue,   'SFD',        'Shear force  V (kN)'));
  charts.bmd = new Chart($('chartBMD'), makeChartCfg(C.orange, 'BMD',        'Moment  M (kN·m)'));
  charts.def = new Chart($('chartDef'), makeChartCfg(C.green,  'Deflection', 'Deflection  δ (mm)'));
}

function downsample(arr, target = 300) {
  if (arr.length <= target) return arr;
  const first = arr[0];
  const last  = arr[arr.length - 1];
  const step  = Math.ceil((arr.length - 2) / (target - 2));
  const mid   = arr.slice(1, arr.length - 1).filter((_, i) => i % step === 0);
  return [first, ...mid, last];
}

function drawCharts(data) {
  const x   = downsample(data.x);
  const V   = downsample(data.V).map(v => +(v / 1e3).toFixed(3));
  const M   = downsample(data.M).map(v => +(v / 1e3).toFixed(3));
  const def = downsample(data.y).map(v => +v.toFixed(4));
  const lbl = x.map(v => v.toFixed(3));

  function upd(chart, lbls, vals) {
    chart.data.labels = lbls;
    chart.data.datasets[0].data = vals;
    chart.update('none');
  }
  upd(charts.sfd, lbl, V);
  upd(charts.bmd, lbl, M);
  upd(charts.def, lbl, def);
  drawStressHeatmap(data);
}

function drawStressHeatmap(data) {
  const absM = data.M.map(Math.abs);
  const maxM = Math.max(...absM, 1e-9);
  const n    = absM.length;
  const pts  = 12;

  const stops = Array.from({ length: pts }, (_, i) => {
    const pct = i / (pts - 1);
    const idx = Math.min(Math.floor(pct * n), n - 1);
    const t   = absM[idx] / maxM;
    const r   = Math.round(30  + t * (224 - 30));
    const g   = Math.round(120 - t * (120 - 75));
    const b   = Math.round(200 - t * (200 - 74));
    return `<stop offset="${(pct*100).toFixed(1)}%" stop-color="rgb(${r},${g},${b})"/>`;
  }).join('');

  const maxSigmaVal = (maxM / (window._lastZ || 1) / 1e6).toFixed(1);
  
  $('stressHeatmap').innerHTML = `
  <svg viewBox="0 0 320 124" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%">
    <defs>
      <linearGradient id="hmG" x1="0" y1="0" x2="1" y2="0">${stops}</linearGradient>
      <linearGradient id="scaleG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%"   stop-color="#1e78c8"/>
        <stop offset="50%"  stop-color="#d9a54c"/>
        <stop offset="100%" stop-color="#d95f5f"/>
      </linearGradient>
    </defs>

    <text x="54" y="16" text-anchor="end" font-size="8" fill="#8f8f8f"
          font-family="Inter,system-ui,sans-serif">+y (top)</text>
    <text x="54" y="82" text-anchor="end" font-size="8" fill="#8f8f8f"
          font-family="Inter,system-ui,sans-serif">−y (bot)</text>

    <rect x="60" y="6" width="254" height="78" rx="2" fill="url(#hmG)" opacity=".92"/>

    <line x1="60" y1="45" x2="314" y2="45"
          stroke="rgba(255,255,255,0.45)" stroke-width="1" stroke-dasharray="5 3"/>
    <text x="187" y="41" text-anchor="middle" font-size="8" fill="rgba(255,255,255,0.82)"
          font-family="Inter,system-ui,sans-serif">neutral axis (σ = 0)</text>

    <text x="187" y="99" text-anchor="middle" font-size="8.5" fill="#8f8f8f"
          font-family="Inter,system-ui,sans-serif">Position along beam x (m) →</text>

    <rect x="60" y="107" width="90" height="5" fill="url(#scaleG)" rx="1"/>
    <text x="60"  y="121" font-size="7.5" fill="#8f8f8f"
          font-family="Inter,system-ui,sans-serif">Low σ</text>
    <text x="150" y="121" font-size="7.5" fill="#8f8f8f"
          font-family="Inter,system-ui,sans-serif" text-anchor="end">High σ</text>

    <text x="314" y="121" font-size="7.5" fill="#a8a8a8"
          font-family="Consolas,monospace" text-anchor="end">σ_max ≈ ${maxSigmaVal} MPa</text>
  </svg>`;
}

const DIAG = {
  W: 800, H: 320,
  PAD: 58,
  BY: 188,
  BH: 13,
  LOAD_TOP: 10,
  ARR_SPACING: 38,
  ARR_MIN: 3,
};

function drawBeamDiagram(data) {
  const svg = $('beamDiagram');
  const { W, H, PAD, BY, BH, LOAD_TOP } = DIAG;
  const L   = parseFloat($('beamLength').value) || 5;
  const bt  = beamTypeEl.value;
  const bx0 = PAD, bx1 = W - PAD, bw = bx1 - bx0;

  const bx = xm => bx0 + Math.max(0, Math.min(1, xm / L)) * bw;

  let html = `
  <defs>
    <clipPath id="beamClip"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath>
    <linearGradient id="beamGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%"   stop-color="#586070"/>
      <stop offset="50%"  stop-color="#404654"/>
      <stop offset="100%" stop-color="#2c313b"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#beamClip)">`;

  const beamTop = BY - BH / 2, beamBot = BY + BH / 2;

  /* Reserve top band for non-overlapping load labels */
  const LABEL_STEP = 18;
  const labelBandBottom = loads.length > 0
    ? Math.min(84, LOAD_TOP + loads.length * LABEL_STEP + 6)
    : LOAD_TOP + 20;

  /* Draw distributed loads first, then point loads & moments so layering stays clean */
  const layerOrder = { udl: 0, vdl: 1, point: 2, moment: 3 };
  const indexedLoads = loads.map((ld, i) => ({ ld, i }))
    .sort((a, b) => (layerOrder[a.ld.type] ?? 9) - (layerOrder[b.ld.type] ?? 9));

  let labelsHtml = '';
  indexedLoads.forEach(({ ld, i }) => {
    const pal = LOAD_PALETTE[i % LOAD_PALETTE.length];
    const mid = `L${i}`;
    const ly  = LOAD_TOP + i * LABEL_STEP;
    if (ld.type === 'udl') {
      const res = renderUDL(ld, bx, labelBandBottom, beamTop, ly, pal, mid);
      html += res.body; labelsHtml += res.label;
    } else if (ld.type === 'vdl') {
      const res = renderVDL(ld, bx, labelBandBottom, beamTop, ly, pal, mid);
      html += res.body; labelsHtml += res.label;
    } else if (ld.type === 'point') {
      const res = renderPoint(ld, bx, labelBandBottom, beamTop, ly, pal, mid);
      html += res.body; labelsHtml += res.label;
    } else if (ld.type === 'moment') {
      const res = renderMoment(ld, bx, beamTop, ly, pal, mid);
      html += res.body; labelsHtml += res.label;
    }
  });

  /* Beam body */
  html += `<rect x="${bx0}" y="${beamTop}" width="${bw}" height="${BH}" rx="2"
    fill="url(#beamGrad)" stroke="#6c7486" stroke-width="0.8"/>`;

  /* Supports */
  const supPositions = getSupportPositions(bt, L);
  if (bt === 'cantilever') {
    html += fixedWall(bx0, beamTop, beamBot, false);
  } else if (bt === 'fixed_fixed') {
    html += fixedWall(bx0, beamTop, beamBot, false);
    html += fixedWall(bx1, beamTop, beamBot, true);
  } else {
    supPositions.forEach((xm, si) => {
      const px = bx(xm);
      if (si === 0 && bt === 'propped_cantilever') {
        html += fixedWall(px, beamTop, beamBot, false);
      } else if (si === 0) {
        html += pinSupport(px, beamBot);
      } else {
        html += rollerSupport(px, beamBot);
      }
    });
  }

  /* Self-weight arrow at midspan */
  if (swEnabled) {
    const W_N = getSelfWeightN();
    const midX = bx(L / 2);
    const arrowTop  = beamBot + 10;
    const arrowBot  = beamBot + 42;
    const col = '#d9a54c';
    const label = `W = ${(W_N/1000).toFixed(2)} kN`;
    const lw = label.length * 5.6 + 12;

    html += `<defs>
      <marker id="arrSW" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="6" markerHeight="6" orient="auto">
        <path d="M1 1.5 L9 5 L1 8.5" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      </marker>
    </defs>`;

    html += `<line x1="${midX}" y1="${arrowTop}" x2="${midX}" y2="${arrowBot}"
      stroke="${col}" stroke-width="1.6" marker-end="url(#arrSW)"/>`;

    html += `<rect x="${midX - lw/2}" y="${arrowBot + 4}" width="${lw}" height="15" rx="2"
      fill="#2b2416" stroke="${col}" stroke-width="0.7"/>`;
    html += `<text x="${midX}" y="${arrowBot + 14.5}" text-anchor="middle" font-size="8.5" font-weight="500"
      fill="${col}" font-family="Consolas,monospace">${label}</text>`;
  }

  /* Reaction arrows positioned cleanly below the supports */
  if (data && data.reactions) {
    html += renderReactions(data.reactions, bt, L, bx, beamBot + 31, supPositions);
  }

  /* Render all load labels on top so lines never cut across text */
  html += labelsHtml;

  html += `</g>`;

  const dimY = H - 22;
  html += `<line x1="${bx0}" y1="${dimY}" x2="${bx1}" y2="${dimY}" stroke="#2f2f2f" stroke-width="1"/>`;
  html += `<line x1="${bx0}" y1="${dimY - 4}" x2="${bx0}" y2="${dimY + 4}" stroke="#525252" stroke-width="1"/>`;
  html += `<line x1="${bx1}" y1="${dimY - 4}" x2="${bx1}" y2="${dimY + 4}" stroke="#525252" stroke-width="1"/>`;

  html += `<text x="${bx0}" y="${H - 6}" font-size="9.5" fill="${C.muted}"
    font-family="Consolas,monospace" text-anchor="middle">0 m</text>`;
  html += `<text x="${bx1}" y="${H - 6}" font-size="9.5" fill="${C.muted}"
    font-family="Consolas,monospace" text-anchor="middle">${L} m</text>`;
  html += `<text x="${(bx0+bx1)/2}" y="${H - 6}" font-size="9.5" fill="${C.label}"
    font-family="Consolas,monospace" text-anchor="middle">${(L/2).toFixed(1)} m</text>`;

  svg.innerHTML = html;
  applyDiagramViewBox();
}

/* ── Beam Diagram Zoom & Pan (crisp SVG viewBox) ────────────────────────── */
const diagZoom = {
  scale: 1,
  min: 0.5,
  max: 4,
  cx: DIAG.W / 2,
  cy: DIAG.H / 2,
};

function applyDiagramViewBox() {
  const svg = $('beamDiagram');
  if (!svg) return;
  const vbW = DIAG.W / diagZoom.scale;
  const vbH = DIAG.H / diagZoom.scale;
  const vbX = diagZoom.cx - vbW / 2;
  const vbY = diagZoom.cy - vbH / 2;
  svg.setAttribute('viewBox', `${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`);
  const readout = $('zoomReadout');
  if (readout) readout.textContent = `${Math.round(diagZoom.scale * 100)}%`;
}

function setDiagramZoom(nextScale, anchorSvgX, anchorSvgY) {
  const clamped = Math.max(diagZoom.min, Math.min(diagZoom.max, nextScale));
  if (anchorSvgX !== undefined && anchorSvgY !== undefined) {
    const ratio = diagZoom.scale / clamped;
    diagZoom.cx = anchorSvgX + (diagZoom.cx - anchorSvgX) * ratio;
    diagZoom.cy = anchorSvgY + (diagZoom.cy - anchorSvgY) * ratio;
  }
  diagZoom.scale = clamped;
  applyDiagramViewBox();
}

function resetDiagramZoom() {
  diagZoom.scale = 1;
  diagZoom.cx = DIAG.W / 2;
  diagZoom.cy = DIAG.H / 2;
  applyDiagramViewBox();
}

(function initDiagramZoomPan() {
  const vp = $('beamViewport');
  const svg = $('beamDiagram');
  if (!vp || !svg) return;

  if ($('zoomIn'))    $('zoomIn').addEventListener('click',    () => setDiagramZoom(diagZoom.scale * 1.25));
  if ($('zoomOut'))   $('zoomOut').addEventListener('click',   () => setDiagramZoom(diagZoom.scale / 1.25));
  if ($('zoomReset')) $('zoomReset').addEventListener('click', resetDiagramZoom);

  function clientToSvg(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const vbW = DIAG.W / diagZoom.scale;
    const vbH = DIAG.H / diagZoom.scale;
    const vbX = diagZoom.cx - vbW / 2;
    const vbY = diagZoom.cy - vbH / 2;
    // Account for preserveAspectRatio="xMidYMid meet"
    const scaleX = rect.width / vbW;
    const scaleY = rect.height / vbH;
    const pxPerUnit = Math.min(scaleX, scaleY);
    const renderedW = vbW * pxPerUnit;
    const renderedH = vbH * pxPerUnit;
    const offX = rect.left + (rect.width - renderedW) / 2;
    const offY = rect.top  + (rect.height - renderedH) / 2;
    return {
      x: vbX + (clientX - offX) / pxPerUnit,
      y: vbY + (clientY - offY) / pxPerUnit,
      pxPerUnit,
    };
  }

  vp.addEventListener('wheel', e => {
    if (e.target.closest('.zoom-controls')) return;
    e.preventDefault();
    const pt = clientToSvg(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    setDiagramZoom(diagZoom.scale * factor, pt.x, pt.y);
  }, { passive: false });

  vp.addEventListener('dblclick', e => {
    if (e.target.closest('.zoom-controls')) return;
    resetDiagramZoom();
  });

  // Pointer drag pan + 2-finger pinch zoom
  const pointers = new Map();
  let lastCx = 0, lastCy = 0, lastDist = 0;

  vp.addEventListener('pointerdown', e => {
    if (e.target.closest('.zoom-controls')) return;
    vp.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    vp.classList.add('is-panning');
    if (pointers.size === 1) {
      lastCx = e.clientX;
      lastCy = e.clientY;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      lastDist = Math.hypot(b.x - a.x, b.y - a.y);
      lastCx = (a.x + b.x) / 2;
      lastCy = (a.y + b.y) / 2;
    }
  });

  vp.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pt = clientToSvg(e.clientX, e.clientY);

    if (pointers.size === 1) {
      const dx = (e.clientX - lastCx) / pt.pxPerUnit;
      const dy = (e.clientY - lastCy) / pt.pxPerUnit;
      diagZoom.cx -= dx;
      diagZoom.cy -= dy;
      lastCx = e.clientX;
      lastCy = e.clientY;
      applyDiagramViewBox();
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const midPt = clientToSvg(midX, midY);
      if (lastDist > 0) {
        setDiagramZoom(diagZoom.scale * (dist / lastDist), midPt.x, midPt.y);
      }
      lastDist = dist;
      lastCx = midX;
      lastCy = midY;
    }
  });

  const endPointer = e => {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      vp.classList.remove('is-panning');
    } else if (pointers.size === 1) {
      const [rem] = [...pointers.values()];
      lastCx = rem.x;
      lastCy = rem.y;
    }
  };
  vp.addEventListener('pointerup', endPointer);
  vp.addEventListener('pointercancel', endPointer);
})();

/* ── Resizable & Collapsible Lower Section Splitter ─────────────────────── */
(function initLowerSplitter() {
  const splitter = $('hSplitter');
  const lower    = $('lowerSplit');
  const toggle   = $('lowerToggle');
  if (!splitter || !lower || !toggle) return;

  let dragging = false;
  let lastOpenH = null;

  function setCollapsed(collapsed) {
    if (collapsed) {
      if (!lower.classList.contains('is-collapsed')) {
        const cur = lower.getBoundingClientRect().height;
        if (cur > 80) lastOpenH = cur;
      }
      lower.classList.add('is-collapsed');
      toggle.textContent = '▴';
      toggle.setAttribute('aria-label', 'Expand lower panel');
    } else {
      lower.classList.remove('is-collapsed');
      if (lastOpenH) {
        lower.style.setProperty('--lower-h', `${Math.round(lastOpenH)}px`);
      }
      toggle.textContent = '▾';
      toggle.setAttribute('aria-label', 'Collapse lower panel');
    }
    requestAnimationFrame(() => Object.values(charts).forEach(ch => ch && ch.resize()));
  }

  toggle.addEventListener('click', e => {
    e.stopPropagation();
    setCollapsed(!lower.classList.contains('is-collapsed'));
  });

  splitter.addEventListener('dblclick', e => {
    if (e.target === toggle) return;
    setCollapsed(!lower.classList.contains('is-collapsed'));
  });

  splitter.addEventListener('pointerdown', e => {
    if (e.target === toggle) return;
    dragging = true;
    splitter.setPointerCapture(e.pointerId);
    splitter.classList.add('is-dragging');
    document.body.style.cursor = 'ns-resize';
  });

  splitter.addEventListener('pointermove', e => {
    if (!dragging) return;
    const footer = document.querySelector('.statusbar');
    const footerH = footer ? footer.getBoundingClientRect().height : 28;
    const topbar = document.querySelector('.topbar');
    const topbarH = topbar ? topbar.getBoundingClientRect().height : 38;
    const minViewportH = 120;
    const maxLowerH = window.innerHeight - topbarH - footerH - minViewportH - 12;
    const desiredH = window.innerHeight - footerH - e.clientY - 4;

    if (desiredH < 70) {
      setCollapsed(true);
      return;
    }

    if (lower.classList.contains('is-collapsed')) {
      lower.classList.remove('is-collapsed');
      toggle.textContent = '▾';
      toggle.setAttribute('aria-label', 'Collapse lower panel');
    }

    const clampedH = Math.max(120, Math.min(maxLowerH, desiredH));
    lastOpenH = clampedH;
    lower.style.setProperty('--lower-h', `${Math.round(clampedH)}px`);
    Object.values(charts).forEach(ch => ch && ch.resize());
  });

  const stopDrag = e => {
    if (!dragging) return;
    dragging = false;
    splitter.classList.remove('is-dragging');
    document.body.style.cursor = '';
    if (splitter.hasPointerCapture(e.pointerId)) {
      splitter.releasePointerCapture(e.pointerId);
    }
  };
  splitter.addEventListener('pointerup', stopDrag);
  splitter.addEventListener('pointercancel', stopDrag);
})();

function getSupportPositions(bt, L) {
  if (bt === 'overhanging' || bt === 'continuous') {
    const raw = $('supportsInput').value.split(',')
      .map(v => parseFloat(v.trim())).filter(v => !isNaN(v));
    if (raw.length >= 2) return raw;
  }
  return [0, L];
}

function renderReactions(reactions, bt, L, bx, topY, supPositions) {
  let html = '';
  const ARR_H = 24;
  const col   = '#d9a54c';

  html += `<defs><marker id="arrY" viewBox="0 0 10 10" refX="9" refY="5"
    markerWidth="6" markerHeight="6" orient="auto">
    <path d="M1 1.5 L9 5 L1 8.5" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </marker></defs>`;

  const drawArrow = (px, val, label) => {
    const lw = label.length * 5.6 + 10;
    const clampedX = Math.max(lw / 2 + 4, Math.min(DIAG.W - lw / 2 - 4, px));
    html += `<line x1="${px}" y1="${topY + ARR_H}" x2="${px}" y2="${topY}"
      stroke="${col}" stroke-width="1.6" marker-end="url(#arrY)"/>`;
    html += `<rect x="${clampedX - lw/2}" y="${topY + ARR_H + 4}" width="${lw}" height="15" rx="2"
      fill="#2b2416" stroke="${col}" stroke-width="0.7"/>`;
    html += `<text x="${clampedX}" y="${topY + ARR_H + 14.5}" text-anchor="middle" font-size="8.5" font-weight="500"
      fill="${col}" font-family="Consolas,monospace">${label}</text>`;
  };

  if (bt === 'continuous') {
    const posMap = reactions.positions || {};
    Object.entries(posMap).forEach(([key, xPos]) => {
      const val = reactions[key];
      if (typeof val === 'number') {
        drawArrow(bx(xPos), val, `R=${(val/1e3).toFixed(1)}kN`);
      }
    });
  } else if (bt === 'overhanging') {
    const [xA, xB] = supPositions.length >= 2 ? supPositions : [0, L];
    if (reactions.R_A !== undefined) drawArrow(bx(xA), reactions.R_A, `RA=${(reactions.R_A/1e3).toFixed(1)}kN`);
    if (reactions.R_B !== undefined) drawArrow(bx(xB), reactions.R_B, `RB=${(reactions.R_B/1e3).toFixed(1)}kN`);
  } else {
    if (reactions.R_A !== undefined) drawArrow(bx(0), reactions.R_A, `RA=${(reactions.R_A/1e3).toFixed(1)}kN`);
    if (reactions.R_B !== undefined) drawArrow(bx(L), reactions.R_B, `RB=${(reactions.R_B/1e3).toFixed(1)}kN`);
  }

  return html;
}

function renderUDL(ld, bx, loadTop, beamTop, labelY, pal=LOAD_PALETTE[0], mid='L0') {
  const x0 = bx(ld.x_start), x1 = bx(ld.x_end);
  const spanPx = x1 - x0;
  if (spanPx < 2) return { body: '', label: '' };

  const topY = loadTop, botY = beamTop - 1;
  const count = Math.max(DIAG.ARR_MIN, Math.round(spanPx / DIAG.ARR_SPACING));
  const step  = spanPx / (count - 1);

  let body = `<defs>
    <marker id="arr${mid}" viewBox="0 0 10 10" refX="9" refY="5"
            markerWidth="5.5" markerHeight="5.5" orient="auto">
      <path d="M1 1.5 L9 5 L1 8.5" fill="none" stroke="${pal.stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    </marker>
  </defs>`;

  body += `<rect x="${x0}" y="${topY}" width="${spanPx}" height="${botY - topY}"
    fill="${pal.dim}"/>`;
  body += `<line x1="${x0}" y1="${topY}" x2="${x1}" y2="${topY}"
    stroke="${pal.stroke}" stroke-width="1.5" stroke-linecap="round"
    stroke-dasharray="4 3" opacity=".9"/>`;

  for (let i = 0; i < count; i++) {
    const ax = x0 + i * step;
    body += `<line x1="${ax}" y1="${topY + 1}" x2="${ax}" y2="${botY}"
      stroke="${pal.stroke}" stroke-width="1.25" opacity=".88"
      marker-end="url(#arr${mid})"/>`;
  }

  const mx = (x0 + x1) / 2;
  const labelText = `${ld.magnitude} kN/m`;
  const lw = labelText.length * 5.6 + 12;
  const label = `
    <rect x="${mx - lw/2}" y="${labelY}" width="${lw}" height="15" rx="2"
      fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="0.75"/>
    <text x="${mx}" y="${labelY + 10.5}" text-anchor="middle" font-size="9" font-weight="500"
      fill="${pal.stroke}" font-family="Consolas,monospace">${labelText}</text>`;

  return { body, label };
}

function renderVDL(ld, bx, loadTop, beamTop, labelY, pal=LOAD_PALETTE[3], mid='L0') {
  const x0   = bx(ld.x_start), x1 = bx(ld.x_end);
  const spanPx = x1 - x0;
  if (spanPx < 2) return { body: '', label: '' };

  const maxW  = Math.max(ld.w_end, ld.w_start, 0.001);
  const botY  = beamTop - 1;
  const MAXH  = Math.max(24, botY - loadTop);
  const hLeft  = MAXH * (ld.w_start / maxW);
  const hRight = MAXH * (ld.w_end   / maxW);

  const p0x = x0, p0y = botY - hLeft;
  const p1x = x1, p1y = botY - hRight;

  let body = `<defs>
    <marker id="arr${mid}" viewBox="0 0 10 10" refX="9" refY="5"
            markerWidth="5.5" markerHeight="5.5" orient="auto">
      <path d="M1 1.5 L9 5 L1 8.5" fill="none" stroke="${pal.stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    </marker>
  </defs>`;

  body += `<polygon points="${p0x},${p0y} ${p1x},${p1y} ${p1x},${botY} ${p0x},${botY}"
    fill="${pal.stroke}" opacity=".13"/>`;
  body += `<line x1="${p0x}" y1="${p0y}" x2="${p1x}" y2="${p1y}"
    stroke="${pal.stroke}" stroke-width="1.5" opacity=".88"/>`;

  const count = Math.max(DIAG.ARR_MIN, Math.round(spanPx / DIAG.ARR_SPACING));
  for (let i = 0; i < count; i++) {
    const t   = i / (count - 1);
    const ax  = x0 + t * spanPx;
    const h   = hLeft + t * (hRight - hLeft);
    if (h < 8) continue;
    body += `<line x1="${ax}" y1="${botY - h + 1}" x2="${ax}" y2="${botY}"
      stroke="${pal.stroke}" stroke-width="1.25" opacity=".85"
      marker-end="url(#arr${mid})"/>`;
  }

  const mx = (x0 + x1) / 2;
  const labelText = `${ld.w_start}→${ld.w_end} kN/m`;
  const lw = labelText.length * 5.6 + 12;
  const label = `
    <rect x="${mx - lw/2}" y="${labelY}" width="${lw}" height="15" rx="2"
      fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="0.75"/>
    <text x="${mx}" y="${labelY + 10.5}" text-anchor="middle" font-size="9" font-weight="500"
      fill="${pal.stroke}" font-family="Consolas,monospace">${labelText}</text>`;

  return { body, label };
}

function renderPoint(ld, bx, loadTop, beamTop, labelY, pal=LOAD_PALETTE[4], mid='L0') {
  const px   = bx(ld.x);
  const botY = beamTop - 1;
  const labelText = `${ld.magnitude} kN`;
  const pw = labelText.length * 5.6 + 12;
  const arrowStartY = Math.max(loadTop, labelY + 17);

  let body = `<defs>
    <marker id="arr${mid}" viewBox="0 0 10 10" refX="9" refY="5"
            markerWidth="6.5" markerHeight="6.5" orient="auto">
      <path d="M1 1.5 L9 5 L1 8.5" fill="none" stroke="${pal.stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </marker>
  </defs>`;

  body += `<line x1="${px}" y1="${arrowStartY}" x2="${px}" y2="${botY}"
    stroke="${pal.stroke}" stroke-width="2" marker-end="url(#arr${mid})"/>`;

  const label = `
    <rect x="${px - pw/2}" y="${labelY}" width="${pw}" height="15" rx="2"
      fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="0.75"/>
    <text x="${px}" y="${labelY + 10.5}" text-anchor="middle" font-size="9" font-weight="500"
      fill="${pal.stroke}" font-family="Consolas,monospace">${labelText}</text>`;

  return { body, label };
}

function renderMoment(ld, bx, beamTop, labelY, pal=LOAD_PALETTE[2], mid='L0') {
  const px = bx(ld.x);
  const r  = 13;
  const cy = beamTop - r - 7;
  const d  = r * Math.SQRT1_2; // 45° offset for a symmetric 270° arc open at bottom
  const isCW = ld.magnitude < 0;

  // CCW (+): start bottom-right (+45°), sweep=0 over top to bottom-left (+135°)
  // CW  (-): start bottom-left (+135°), sweep=1 over top to bottom-right (+45°)
  const sx = isCW ? px - d : px + d;
  const sy = cy + d;
  const ex = isCW ? px + d : px - d;
  const ey = cy + d;
  const sweep = isCW ? 1 : 0;

  let body = `<defs>
    <marker id="arrMom${mid}" viewBox="0 0 10 10" refX="7" refY="5"
            markerWidth="5.5" markerHeight="5.5" orient="auto">
      <path d="M1 1.5 L9 5 L1 8.5 Z" fill="${pal.stroke}"/>
    </marker>
  </defs>`;

  body += `<line x1="${px}" y1="${labelY + 15}" x2="${px}" y2="${cy - r - 3}"
    stroke="${pal.stroke}" stroke-width="0.8" stroke-dasharray="2 2" opacity=".55"/>`;
  body += `<circle cx="${px}" cy="${beamTop}" r="2.8" fill="${pal.stroke}"/>`;
  body += `<path d="M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 1 ${sweep} ${ex.toFixed(2)} ${ey.toFixed(2)}"
    fill="none" stroke="#171717" stroke-width="4.5" stroke-linecap="round"/>`;
  body += `<path d="M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 1 ${sweep} ${ex.toFixed(2)} ${ey.toFixed(2)}"
    fill="none" stroke="${pal.stroke}" stroke-width="2" stroke-linecap="round"
    marker-end="url(#arrMom${mid})"/>`;

  const dirSym = isCW ? '↻' : '↺';
  const labelText = `${dirSym} ${ld.magnitude} kN·m`;
  const lw = labelText.length * 5.6 + 12;
  const label = `
    <rect x="${px - lw/2}" y="${labelY}" width="${lw}" height="15" rx="2"
      fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="0.75"/>
    <text x="${px}" y="${labelY + 10.5}" text-anchor="middle" font-size="9" font-weight="500"
      fill="${pal.stroke}" font-family="Consolas,monospace">${labelText}</text>`;

  return { body, label };
}

function pinSupport(cx, y) {
  const h = 20, hw = 14;
  return `
  <polygon points="${cx},${y} ${cx-hw},${y+h} ${cx+hw},${y+h}"
    fill="none" stroke="${C.muted}" stroke-width="1.3" stroke-linejoin="round"/>
  <line x1="${cx-hw-4}" y1="${y+h+3}" x2="${cx+hw+4}" y2="${y+h+3}" stroke="${C.muted}" stroke-width="1.1"/>
  <line x1="${cx-hw-4}" y1="${y+h+3}" x2="${cx-hw-1}" y2="${y+h+7}" stroke="${C.label}" stroke-width="0.9"/>
  <line x1="${cx-hw+2}" y1="${y+h+3}" x2="${cx-hw+5}" y2="${y+h+7}" stroke="${C.label}" stroke-width="0.9"/>
  <line x1="${cx+hw-4}" y1="${y+h+3}" x2="${cx+hw-1}" y2="${y+h+7}" stroke="${C.label}" stroke-width="0.9"/>
  <line x1="${cx+hw}"   y1="${y+h+3}" x2="${cx+hw+3}" y2="${y+h+7}" stroke="${C.label}" stroke-width="0.9"/>`;
}

function rollerSupport(cx, y) {
  const r = 7;
  return `
  <circle cx="${cx}" cy="${y+r+2}" r="${r}" fill="none" stroke="${C.muted}" stroke-width="1.3"/>
  <line x1="${cx-r-5}" y1="${y+2*r+4}" x2="${cx+r+5}" y2="${y+2*r+4}" stroke="${C.muted}" stroke-width="1.1"/>
  <line x1="${cx-r-5}" y1="${y+2*r+4}" x2="${cx-r-2}" y2="${y+2*r+8}" stroke="${C.label}" stroke-width="0.9"/>
  <line x1="${cx-r+1}" y1="${y+2*r+4}" x2="${cx-r+4}" y2="${y+2*r+8}" stroke="${C.label}" stroke-width="0.9"/>
  <line x1="${cx+r-3}" y1="${y+2*r+4}" x2="${cx+r}"   y2="${y+2*r+8}" stroke="${C.label}" stroke-width="0.9"/>
  <line x1="${cx+r+1}" y1="${y+2*r+4}" x2="${cx+r+4}" y2="${y+2*r+8}" stroke="${C.label}" stroke-width="0.9"/>`;
}

function fixedWall(x, beamTop, beamBot, rightSide) {
  const wx  = rightSide ? x : x - 8;
  const WW  = 8;
  const ext = 20;
  const ty  = beamTop - ext, by = beamBot + ext;

  let html = `<rect x="${wx}" y="${ty}" width="${WW}" height="${by - ty}"
    fill="#252831" stroke="#586070" stroke-width="0.9"/>`;

  const face = rightSide ? wx : wx + WW;
  const DIR  = rightSide ? 1 : -1;
  for (let yy = ty + 4; yy < by; yy += 8)
    html += `<line x1="${face}" y1="${yy}" x2="${face + DIR*8}" y2="${yy+6}"
      stroke="#586070" stroke-width="0.9"/>`;

  return html;
}

initCharts();
loads.push({ type: 'udl', magnitude: 10, x_start: 0, x_end: 5 });
renderLoadList();
updateSpecBar();
drawBeamDiagram();