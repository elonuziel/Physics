'use strict';
// ─── Why 12 Coulomb calls per RK4 step? ──────────────────────────────────────
//
//  Step 1 — Count PAIRS, not bodies.
//  3 bodies interact in pairs: (1–2), (1–3), (2–3)  →  C(3,2) = 3 unique pairs.
//  Each pair evaluation yields forces on BOTH particles (Newton's 3rd law),
//  so 3 Coulomb calls fully describe all forces in the system at any instant.
//
//  Step 2 — RK4 evaluates forces 4 separate times per time step.
//  The 4th-order Runge-Kutta integrator achieves accuracy by sampling the
//  derivative (= the forces) at four intermediate points within each step:
//    k1 → forces at position(t)                           [start of step]
//    k2 → forces at position(t) + ½Δt·k1                 [midpoint, pass 1]
//    k3 → forces at position(t) + ½Δt·k2                 [midpoint, pass 2]
//    k4 → forces at position(t) +  Δt·k3                 [end of step]
//  Each of those 4 evaluations must call Coulomb for all 3 pairs.
//
//  Therefore:   3 pairs  ×  4 RK4 stages  =  12 Coulomb calls per step.
//
//  A naive Euler integrator would need only 1 stage → 3 calls/step (4× cheaper)
//  but it is far less accurate and cannot reliably reverse time.
//
// ─── Physics constants ────────────────────────────────────────────────────────
// Simulation uses charges in µC and positions in metres.
// With K_SIM = 1 a pair of 1 µC charges 1 m apart exerts 1 sim-unit of force,
// giving 1 m/s² acceleration (equivalent real mass ≈ 8.988 g, never shown).
// Multiply sim forces / energies by PHYS_SCALE to get SI Newtons / Joules.
const K_SIM      = 1.0;          // sim Coulomb constant  (µC·µC / m²)
const PHYS_SCALE = 8.988e-3;     // sim → SI  (N or J)
const SOFTENING  = 0.05;         // metres — prevents 1/r singularity
const SOFTsq     = SOFTENING * SOFTENING;

// ─── Simulation class ─────────────────────────────────────────────────────────
class Simulation {
  constructor () {
    // Particle state — charges in µC, positions in m, velocities in m/s
    this.q  = [0, 0, 0];   // charge (signed µC)
    this.x  = [0, 0, 0];
    this.y  = [0, 0, 0];
    this.vx = [0, 0, 0];
    this.vy = [0, 0, 0];

    this._init = null;       // snapshot for reset

    // Time control
    this.time          = 0;     // accumulated sim seconds
    this.dt            = 0.08;  // base time-step (s)
    this.speedMult     = 1.0;   // multiplied onto dt
    this.running       = false;
    this.reversed      = false;

    // Per-frame stats
    this.lastComputeMs        = 0;
    this.coulombCallsPerStep  = 12;  // 4 RK4 stages × 3 pairs
    this.uniquePairs          = 3;
    this.totalCoulombCalls    = 0;   // accumulated since last reset

    // Trail history: array of [{x0,y0,x1,y1,x2,y2}]
    this.trail      = [];
    this.MAX_TRAIL  = 400;

    // Energy history for graph
    this.energyHistory = [];   // [{t, KE, PE, E}]
    this.MAX_ENERGY    = 600;

    // Cached last-frame values (read by renderer / UI)
    this.forces = [{fx:0,fy:0},{fx:0,fy:0},{fx:0,fy:0}];
    this.energy = {KE:0, PE:0, E:0};
  }

  // ── Configuration ────────────────────────────────────────────────────────────
  setConfig (configs) {
    // configs: [{charge_uC, x, y}, …] for each of the 3 particles
    for (let i = 0; i < 3; i++) {
      this.q[i]  = configs[i].charge_uC;
      this.x[i]  = configs[i].x;
      this.y[i]  = configs[i].y;
      this.vx[i] = 0;
      this.vy[i] = 0;
    }
    this._init = configs.map(c => ({...c}));
    this.time             = 0;
    this.trail            = [];
    this.energyHistory    = [];
    this.totalCoulombCalls= 0;
    this._cacheState();
  }

  reset () {
    if (!this._init) return;
    this.setConfig(this._init);  // setConfig already resets totalCoulombCalls
    this.running  = false;
    this.reversed = false;
  }

  // ── Coulomb forces ────────────────────────────────────────────────────────────
  // Returns [{fx,fy}, …] for given position arrays (sim units, a = F since m_sim=1)
  _forces (xs, ys) {
    const fx = [0, 0, 0], fy = [0, 0, 0];
    const PAIRS = [[0,1],[0,2],[1,2]];
    for (const [i, j] of PAIRS) {
      const dx   = xs[j] - xs[i];
      const dy   = ys[j] - ys[i];
      const r2   = dx*dx + dy*dy + SOFTsq;
      const r    = Math.sqrt(r2);
      // Coulomb: F = K * qi * qj / r²
      // Same sign (repulsive) → Fmag > 0 → pushes i away from j
      // Force on i from j:  F⃗_i = –Fmag · r̂_ij  where r̂_ij = (dx,dy)/r
      const Fmag = K_SIM * this.q[i] * this.q[j] / r2;
      const ex   = dx / r, ey = dy / r;
      fx[i] -= Fmag * ex;  fy[i] -= Fmag * ey;
      fx[j] += Fmag * ex;  fy[j] += Fmag * ey;
    }
    return [{fx:fx[0],fy:fy[0]},{fx:fx[1],fy:fy[1]},{fx:fx[2],fy:fy[2]}];
  }

