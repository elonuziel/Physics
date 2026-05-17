'use strict';
// ─── Renderer ─────────────────────────────────────────────────────────────────
// bgCanvas: potential map + equipotential lines  (recomputed only when needed)
// fgCanvas: everything else, every frame

const PARTICLE_COLORS = ['#f87171', '#60a5fa', '#4ade80'];  // red, blue, green
const PARTICLE_LABELS = ['q₁', 'q₂', 'q₃'];

class Renderer {
  constructor (bgCanvasId, fgCanvasId, camera) {
    this.bg  = document.getElementById(bgCanvasId);
    this.fg  = document.getElementById(fgCanvasId);
    this.bgCtx = this.bg.getContext('2d');
    this.fgCtx = this.fg.getContext('2d');
    this.cam = camera;

    // Toggle flags
    this.showPotential    = true;
    this.showEquipotential= true;
    this.showFieldLines   = true;
    this.showForces       = true;
    this.showTrails       = true;

    this._bgDirty  = true;   // recompute background on next frame
    this._bgGrid   = null;   // last computed potential grid {w,h,data}
    this.theme     = 'dark';

    // Resize observer
    const obs = new ResizeObserver(() => this._onResize());
    obs.observe(this.fg.parentElement);
    this._onResize();
  }

  _onResize () {
    const el = this.fg.parentElement;
    const w  = el.clientWidth, h = el.clientHeight;
    this.bg.width  = this.fg.width  = w;
    this.bg.height = this.fg.height = h;
    this._bgDirty  = true;
  }

  markBgDirty () { this._bgDirty = true; }

  // ── Background: potential map + equipotentials ────────────────────────────────
  drawBackground (sim) {
    if (!this._bgDirty && !this.showPotential && !this.showEquipotential) return;

    const ctx = this.bgCtx;
    const W = this.bg.width, H = this.bg.height;
    ctx.clearRect(0, 0, W, H);

    const isDark = this.theme === 'dark';
    ctx.fillStyle = isDark ? '#050510' : '#f0f4ff';
    ctx.fillRect(0, 0, W, H);

    if (!this.showPotential && !this.showEquipotential) {
      this._bgDirty = false;
      return;
    }

    // Compute potential on a grid
    const GW = 160, GH = 120;
    const grid = new Float32Array(GW * GH);
    let Vmin = Infinity, Vmax = -Infinity;

    for (let gi = 0; gi < GH; gi++) {
      for (let gj = 0; gj < GW; gj++) {
        const sx = (gj + 0.5) / GW * W;
        const sy = (gi + 0.5) / GH * H;
        const { wx, wy } = this.cam.screenToWorld(sx, sy);
        const V = sim.potentialAt(wx, wy);
        grid[gi * GW + gj] = V;
        if (V < Vmin) Vmin = V;
        if (V > Vmax) Vmax = V;
      }
    }
    this._bgGrid = { GW, GH, grid, Vmin, Vmax };

    if (this.showPotential) {
      // Draw heatmap via ImageData
      const img  = ctx.createImageData(GW, GH);
      const data = img.data;
      const Vspan = Math.max(Math.abs(Vmin), Math.abs(Vmax)) || 1;

      for (let k = 0; k < GW * GH; k++) {
        const t  = Math.tanh(grid[k] / Vspan * 2); // -1..1
        let r, g, b;
        if (isDark) {
          // negative → blue, zero → black, positive → red
          if (t < 0) { r = 0;   g = 0;          b = Math.round(-t * 220); }
          else        { r = Math.round(t * 220); g = 0;          b = 0; }
        } else {
          // negative → light-blue, zero → white, positive → light-red
          if (t < 0) { r = Math.round(220 + t*220); g = Math.round(220 + t*220); b = 255; }
          else        { r = 255; g = Math.round(220 - t*220); b = Math.round(220 - t*220); }
        }
        data[k*4]   = r; data[k*4+1] = g; data[k*4+2] = b; data[k*4+3] = 180;
      }
      // Scale up to canvas
      const tmp = document.createElement('canvas');
      tmp.width = GW; tmp.height = GH;
      tmp.getContext('2d').putImageData(img, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(tmp, 0, 0, W, H);
      ctx.restore();
    }

    // Equipotential contour lines
    if (this.showEquipotential && this._bgGrid) {
      this._drawEquipotentials(ctx, W, H);
    }

    this._bgDirty = false;
  }

  _drawEquipotentials (ctx, W, H) {
    const { GW, GH, grid, Vmin, Vmax } = this._bgGrid;
    const isDark = this.theme === 'dark';
    const lineCol = isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,80,0.18)';

    // Pick ~10 iso-levels
    const levels = [];
    const step = (Vmax - Vmin) / 12;
    if (step <= 0) return;
    for (let l = Vmin + step; l < Vmax - step*0.5; l += step) levels.push(l);

    ctx.strokeStyle = lineCol;
    ctx.lineWidth   = 0.8;

    const idx = (gi, gj) => grid[gi * GW + gj];
    const sx  = (gj) => (gj / GW) * W;
    const sy  = (gi) => (gi / GH) * H;

    for (const V0 of levels) {
      ctx.beginPath();
      // Marching squares lite: linear interpolation on each cell edge
      for (let gi = 0; gi < GH-1; gi++) {
        for (let gj = 0; gj < GW-1; gj++) {
          const v00 = idx(gi,   gj),   v10 = idx(gi,   gj+1);
          const v01 = idx(gi+1, gj),   v11 = idx(gi+1, gj+1);
          // Determine which edges cross V0
          const lerp = (a, b, ga, gb) => ga + (V0-a)/(b-a) * (gb-ga);

          const pts = [];
          if ((v00-V0)*(v10-V0) < 0) pts.push([lerp(v00,v10,sx(gj),sx(gj+1)), sy(gi)]);
          if ((v00-V0)*(v01-V0) < 0) pts.push([sx(gj), lerp(v00,v01,sy(gi),sy(gi+1))]);
          if ((v10-V0)*(v11-V0) < 0) pts.push([sx(gj+1), lerp(v10,v11,sy(gi),sy(gi+1))]);
          if ((v01-V0)*(v11-V0) < 0) pts.push([lerp(v01,v11,sx(gj),sx(gj+1)), sy(gi+1)]);

          if (pts.length >= 2) {
            ctx.moveTo(pts[0][0], pts[0][1]);
            ctx.lineTo(pts[1][0], pts[1][1]);
          }
        }
      }
      ctx.stroke();
      ctx.beginPath(); // fresh path per level for perf
    }
  }

