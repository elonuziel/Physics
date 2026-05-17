'use strict';
// ─── Camera: zoom / pan / track-particle ──────────────────────────────────────
class Camera {
  constructor (canvas) {
    this.canvas  = canvas;
    this.scale   = 50;        // pixels per metre (default)
    this.originX = 0;         // world-space centre of viewport (m)
    this.originY = 0;
    this.tracking = -1;       // index of particle being tracked, or -1

    this._drag     = false;
    this._dragStartX = 0;
    this._dragStartY = 0;
    this._dragOriginX = 0;
    this._dragOriginY = 0;

    this._bindEvents();
  }

  // ── Coordinate transforms ─────────────────────────────────────────────────────
  worldToScreen (wx, wy) {
    const cx = this.canvas.width  / 2;
    const cy = this.canvas.height / 2;
    return {
      sx: cx + (wx - this.originX) * this.scale,
      sy: cy - (wy - this.originY) * this.scale,   // y-axis up
    };
  }

  screenToWorld (sx, sy) {
    const cx = this.canvas.width  / 2;
    const cy = this.canvas.height / 2;
    return {
      wx: (sx - cx) / this.scale + this.originX,
      wy: -(sy - cy) / this.scale + this.originY,
    };
  }

  // How many metres fit across the canvas width
  get viewWidthM  () { return this.canvas.width  / this.scale; }
  get viewHeightM () { return this.canvas.height / this.scale; }

  // ── Zoom ──────────────────────────────────────────────────────────────────────
  zoomBy (factor, pivotSX, pivotSY) {
    // Keep the world point under pivot fixed
    const pw = this.screenToWorld(pivotSX ?? this.canvas.width/2,
                                  pivotSY ?? this.canvas.height/2);
    this.scale = Math.max(5, Math.min(2000, this.scale * factor));
    const ps   = this.worldToScreen(pw.wx, pw.wy);
    const pivX = pivotSX ?? this.canvas.width/2;
    const pivY = pivotSY ?? this.canvas.height/2;
    this.originX += (ps.sx - pivX) / this.scale;
    this.originY -= (ps.sy - pivY) / this.scale;
  }

  resetView () {
    this.scale    = 50;
    this.originX  = 0;
    this.originY  = 0;
    this.tracking = -1;
  }

  // ── Track a particle (smoothly centre on it) ──────────────────────────────────
  updateTracking (sim) {
    if (this.tracking < 0) return;
    const i = this.tracking;
    const tx = sim.x[i], ty = sim.y[i];
    const alpha = 0.08;   // smoothing
    this.originX += (tx - this.originX) * alpha;
    this.originY += (ty - this.originY) * alpha;
  }

  // ── Ruler (scale bar) ─────────────────────────────────────────────────────────
  niceScaleBar () {
    // Find a nice round number of metres that is ~15 % of canvas width
    const rawM   = 0.15 * this.canvas.width / this.scale;
    const exp    = Math.floor(Math.log10(rawM));
    const nice   = [1, 2, 5, 10];
    const mag    = Math.pow(10, exp);
    let chosen   = nice[0] * mag;
    for (const n of nice) {
      chosen = n * mag;
      if (chosen >= rawM * 0.8) break;
    }
    const px = chosen * this.scale;
    return { metres: chosen, px };
  }

  // ── Event bindings ─────────────────────────────────────────────────────────────
  _bindEvents () {
    const c = this.canvas;

    // Wheel zoom
    c.addEventListener('wheel', e => {
      e.preventDefault();
      const rect   = c.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.15 : 1/1.15;
      this.zoomBy(factor, e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: false });

    // Drag pan
    c.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      this._drag = true;
      this._dragStartX  = e.clientX;
      this._dragStartY  = e.clientY;
      this._dragOriginX = this.originX;
      this._dragOriginY = this.originY;
    });
    window.addEventListener('mousemove', e => {
      if (!this._drag) return;
      const dx = (e.clientX - this._dragStartX) / this.scale;
      const dy = (e.clientY - this._dragStartY) / this.scale;
      this.originX = this._dragOriginX - dx;
      this.originY = this._dragOriginY + dy;
      this.tracking = -1;
    });
    window.addEventListener('mouseup', () => { this._drag = false; });

    // Touch pan / pinch-zoom
    let lastDist = null;
    let lastTX = null, lastTY = null;
    c.addEventListener('touchstart', e => {
      if (e.touches.length === 1) {
        lastTX = e.touches[0].clientX;
        lastTY = e.touches[0].clientY;
        this._dragOriginX = this.originX;
        this._dragOriginY = this.originY;
      }
      if (e.touches.length === 2) {
        lastDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY);
      }
    }, { passive: true });
    c.addEventListener('touchmove', e => {
      e.preventDefault();
      if (e.touches.length === 1 && lastTX !== null) {
        const dx = (e.touches[0].clientX - lastTX) / this.scale;
        const dy = (e.touches[0].clientY - lastTY) / this.scale;
        this.originX = this._dragOriginX - dx;
        this.originY = this._dragOriginY + dy;
      }
      if (e.touches.length === 2 && lastDist !== null) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY);
        this.zoomBy(d / lastDist);
        lastDist = d;
      }
    }, { passive: false });
    c.addEventListener('touchend', () => { lastDist = null; });
  }
}
