'use strict';
// ─── UI Controller + Main Loop ────────────────────────────────────────────────
class App {
  constructor () {
    this.sim      = new Simulation();
    this.camera   = new Camera(document.getElementById('fg-canvas'));
    this.renderer = new Renderer('bg-canvas', 'fg-canvas', this.camera);
    this.graph    = new EnergyGraph('graph-canvas');

    this.theme    = 'dark';
    this._raf     = null;

    this._buildChargeRows();
    this._bindControls();
    this._loadPreset('equilateral');   // start with a pretty preset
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

    document.getElementById('stat-pairs'  ).textContent = '3';
    document.getElementById('stat-calls'  ).textContent = '12';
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
      `<div class="force-line" style="color:${['#f87171','#60a5fa','#4ade80'][i]}">
        q${i+1}: ${fmtF(f.mag)}</div>`
    ).join('');
  }

  // ── Main animation loop ───────────────────────────────────────────────────────
  _loop () {
    this.sim.step();
    this.camera.updateTracking(this.sim);
    this.renderer.render(this.sim);
    this.graph.draw(this.sim.energyHistory, this.theme);
    this._updateStats();
    this._raf = requestAnimationFrame(() => this._loop());
  }
}

// Boot
window.addEventListener('DOMContentLoaded', () => { window.app = new App(); });
