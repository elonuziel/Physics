'use strict';
// ─── roundRect polyfill for older Chrome/Firefox ──────────────────────────────
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
    r = Math.min(r, w/2, h/2);
    this.moveTo(x+r, y);
    this.lineTo(x+w-r, y); this.arcTo(x+w, y,   x+w,   y+r,   r);
    this.lineTo(x+w,   y+h-r); this.arcTo(x+w, y+h, x+w-r, y+h,   r);
    this.lineTo(x+r,   y+h); this.arcTo(x,   y+h, x,     y+h-r, r);
    this.lineTo(x,     y+r); this.arcTo(x,   y,   x+r,   y,     r);
    this.closePath();
    return this;
  };
}
// ─── Energy Graph ─────────────────────────────────────────────────────────────
class EnergyGraph {
  constructor (canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx    = this.canvas.getContext('2d');
    this.hover  = null;   // {x, y} in canvas pixels

    this.canvas.addEventListener('mousemove', e => {
      const r = this.canvas.getBoundingClientRect();
      this.hover = { x: e.clientX - r.left, y: e.clientY - r.top };
    });
    this.canvas.addEventListener('mouseleave', () => { this.hover = null; });
  }

  draw (history, theme) {
    const c   = this.canvas;
    const ctx = this.ctx;
    const W   = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);

    const isDark = (theme === 'dark');
    const bg     = isDark ? 'rgba(10,12,30,0.85)' : 'rgba(240,244,255,0.85)';
    const grid   = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,20,0.08)';
    const text   = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,40,0.6)';

    // Background
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 8);
    ctx.fill();

    if (!history || history.length < 2) {
      ctx.fillStyle = text;
      ctx.font = '11px Inter';
      ctx.textAlign = 'center';
      ctx.fillText('Run simulation to see energy', W/2, H/2);
      return;
    }

    const PAD = { top: 12, right: 10, bottom: 28, left: 52 };
    const gW  = W - PAD.left - PAD.right;
    const gH  = H - PAD.top  - PAD.bottom;

    // Data ranges
    const tMin = history[0].t, tMax = history[history.length-1].t;
    let eMin = Infinity, eMax = -Infinity;
    for (const p of history) {
      eMin = Math.min(eMin, p.KE, p.PE, p.E);
      eMax = Math.max(eMax, p.KE, p.PE, p.E);
    }
    const ePad = (eMax - eMin) * 0.1 || 1e-6;
    eMin -= ePad; eMax += ePad;

    const tx = t => PAD.left + (t - tMin) / (tMax - tMin || 1) * gW;
    const ty = e => PAD.top  + (1 - (e - eMin) / (eMax - eMin)) * gH;

    // Grid lines
    ctx.strokeStyle = grid;
    ctx.lineWidth   = 1;
    for (let i = 0; i <= 4; i++) {
      const y = PAD.top + i * gH / 4;
      ctx.beginPath(); ctx.moveTo(PAD.left, y); ctx.lineTo(PAD.left+gW, y); ctx.stroke();
    }

    // Axis labels
    ctx.fillStyle  = text;
    ctx.font       = '10px JetBrains Mono, monospace';
    ctx.textAlign  = 'right';
    const fmt = v => {
      const a = Math.abs(v);
      if (a === 0) return '0';
      if (a < 1e-6) return (v*1e9).toFixed(1)+'n';
      if (a < 1e-3) return (v*1e6).toFixed(1)+'µ';
      if (a < 1)    return (v*1e3).toFixed(1)+'m';
      return v.toFixed(2);
    };
    for (let i = 0; i <= 4; i++) {
      const e = eMin + (eMax - eMin) * (1 - i/4);
      ctx.fillText(fmt(e)+'J', PAD.left - 3, PAD.top + i*gH/4 + 4);
    }

    // Draw a line series
    const drawLine = (key, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth   = 1.8;
      ctx.lineJoin    = 'round';
      ctx.beginPath();
      history.forEach((p, idx) => {
        const px = tx(p.t), py = ty(p[key]);
        if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
    };

    drawLine('PE', '#22d3ee');
    drawLine('KE', '#fbbf24');
    drawLine('E',  '#f8fafc');

    // Time axis label
    ctx.fillStyle  = text;
    ctx.textAlign  = 'center';
    ctx.font       = '10px JetBrains Mono, monospace';
    const fmtT = t => {
      const a = Math.abs(t);
      if (a < 1e-3) return (t*1e6).toFixed(1)+'µs';
      if (a < 1)    return (t*1e3).toFixed(1)+'ms';
      return t.toFixed(2)+'s';
    };
    ctx.fillText(fmtT(tMin), PAD.left, H - 6);
    ctx.fillText(fmtT(tMax), PAD.left + gW, H - 6);
    ctx.fillText(fmtT((tMin+tMax)/2), PAD.left + gW/2, H - 6);

    // Hover tooltip
    if (this.hover) {
      const hx = this.hover.x;
      if (hx >= PAD.left && hx <= PAD.left + gW) {
        const t  = tMin + (hx - PAD.left) / gW * (tMax - tMin);
        // nearest sample
        let best = history[0], bestD = Infinity;
        for (const p of history) {
          const d = Math.abs(p.t - t);
          if (d < bestD) { bestD = d; best = p; }
        }
        const bx = tx(best.t);
        ctx.setLineDash([3,3]);
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth   = 1;
        ctx.beginPath(); ctx.moveTo(bx, PAD.top); ctx.lineTo(bx, PAD.top+gH); ctx.stroke();
        ctx.setLineDash([]);

        const tipW = 110, tipH = 64, tipX = Math.min(bx+6, W-tipW-4), tipY = PAD.top+4;
        ctx.fillStyle = isDark ? 'rgba(15,20,40,0.92)' : 'rgba(240,246,255,0.95)';
        ctx.beginPath(); ctx.roundRect(tipX, tipY, tipW, tipH, 6); ctx.fill();
        ctx.fillStyle = text; ctx.font = '10px JetBrains Mono, monospace'; ctx.textAlign='left';
        ctx.fillText('t = '+fmtT(best.t),   tipX+6, tipY+14);
        ctx.fillStyle='#fbbf24'; ctx.fillText('KE '+fmt(best.KE)+'J', tipX+6, tipY+28);
        ctx.fillStyle='#22d3ee'; ctx.fillText('PE '+fmt(best.PE)+'J', tipX+6, tipY+42);
        ctx.fillStyle='#f8fafc'; ctx.fillText('E  '+fmt(best.E)+'J',  tipX+6, tipY+56);
      }
    }
  }
}
