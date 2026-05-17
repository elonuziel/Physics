'use strict';
// ─── UI Controller + Main Loop ────────────────────────────────────────────────
class App {
  constructor () {
    this.sim      = new Simulation();
    this.camera   = new Camera(document.getElementById('fg-canvas'));
    this.renderer = new Renderer('bg-canvas', 'fg-canvas', this.camera);
    this.graph    = new EnergyGraph('graph-canvas');

    this.theme    = 'light';   // default: light mode
    this._raf     = null;

    // Frame timing
    this._lastFrameT   = performance.now();
    this._frameTimeMs  = 0;   // wall-time of last animation frame (ms)

    this._buildChargeRows();
    this._bindControls();
    this._loadPreset('equilateral');
    this._applyTheme();         // apply light theme on boot
    this._loop();
  }

  // ── Charge config panel ───────────────────────────────────────────────────────
  _buildChargeRows () {
    const container = document.getElementById('charge-configs');
    container.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const color = ['#f87171','#60a5fa','#4ade80'][i];
      const label = ['q₁','q₂','q₃'][i];
      const div   = document.createElement('div');
      div.className = 'charge-row';
      div.id        = `charge-row-${i}`;
      div.style.setProperty('--pc', color);
      div.innerHTML = `
        <div class="charge-row-header">
          <span class="charge-dot" style="background:${color}"></span>
          <span class="charge-label">${label}</span>
          <button class="sign-btn plus  active" id="sign-pos-${i}" data-i="${i}" data-sign="1">+</button>
          <button class="sign-btn minus"         id="sign-neg-${i}" data-i="${i}" data-sign="-1">−</button>
          <button class="track-btn" id="track-${i}" data-i="${i}" title="Track particle">🎯</button>
        </div>
        <div class="charge-fields">
          <label>Charge
            <div class="charge-input-wrap">
              <input type="number" id="charge-mag-${i}" value="2" min="0" step="0.1" class="num-input">
              <select id="charge-unit-${i}" class="unit-select">
                <option value="1">µC</option>
                <option value="1e6">C</option>
                <option value="1e-3">nC</option>
              </select>
            </div>
          </label>
          <label>X (m) <input type="number" id="charge-x-${i}" value="0" step="0.1" class="num-input"></label>
          <label>Y (m) <input type="number" id="charge-y-${i}" value="0" step="0.1" class="num-input"></label>
        </div>`;
      container.appendChild(div);
    }
  }

  _getChargeConfig (i) {
    const mag    = parseFloat(document.getElementById(`charge-mag-${i}`).value) || 0;
    const unit   = parseFloat(document.getElementById(`charge-unit-${i}`).value);
    const posBtn = document.getElementById(`sign-pos-${i}`);
    const sign   = posBtn.classList.contains('active') ? 1 : -1;
    const x      = parseFloat(document.getElementById(`charge-x-${i}`).value) || 0;
    const y      = parseFloat(document.getElementById(`charge-y-${i}`).value) || 0;
    return { charge_uC: sign * mag * unit, x, y };
  }

  _setChargeConfig (i, cfg) {
    // cfg: {charge_uC, x, y}
    const mag  = Math.abs(cfg.charge_uC);
    const sign = Math.sign(cfg.charge_uC) >= 0 ? 1 : -1;

    // Pick best unit
    let displayMag, unitVal;
    if (Math.abs(cfg.charge_uC) >= 1e5) {
      displayMag = cfg.charge_uC / 1e6; unitVal = '1e6';     // C
    } else if (Math.abs(cfg.charge_uC) < 0.01) {
      displayMag = cfg.charge_uC * 1e3; unitVal = '1e-3';    // nC
    } else {
      displayMag = cfg.charge_uC;        unitVal = '1';       // µC
    }

    document.getElementById(`charge-mag-${i}`).value  = Math.abs(displayMag).toFixed(3);
    document.getElementById(`charge-unit-${i}`).value = unitVal;
    document.getElementById(`charge-x-${i}`).value    = cfg.x.toFixed(3);
    document.getElementById(`charge-y-${i}`).value    = cfg.y.toFixed(3);

    const posBtn = document.getElementById(`sign-pos-${i}`);
    const negBtn = document.getElementById(`sign-neg-${i}`);
    posBtn.classList.toggle('active', sign > 0);
    negBtn.classList.toggle('active', sign < 0);
  }

  _readAndApply () {
    const configs = [0,1,2].map(i => this._getChargeConfig(i));
    this.sim.setConfig(configs);
    this.renderer.markBgDirty();
  }

  // ── Control bindings ──────────────────────────────────────────────────────────
  _bindControls () {
    // Sign buttons
    document.getElementById('charge-configs').addEventListener('click', e => {
      const btn = e.target.closest('.sign-btn');
      if (!btn) return;
      const i    = +btn.dataset.i;
      const sign = +btn.dataset.sign;
      document.getElementById(`sign-pos-${i}`).classList.toggle('active', sign > 0);
      document.getElementById(`sign-neg-${i}`).classList.toggle('active', sign < 0);
    });

    // Track buttons
    document.getElementById('charge-configs').addEventListener('click', e => {
      const btn = e.target.closest('.track-btn');
      if (!btn) return;
      const i = +btn.dataset.i;
      this.camera.tracking = (this.camera.tracking === i) ? -1 : i;
      document.querySelectorAll('.track-btn').forEach((b,j) =>
        b.classList.toggle('active', j === this.camera.tracking));
    });

    // Playback
    document.getElementById('btn-play').addEventListener('click', () => this._togglePlay());
    document.getElementById('btn-reset').addEventListener('click', () => {
      this.sim.reset();
      this.renderer.markBgDirty();
      this._updatePlayBtn();
    });
    document.getElementById('btn-step').addEventListener('click', () => {
      this.sim.stepOnce();
      this.renderer.markBgDirty();
    });
    document.getElementById('btn-reverse').addEventListener('click', () => {
      this.sim.reversed = !this.sim.reversed;
      const btn = document.getElementById('btn-reverse');
      btn.classList.toggle('active', this.sim.reversed);
    });

    // Apply button
    document.getElementById('btn-apply').addEventListener('click', () => {
      this._readAndApply();
    });

    // Speed slider
    const speedSlider  = document.getElementById('speed-slider');
    const speedDisplay = document.getElementById('speed-display');
    speedSlider.addEventListener('input', () => {
      const v = parseFloat(speedSlider.value);  // -3 to 3
      const mult = Math.pow(10, v);
      this.sim.speedMult = mult;
      speedDisplay.textContent = mult < 0.1  ? mult.toExponential(0)+'×'
                               : mult < 10   ? mult.toFixed(1)+'×'
                               : Math.round(mult)+'×';
    });

    // Zoom buttons
    document.getElementById('btn-zoom-in') .addEventListener('click', () => this.camera.zoomBy(1.4));
    document.getElementById('btn-zoom-out').addEventListener('click', () => this.camera.zoomBy(1/1.4));
    document.getElementById('btn-reset-view').addEventListener('click', () => {
      this.camera.resetView();
      document.querySelectorAll('.track-btn').forEach(b => b.classList.remove('active'));
    });

    // Visualization toggles
    const toggles = {
      'toggle-potential':     () => { this.renderer.showPotential     = document.getElementById('toggle-potential').checked;     this.renderer.markBgDirty(); },
      'toggle-equipotential': () => { this.renderer.showEquipotential = document.getElementById('toggle-equipotential').checked; this.renderer.markBgDirty(); },
      'toggle-fieldlines':    () => { this.renderer.showFieldLines    = document.getElementById('toggle-fieldlines').checked;    },
      'toggle-forces':        () => { this.renderer.showForces        = document.getElementById('toggle-forces').checked;        },
      'toggle-trails':        () => { this.renderer.showTrails        = document.getElementById('toggle-trails').checked;        },
    };
    for (const [id, fn] of Object.entries(toggles))
      document.getElementById(id).addEventListener('change', fn);

    // Preset selector
    document.getElementById('preset-select').addEventListener('change', e => {
      if (e.target.value) this._loadPreset(e.target.value);
    });

    // Theme toggle
    document.getElementById('theme-toggle').addEventListener('click', () => this._toggleTheme());

    // Export CSV
    document.getElementById('btn-export').addEventListener('click', () => this._exportCSV());

    // Keyboard shortcuts
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.code === 'Space')     { e.preventDefault(); this._togglePlay(); }
      if (e.code === 'KeyR')      this.sim.reset();
      if (e.code === 'ArrowRight') this.sim.stepOnce();
    });
  }

  _togglePlay () {
    if (!this.sim._init) this._readAndApply();
    this.sim.running = !this.sim.running;
    this._updatePlayBtn();
  }

  _updatePlayBtn () {
    const btn = document.getElementById('btn-play');
    btn.textContent = this.sim.running ? '⏸ Pause' : '▶ Play';
    btn.title       = this.sim.running ? 'Pause (Space)' : 'Play (Space)';
  }

  _loadPreset (key) {
    const p = PRESETS[key];
    if (!p) return;
    p.configs.forEach((c, i) => this._setChargeConfig(i, c));
    this._readAndApply();
    this.camera.resetView();
    document.getElementById('preset-select').value = key;
    document.querySelectorAll('.track-btn').forEach(b => b.classList.remove('active'));
  }

  _toggleTheme () {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    this._applyTheme();
  }

  _applyTheme () {
    document.body.dataset.theme  = this.theme;
    this.renderer.theme          = this.theme;
    this.renderer.markBgDirty();
    document.getElementById('theme-toggle').textContent = this.theme === 'dark' ? '☀️' : '🌙';
  }

  // ── Stats panel ───────────────────────────────────────────────────────────────
  _updateStats () {
    const sim = this.sim;
    const fmtE = v => {
      const a = Math.abs(v);
      if (a === 0 || !isFinite(v)) return '—';
      if (a < 1e-6) return (v*1e9).toFixed(2)+' nJ';
      if (a < 1e-3) return (v*1e6).toFixed(2)+' µJ';
      if (a < 1)    return (v*1e3).toFixed(2)+' mJ';
      return v.toFixed(4)+' J';
    };
    const fmtF = v => {
      const a = Math.abs(v);
      if (a === 0) return '0 N';
      if (a < 1e-6) return (v*1e9).toFixed(2)+' nN';
      if (a < 1e-3) return (v*1e6).toFixed(2)+' µN';
      if (a < 1)    return (v*1e3).toFixed(2)+' mN';
      return v.toFixed(4)+' N';
    };
    const fmtT = t => {
      const a = Math.abs(t);
      if (a < 1e-3) return (t*1e6).toFixed(2)+' µs';
      if (a < 1)    return (t*1e3).toFixed(2)+' ms';
      if (a < 60)   return t.toFixed(3)+' s';
      return (t/60).toFixed(2)+' min';
    };

    const fmtN = n => n >= 1e6 ? (n/1e6).toFixed(2)+'M'
                   : n >= 1e3  ? (n/1e3).toFixed(1)+'k'
                   : String(n);

    // Compute stats
    document.getElementById('stat-calls-frame').textContent = '12';  // 4 RK4 × 3 pairs
    document.getElementById('stat-frame-time').textContent  =
      this._frameTimeMs.toFixed(1)+' ms  (≈'+Math.round(1000/Math.max(this._frameTimeMs,0.1))+' fps)';
    document.getElementById('stat-total-calls').textContent = fmtN(sim.totalCoulombCalls);
    document.getElementById('stat-compute').textContent =
      sim.lastComputeMs < 0.1 ? (sim.lastComputeMs*1000).toFixed(1)+' µs'
                              : sim.lastComputeMs.toFixed(3)+' ms';
    document.getElementById('stat-simtime').textContent = fmtT(sim.time);
    document.getElementById('stat-ke'     ).textContent = fmtE(sim.energy.KE);
    document.getElementById('stat-pe'     ).textContent = fmtE(sim.energy.PE);
    document.getElementById('stat-te'     ).textContent = fmtE(sim.energy.E);

    // Per-particle forces
    const forceDiv = document.getElementById('stat-forces');
    forceDiv.innerHTML = sim.forces.map((f,i) =>
      `<div class="force-line" style="color:${['#dc2626','#2563eb','#16a34a'][i]}">
        q${i+1}: ${fmtF(f.mag)}</div>`
    ).join('');
  }

  // ── Main animation loop ───────────────────────────────────────────────────────
  _loop () {
    const now = performance.now();
    this._frameTimeMs = now - this._lastFrameT;
    this._lastFrameT  = now;

    this.sim.step();
    this.camera.updateTracking(this.sim);
    this.renderer.render(this.sim);
    this.graph.draw(this.sim.energyHistory, this.theme);
    this._updateStats();
    this._raf = requestAnimationFrame(() => this._loop());
  }

  // ── CSV / Excel export ───────────────────────────────────────────────────────
  _exportCSV () {
    const sim = this.sim;
    const h   = sim.energyHistory;
    if (!h || h.length === 0) {
      alert('No simulation data yet. Run the simulation first.');
      return;
    }
    const q = (v) => `"${String(v).replace(/"/g,'""')}"`;
    const n = (v, d=6) => isFinite(v) ? v.toFixed(d) : 'NaN';
    const rows = [];

    // Config
    rows.push(['=== SIMULATION CONFIGURATION ===']);
    rows.push(['Parameter','q₁','q₂','q₃']);
    const initQ = sim._init ? sim._init.map(c => c.charge_uC) : [...sim.q];
    const initX = sim._init ? sim._init.map(c => c.x)         : [...sim.x];
    const initY = sim._init ? sim._init.map(c => c.y)         : [...sim.y];
    rows.push(['Charge (signed µC)', ...initQ.map(v=>n(v,6))]);
    rows.push(['Initial X (m)',       ...initX.map(v=>n(v,6))]);
    rows.push(['Initial Y (m)',       ...initY.map(v=>n(v,6))]);
    rows.push([]);

    // Physics constants
    rows.push(['=== PHYSICS CONSTANTS ===']);
    rows.push(['Coulomb constant k (N·m²/C²)', '8.988e9']);
    rows.push(['Softening length ε (m)', '0.05']);
    rows.push(['RK4 base time-step dt (s)', n(sim.dt,6)]);
    rows.push(['Speed multiplier', n(sim.speedMult,4)]);
    rows.push(['Effective dt (s)', n(sim.dt*sim.speedMult,6)]);
    rows.push(['Coulomb calls per RK4 step', '12  (4 stages × 3 unique pairs)']);
    rows.push(['Total Coulomb calls (session)', String(sim.totalCoulombCalls)]);
    rows.push(['Time direction', sim.reversed ? 'REVERSED' : 'Forward']);
    rows.push([]);

    // Time-series data
    rows.push(['=== TIME-SERIES SIMULATION DATA ===']);
    rows.push([
      'Sim Time (s)',
      'KE (J)','PE (J)','Total E (J)',
      'x1 (m)','y1 (m)','x2 (m)','y2 (m)','x3 (m)','y3 (m)',
      '|F1| (N)','F1x (N)','F1y (N)',
      '|F2| (N)','F2x (N)','F2y (N)',
      '|F3| (N)','F3x (N)','F3y (N)',
      'Cumulative Coulomb Calls',
    ]);
    for (const p of h) {
      rows.push([
        n(p.t,8),
        n(p.KE,8),n(p.PE,8),n(p.E,8),
        n(p.x0,6),n(p.y0,6),n(p.x1,6),n(p.y1,6),n(p.x2,6),n(p.y2,6),
        n(p.f0,8),n(p.f0x,8),n(p.f0y,8),
        n(p.f1,8),n(p.f1x,8),n(p.f1y,8),
        n(p.f2,8),n(p.f2x,8),n(p.f2y,8),
        String(p.coulombCallsCumulative ?? ''),
      ]);
    }

    // Assemble + download
    const csv  = rows.map(row => row.map(cell => {
      const s = String(cell);
      return (s.includes(',') || s.includes('"') || s.includes('\n')) ? q(s) : s;
    }).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF'+csv], {type:'text/csv;charset=utf-8;'});
    const url  = URL.createObjectURL(blob);
    const ts   = new Date().toISOString().slice(0,19).replace(/[:.]/g,'-');
    const a    = document.createElement('a');
    a.href = url;  a.download = `coulomb-sim-${ts}.csv`;
    document.body.appendChild(a);  a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }
}

// Boot
window.addEventListener('DOMContentLoaded', () => { window.app = new App(); });