  // ── RK4 integrator ────────────────────────────────────────────────────────────
  _rk4 (dt) {
    const x0  = [...this.x],  y0  = [...this.y];
    const vx0 = [...this.vx], vy0 = [...this.vy];

    const advance = (xs, ys, vxs, vys, h, acc) => ({
      xs:  xs.map((v,i)  => v + h * vxs[i]),
      ys:  ys.map((v,i)  => v + h * vys[i]),
      vxs: vxs.map((v,i) => v + h * acc[i].fx),
      vys: vys.map((v,i) => v + h * acc[i].fy),
    });

    // k1
    const a1 = this._forces(x0, y0);
    // k2
    const s1  = advance(x0, y0, vx0, vy0, dt*0.5, a1);
    const a2  = this._forces(s1.xs, s1.ys);
    // k3
    const s2  = advance(x0, y0, vx0, vy0, dt*0.5, a2);
    const a3  = this._forces(s2.xs, s2.ys);
    // k4
    const s3  = advance(x0, y0, vx0, vy0, dt, a3);
    const a4  = this._forces(s3.xs, s3.ys);

    // Combine
    for (let i = 0; i < 3; i++) {
      this.x[i]  += (dt/6)*(vx0[i] + 2*s1.vxs[i] + 2*s2.vxs[i] + s3.vxs[i]);
      this.y[i]  += (dt/6)*(vy0[i] + 2*s1.vys[i] + 2*s2.vys[i] + s3.vys[i]);
      this.vx[i] += (dt/6)*(a1[i].fx + 2*a2[i].fx + 2*a3[i].fx + a4[i].fx);
      this.vy[i] += (dt/6)*(a1[i].fy + 2*a2[i].fy + 2*a3[i].fy + a4[i].fy);
    }
  }

  // ── Energy ────────────────────────────────────────────────────────────────────
  _computeEnergy () {
    let KE = 0, PE = 0;
    for (let i = 0; i < 3; i++) KE += 0.5*(this.vx[i]**2 + this.vy[i]**2);
    const PAIRS = [[0,1],[0,2],[1,2]];
    for (const [i,j] of PAIRS) {
      const dx = this.x[j]-this.x[i], dy = this.y[j]-this.y[i];
      const r  = Math.sqrt(dx*dx + dy*dy + SOFTsq);
      PE += K_SIM * this.q[i] * this.q[j] / r;
    }
    return { KE: KE * PHYS_SCALE, PE: PE * PHYS_SCALE, E: (KE+PE)*PHYS_SCALE };
  }

  _cacheState () {
    this.forces = this._forces(this.x, this.y).map(f => ({
      fx: f.fx * PHYS_SCALE, fy: f.fy * PHYS_SCALE,
      mag: Math.hypot(f.fx, f.fy) * PHYS_SCALE
    }));
    this.energy = this._computeEnergy();
  }

  // ── Public step (called each animation frame) ─────────────────────────────────
  step () {
    if (!this.running) return;
    const t0  = performance.now();
    const eff = this.dt * this.speedMult * (this.reversed ? -1 : 1);

    this._rk4(eff);
    this.time += eff;
    this.totalCoulombCalls += this.coulombCallsPerStep;

    // Trail
    this.trail.push({x0:this.x[0],y0:this.y[0],x1:this.x[1],y1:this.y[1],x2:this.x[2],y2:this.y[2]});
    if (this.trail.length > this.MAX_TRAIL) this.trail.shift();

    // Energy + full state log (for CSV export)
    this._cacheState();
    this.energyHistory.push({
      t:    this.time,
      KE:   this.energy.KE, PE: this.energy.PE, E: this.energy.E,
      // positions
      x0: this.x[0], y0: this.y[0],
      x1: this.x[1], y1: this.y[1],
      x2: this.x[2], y2: this.y[2],
      // force magnitudes & components
      f0: this.forces[0].mag, f0x: this.forces[0].fx, f0y: this.forces[0].fy,
      f1: this.forces[1].mag, f1x: this.forces[1].fx, f1y: this.forces[1].fy,
      f2: this.forces[2].mag, f2x: this.forces[2].fx, f2y: this.forces[2].fy,
      coulombCallsCumulative: this.totalCoulombCalls,
    });
    if (this.energyHistory.length > this.MAX_ENERGY) this.energyHistory.shift();

    this.lastComputeMs = performance.now() - t0;
  }

  // Single step regardless of running state (for frame-by-frame)
  stepOnce () {
    const wasRunning = this.running;
    this.running = true;
    this.step();
    this.running = wasRunning;
  }

  // ── Potential / field helpers (used by renderer) ──────────────────────────────
  potentialAt (wx, wy) {
    let V = 0;
    for (let i = 0; i < 3; i++) {
      const dx = wx - this.x[i], dy = wy - this.y[i];
      const r  = Math.sqrt(dx*dx + dy*dy + SOFTsq);
      V += K_SIM * this.q[i] / r;
    }
    return V * PHYS_SCALE; // Joules/Coulomb = Volts (scaled)
  }

  fieldAt (wx, wy) {
    let Ex = 0, Ey = 0;
    for (let i = 0; i < 3; i++) {
      const dx = wx - this.x[i], dy = wy - this.y[i];
      const r2 = dx*dx + dy*dy + SOFTsq;
      const r  = Math.sqrt(r2);
      const E  = K_SIM * this.q[i] / r2;
      Ex += E * dx / r;
      Ey += E * dy / r;
    }
    return { Ex: Ex * PHYS_SCALE, Ey: Ey * PHYS_SCALE };
  }
}
