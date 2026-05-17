# ⚡ Coulomb 3-Body Simulator

An interactive, browser-based 2D simulation of **three electrically charged particles** interacting purely via **Coulomb's law**. Built for education, exploration, and demonstration — no installation required.

> **Live demo:** deploy the `3body-sim/` folder to [GitHub Pages](https://pages.github.com/) and share the link.

---

## ✨ Features

| Category | Details |
|----------|---------|
| **Physics** | Pure Coulomb force only — no gravity, no drag |
| **Integrator** | 4th-order Runge-Kutta (RK4) for accurate, stable trajectories |
| **Time control** | Play · Pause · Frame-by-frame step · True time reversal |
| **Charges** | Configurable sign (+/−), magnitude (C / µC / nC), and position (x, y in metres) |
| **Visualizations** | Potential energy heatmap · Equipotential contours · Electric field lines · Force arrows · Particle trails |
| **Stats** | Coulomb calls/frame · Frame duration + FPS · Total computation calls · Physics step time · Sim elapsed time |
| **Energy graph** | Live KE / PE / Total E plot with hover tooltip |
| **Export** | One-click CSV download (opens in Excel) with full time-series data |
| **Camera** | Mouse-wheel zoom · Click-drag pan · Track-a-particle mode |
| **Themes** | Light mode (default) · Dark mode toggle |
| **Presets** | 5 curated scenarios to explore immediately |

---

## 🚀 Quick Start

### Open locally
Double-click **`Open 3-Body Simulator.url`** in this folder.  
*(Or open `3body-sim/index.html` directly in any modern browser.)*

### Deploy to GitHub Pages
See **[DEPLOY.md](DEPLOY.md)** for the full step-by-step guide. The short version:
1. Push this repository to GitHub.
2. Go to **Settings → Pages → Source** → select branch `main`, folder `/ (root)`.
3. Your simulator will be live at `https://<username>.github.io/<repo>/3body-sim/`.

> **Tip:** See [DEPLOY.md](DEPLOY.md) for troubleshooting, custom domain setup, and how to make the root URL redirect directly to the simulator.

---

## 🎮 Controls

| Action | Method |
|--------|--------|
| Play / Pause | `Space` or ▶ button |
| Step one frame | `→` arrow key or ⏭ button |
| Reset | `R` key or ↺ button |
| Reverse time | ⏪ button (true physics reversal) |
| Zoom | Mouse wheel or `+` / `−` buttons |
| Pan | Click-drag on canvas |
| Track particle | Click 🎯 next to a charge |
| Change theme | 🌙 / ☀️ button (top-right) |
| Export data | ⇓ Export to Excel / CSV button |

---

## 📁 Project Structure

```
Physics/                          ← GitHub repository root
├── Open 3-Body Simulator.url     ← Windows shortcut to open the app
├── README.md                     ← This file
├── LICENSE                       ← MIT licence
│
└── 3body-sim/                    ← Web application
    ├── index.html                ← Entry point (open this in a browser)
    ├── style.css                 ← Design system (dark + light themes)
    │
    ├── js/
    │   ├── simulation.js         ← Physics engine: Coulomb law + RK4 integrator
    │   ├── camera.js             ← Zoom · pan · track-particle · scale bar
    │   ├── renderer.js           ← Dual-canvas: heatmap, field lines, particles
    │   ├── graph.js              ← Live energy graph (KE / PE / Total)
    │   ├── presets.js            ← Named scenario configurations
    │   └── ui.js                 ← UI controller + animation loop + CSV export
    │
    └── PHYSICS.md                ← Detailed physics documentation
```

---

## 🔬 Physics Overview

Three point charges interact through **Coulomb's law**:

$$\vec{F}_{ij} = k \frac{q_i \, q_j}{r_{ij}^2} \hat{r}_{ij}$$

where $k = 8.988 \times 10^9\ \text{N·m}^2/\text{C}^2$.  
Like charges repel; opposite charges attract. The system is governed by three such pairwise interactions, making it a true three-body problem — generally **non-integrable and chaotic**.

See [`3body-sim/PHYSICS.md`](3body-sim/PHYSICS.md) for the complete derivation, integration scheme, energy analysis, and unit conventions.

---

## 🧮 Computational Details

Each animation frame the simulator:
1. Evaluates **3 Coulomb interactions** (unique pairs: 1–2, 1–3, 2–3)
2. Runs a full **RK4 step** — calling those 3 pairs **4 times** each → **12 Coulomb calls per step**
3. Recomputes kinetic energy, potential energy, and all force vectors
4. Updates the canvas, energy graph, and stats panel

The "Export to Excel / CSV" button dumps the full history buffer (~600 frames) with positions, velocities, forces, and energies in SI units.

---

## 📄 License

MIT — see [LICENSE](LICENSE). Free to use, modify, and share.