  // ── Foreground: trails, field lines, particles, force arrows ──────────────────
  drawForeground (sim) {
    const ctx = this.fgCtx;
    const W = this.fg.width, H = this.fg.height;
    ctx.clearRect(0, 0, W, H);

    if (this.showTrails)      this._drawTrails(ctx, sim);
    if (this.showFieldLines)  this._drawFieldLines(ctx, sim);
    this._drawParticles(ctx, sim);
    if (this.showForces)      this._drawForces(ctx, sim);
    this._drawScaleBar(ctx);
  }

  _drawTrails (ctx, sim) {
    const n = sim.trail.length;
    if (n < 2) return;
    const keys = [['x0','y0'],['x1','y1'],['x2','y2']];
    for (let p = 0; p < 3; p++) {
      const [xk, yk] = keys[p];
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const { sx, sy } = this.cam.worldToScreen(sim.trail[i][xk], sim.trail[i][yk]);
        const alpha = (i / n) * 0.6;
        if (i === 0) ctx.moveTo(sx, sy);
        else         ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = PARTICLE_COLORS[p] + '99';
      ctx.lineWidth   = 1.2;
      ctx.lineJoin    = 'round';
      ctx.stroke();
    }
  }

  _drawFieldLines (ctx, sim) {
    const SEEDS    = 8;
    const STEPS    = 180;
    const STEP_M   = 0.12;   // metres per integration step
    const isDark   = this.theme === 'dark';
    const col      = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,80,0.15)';

    for (let p = 0; p < 3; p++) {
      const sign = Math.sign(sim.q[p]) || 1;
      const r0   = 0.25; // seed radius around particle
      for (let s = 0; s < SEEDS; s++) {
        const angle = (2 * Math.PI / SEEDS) * s;
        let wx = sim.x[p] + r0 * Math.cos(angle);
        let wy = sim.y[p] + r0 * Math.sin(angle);

        ctx.beginPath();
        const start = this.cam.worldToScreen(wx, wy);
        ctx.moveTo(start.sx, start.sy);

        for (let k = 0; k < STEPS; k++) {
          const { Ex, Ey } = sim.fieldAt(wx, wy);
          const Emag = Math.hypot(Ex, Ey);
          if (Emag < 1e-30) break;
          wx += sign * (Ex / Emag) * STEP_M;
          wy += sign * (Ey / Emag) * STEP_M;
          const { sx, sy } = this.cam.worldToScreen(wx, wy);
          if (sx < -200 || sx > this.fg.width+200 || sy < -200 || sy > this.fg.height+200) break;
          ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = col;
        ctx.lineWidth   = 0.8;
        ctx.stroke();
      }
    }
  }

  _drawParticles (ctx, sim) {
    const isDark = this.theme === 'dark';
    for (let p = 0; p < 3; p++) {
      const { sx, sy } = this.cam.worldToScreen(sim.x[p], sim.y[p]);
      const color      = PARTICLE_COLORS[p];
      const qAbs       = Math.abs(sim.q[p]);
      const radius     = Math.max(6, Math.min(22, 6 + Math.log1p(qAbs) * 3.5));

      // Glow
      ctx.save();
      ctx.shadowColor  = color;
      ctx.shadowBlur   = 18 + radius;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fillStyle    = color;
      ctx.fill();

      // Inner highlight
      const grad = ctx.createRadialGradient(sx-radius*0.3, sy-radius*0.3, 0, sx, sy, radius);
      grad.addColorStop(0, 'rgba(255,255,255,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.beginPath(); ctx.arc(sx, sy, radius, 0, Math.PI*2);
      ctx.fillStyle = grad; ctx.fill();
      ctx.restore();

      // Sign indicator
      ctx.fillStyle  = 'white';
      ctx.font       = `bold ${Math.round(radius*0.9)}px Inter, sans-serif`;
      ctx.textAlign  = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sim.q[p] >= 0 ? '+' : '−', sx, sy);

      // Label
      const fmtQ = (q) => {
        const a = Math.abs(q);
        if (a >= 1) return q.toFixed(2)+' µC';
        if (a >= 0.001) return (q*1000).toFixed(2)+' nC';
        return q.toExponential(2)+' µC';
      };
      ctx.fillStyle    = isDark ? 'rgba(255,255,255,0.85)' : 'rgba(10,10,40,0.85)';
      ctx.font         = '11px Inter, sans-serif';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`${PARTICLE_LABELS[p]} ${fmtQ(sim.q[p])}`, sx, sy - radius - 6);
    }
  }

  _drawForces (ctx, sim) {
    const SCALE = 0.6;   // pixel per N*... scale arrow length
    for (let p = 0; p < 3; p++) {
      const { sx, sy } = this.cam.worldToScreen(sim.x[p], sim.y[p]);
      const f  = sim.forces[p];
      if (!f || f.mag < 1e-30) continue;
      const len = Math.log1p(f.mag * 1e3) * SCALE * 30;
      const ex  = f.fx / f.mag, ey = -f.fy / f.mag; // screen y is flipped
      const ex2 = sx + ex * len, ey2 = sy + ey * len;

      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth   = 2;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur  = 6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex2, ey2);
      ctx.stroke();

      // Arrowhead
      const angle = Math.atan2(ey2 - sy, ex2 - sx);
      const hs = 8;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(ex2, ey2);
      ctx.lineTo(ex2 - hs*Math.cos(angle-0.4), ey2 - hs*Math.sin(angle-0.4));
      ctx.lineTo(ex2 - hs*Math.cos(angle+0.4), ey2 - hs*Math.sin(angle+0.4));
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  _drawScaleBar (ctx) {
    const { metres, px } = this.cam.niceScaleBar();
    const isDark = this.theme === 'dark';
    const x = 16, y = this.fg.height - 16;
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,50,0.6)';
    ctx.lineWidth   = 2;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + px, y);
    ctx.moveTo(x, y-5); ctx.lineTo(x, y+5);
    ctx.moveTo(x+px, y-5); ctx.lineTo(x+px, y+5);
    ctx.stroke();
    ctx.fillStyle  = isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,50,0.7)';
    ctx.font       = '11px JetBrains Mono, monospace';
    ctx.textAlign  = 'center';
    ctx.fillText(metres >= 1 ? metres+'m' : (metres*100).toFixed(0)+'cm', x + px/2, y - 8);
    ctx.restore();
  }

  // ── Public entry ──────────────────────────────────────────────────────────────
  render (sim) {
    this.drawBackground(sim);
    this.drawForeground(sim);
  }
}
