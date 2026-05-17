# Physics of the Coulomb 3-Body Simulator

A detailed explanation of every physical concept, mathematical formula, and numerical method used in this simulation.

---

## Table of Contents

1. [Coulomb's Law](#1-coulombs-law)
2. [The Three-Body Problem](#2-the-three-body-problem)
3. [Equations of Motion](#3-equations-of-motion)
4. [The Runge-Kutta 4 Integrator](#4-the-runge-kutta-4-integrator)
5. [Energy of the System](#5-energy-of-the-system)
6. [Electric Potential](#6-electric-potential)
7. [Electric Field](#7-electric-field)
8. [Equipotential Surfaces](#8-equipotential-surfaces)
9. [Numerical Softening](#9-numerical-softening)
10. [Time Reversal](#10-time-reversal)
11. [Unit Conventions & Scaling](#11-unit-conventions--scaling)
12. [Computational Complexity](#12-computational-complexity)
13. [Known Limitations](#13-known-limitations)

---

## 1. Coulomb's Law

Coulomb's law describes the electrostatic force between two point charges. It is one of the fundamental laws of electromagnetism, analogous in form to Newton's law of gravitation.

### The Scalar Form

The **magnitude** of the force between charges $q_i$ and $q_j$ separated by distance $r$ is:

$$F = k \frac{|q_i| \, |q_j|}{r^2}$$

where the **Coulomb constant** is:

$$k = \frac{1}{4\pi\varepsilon_0} = 8.9875 \times 10^9 \ \text{N·m}^2\text{C}^{-2}$$

and $\varepsilon_0 = 8.854 \times 10^{-12}\ \text{F/m}$ is the permittivity of free space.

### The Vector Form

Let $\vec{r}_{ij} = \vec{r}_j - \vec{r}_i$ be the displacement vector **from** particle $i$ **to** particle $j$, with $r_{ij} = |\vec{r}_{ij}|$.

The force **on particle** $i$ **due to particle** $j$ is:

$$\vec{F}_{i \leftarrow j} = k \frac{q_i \, q_j}{r_{ij}^2} \cdot \left( -\hat{r}_{ij} \right) = -k \frac{q_i \, q_j}{r_{ij}^3} \vec{r}_{ij}$$

**Sign convention:**
- If $q_i q_j > 0$ (same sign): $F_{i \leftarrow j}$ points **away** from $j$ → **repulsion** ✓
- If $q_i q_j < 0$ (opposite signs): $F_{i \leftarrow j}$ points **toward** $j$ → **attraction** ✓

By Newton's third law: $\vec{F}_{j \leftarrow i} = -\vec{F}_{i \leftarrow j}$.

### Key Differences from Gravity

| Property | Gravity | Coulomb |
|----------|---------|---------|
| Always attractive? | Yes | No — can repel |
| Depends on sign? | No (mass > 0) | Yes (charge ±) |
| Constant | $G = 6.674 \times 10^{-11}$ | $k = 8.988 \times 10^9$ |
| Relative strength (e⁻/p⁺) | 1 (reference) | $\approx 10^{36}$ times stronger |

---

## 2. The Three-Body Problem

### What Makes It Hard

For **two** bodies interacting via any inverse-square law, an exact closed-form solution exists (Kepler's ellipses for gravity, conic sections in general). For **three or more** bodies, no general closed-form solution exists — this has been proven rigorously.

The three-body problem is:
- **Non-integrable** in general: there are not enough conserved quantities to reduce the system to independent equations
- **Sensitive to initial conditions**: two nearly identical starting states diverge exponentially (Lyapunov instability / chaos)
- **Richly varied**: depending on charges and starting positions, the system can exhibit periodic orbits, quasi-periodic motion, or unbounded scatter

### Why Electric Charges Are Different from Gravity

In gravitational 3-body problems, all forces are attractive, which tends to produce bounded orbits. In the electric case:
- Repulsive pairs can fling particles to infinity
- Mixed systems (+ and − charges) can produce short-range attraction combined with long-range repulsion
- The system can reach a **local potential energy minimum** (equilibrium), which gravity alone cannot do (no repulsion)

### Conservation Laws

Despite the complexity, three quantities are conserved exactly in the continuous (analytical) system:
1. **Total energy** $E = KE + PE = \text{const}$ (assuming no radiation)
2. **Linear momentum** $\vec{p} = \sum m_i \vec{v}_i = \text{const}$
3. **Angular momentum** $L = \sum m_i (\vec{r}_i \times \vec{v}_i) = \text{const}$

The simulator tracks total energy; any drift in $E$ over time is a measure of integration error.

> **Note on radiation:** Real accelerating charges emit electromagnetic radiation (Larmor radiation), which would drain the system's energy. This simulator is a purely electrostatic (non-radiating) model.

---

## 3. Equations of Motion

With 3 particles, the net force on particle $i$ is the sum of Coulomb forces from the other two:

$$\vec{F}_i = \sum_{j \neq i} \vec{F}_{i \leftarrow j} = \sum_{j \neq i} \left( -k \frac{q_i q_j}{r_{ij}^3} \vec{r}_{ij} \right)$$

Newton's second law gives the **acceleration**:

$$\vec{a}_i = \frac{\vec{F}_i}{m_i}$$

This yields a system of **12 coupled first-order ODEs** (2D: x and y for each of 3 particles, position and velocity):

$$\dot{x}_i = v_{x,i}, \quad \dot{v}_{x,i} = \frac{F_{x,i}}{m_i}$$
$$\dot{y}_i = v_{y,i}, \quad \dot{v}_{y,i} = \frac{F_{y,i}}{m_i}$$

for $i = 1, 2, 3$.

### Unique Pairs

With 3 particles, there are $\binom{3}{2} = 3$ unique interacting pairs:
- Pair (1, 2)
- Pair (1, 3)
- Pair (2, 3)

Each pair contributes forces to both particles via Newton's third law, so computing one pair's interaction updates four force components.

---

## 4. The Runge-Kutta 4 Integrator

### Why Not Euler?

The simplest integrator (Euler) updates positions and velocities as:

$$\vec{r}(t + \Delta t) \approx \vec{r}(t) + \vec{v}(t)\,\Delta t$$
$$\vec{v}(t + \Delta t) \approx \vec{v}(t) + \vec{a}(t)\,\Delta t$$

This has **first-order accuracy** — errors scale as $O(\Delta t^2)$ per step, $O(\Delta t)$ globally. For orbital-type motion it is notoriously unstable: even a stable circular orbit will slowly spiral outward.

### RK4 Algorithm

The 4th-order Runge-Kutta method evaluates the derivative at **four points** within each time step, giving **4th-order accuracy** ($O(\Delta t^5)$ per step, $O(\Delta t^4)$ globally).

For our state vector $\mathbf{S} = (\vec{r}_1, \vec{r}_2, \vec{r}_3, \vec{v}_1, \vec{v}_2, \vec{v}_3)$ and derivative $\dot{\mathbf{S}} = f(\mathbf{S})$:

**Stage 1** — derivative at the start:
$$\mathbf{k}_1 = f(\mathbf{S}_n)$$

**Stage 2** — derivative at the midpoint using $\mathbf{k}_1$:
$$\mathbf{k}_2 = f\!\left(\mathbf{S}_n + \tfrac{\Delta t}{2}\mathbf{k}_1\right)$$

**Stage 3** — derivative at the midpoint using $\mathbf{k}_2$:
$$\mathbf{k}_3 = f\!\left(\mathbf{S}_n + \tfrac{\Delta t}{2}\mathbf{k}_2\right)$$

**Stage 4** — derivative at the end using $\mathbf{k}_3$:
$$\mathbf{k}_4 = f\!\left(\mathbf{S}_n + \Delta t\,\mathbf{k}_3\right)$$

**Final update** (weighted average):
$$\mathbf{S}_{n+1} = \mathbf{S}_n + \frac{\Delta t}{6}\left(\mathbf{k}_1 + 2\mathbf{k}_2 + 2\mathbf{k}_3 + \mathbf{k}_4\right)$$

The weights $\tfrac{1}{6}(1, 2, 2, 1)$ come from Simpson's rule applied to the integral of $\dot{\mathbf{S}}$.

### Why Exactly 12 Coulomb Calls Per Step?

This surprises many people because there are only 3 bodies. The answer has two parts:

**Part 1 — Count *pairs*, not bodies.**

With 3 bodies, the number of unique interacting pairs is:

$$\binom{3}{2} = \frac{3!}{2!\,1!} = 3 \quad \text{pairs: } (1{-}2),\ (1{-}3),\ (2{-}3)$$

Each pair evaluation computes the force between two particles *and*, by Newton's third law, immediately gives the equal-and-opposite force on the other — so **3 Coulomb calls** describe all forces in the system at any snapshot in time.

**Part 2 — RK4 calls those forces 4 separate times.**

| RK4 Stage | When forces are evaluated | Purpose |
|-----------|--------------------------|---------|
| **k1** | At current position $\vec{r}(t)$ | Starting slope |
| **k2** | At $\vec{r}(t) + \tfrac{\Delta t}{2}\,\mathbf{k}_1$ | Mid-step correction 1 |
| **k3** | At $\vec{r}(t) + \tfrac{\Delta t}{2}\,\mathbf{k}_2$ | Mid-step correction 2 |
| **k4** | At $\vec{r}(t) + \Delta t\,\mathbf{k}_3$ | End-step correction |

Each stage needs a fresh force evaluation at new (predicted) positions, so:

$$\underbrace{3}_{\text{pairs}} \times \underbrace{4}_{\text{RK4 stages}} = \boxed{12} \text{ Coulomb evaluations per time step}$$

**Comparison with simpler integrators:**

| Integrator | Stages | Coulomb calls/step | Order of accuracy |
|------------|--------|--------------------|-------------------|
| Euler | 1 | **3** | 1st — poor |
| Midpoint (RK2) | 2 | **6** | 2nd — moderate |
| **RK4** | **4** | **12** | **4th — good** |
| RK8 | 13 | **39** | 8th — excellent |

RK4 is 4× more expensive than Euler per step, but allows time steps many times larger for the same trajectory accuracy — a significant net win.

### Why RK4 Enables Time Reversal

Because RK4 is a **time-symmetric** (symplectic-like) method and Coulomb's law is conservative, running the integrator with $\Delta t < 0$ (negative time step) is physically equivalent to reversing the velocity vectors and running forward. The simulator implements this by simply negating $\Delta t$ — no separate "rewind" buffer is needed.

---

## 5. Energy of the System

### Kinetic Energy

The total kinetic energy of all three particles:

$$KE = \sum_{i=1}^{3} \frac{1}{2} m_i v_i^2 = \frac{1}{2} m \sum_{i=1}^{3} (v_{x,i}^2 + v_{y,i}^2)$$

(All particles share the same hidden internal mass $m$ in this simulator.)

### Potential Energy

The electrostatic potential energy of a pair $(i, j)$:

$$PE_{ij} = k \frac{q_i q_j}{r_{ij}}$$

Note: $PE_{ij}$ is **positive** for same-sign charges (energy stored against repulsion) and **negative** for opposite-sign charges (energy released by attraction).

Total potential energy of the system (sum over all 3 pairs):

$$PE = \sum_{i < j} k \frac{q_i q_j}{r_{ij}} = PE_{12} + PE_{13} + PE_{23}$$

### Total Mechanical Energy

$$E = KE + PE = \text{constant}$$

This is a conserved quantity (first integral of motion) for a closed, non-radiating system. In the simulator, the **white line** on the energy graph should remain flat while the simulation runs. Any visible drift indicates numerical integration error — use a smaller time step or lower speed multiplier to reduce it.

### Energy Graph Interpretation

| Curve | Color | Meaning |
|-------|-------|---------|
| KE | 🟡 Amber | Particles are moving faster / slower |
| PE | 🔵 Cyan | Charges are closer / farther apart |
| E = KE + PE | ⬜ White | Should be constant — flat line = good accuracy |

When two like charges approach each other, PE rises and KE falls (conservation). When opposite charges accelerate toward each other, PE falls and KE rises.

---

## 6. Electric Potential

The **electric potential** $V$ at a point $\vec{r}$ in space is the work done per unit positive test charge to bring it from infinity to $\vec{r}$:

$$V(\vec{r}) = k \sum_{i=1}^{3} \frac{q_i}{|\vec{r} - \vec{r}_i|}$$

Units: **Volts** (V = J/C)

- $V > 0$ near positive charges (blue → white → red colormap: red = high positive V)
- $V < 0$ near negative charges
- $V = 0$ on the "zero equipotential" surface

The simulator computes $V$ on a 160 × 120 grid and renders it as a color heatmap on the background canvas. The grid is recomputed only when charges change position (not every animation frame) to preserve performance.

---

## 7. Electric Field

The **electric field** $\vec{E}$ at a point $\vec{r}$ is the force per unit positive test charge:

$$\vec{E}(\vec{r}) = -\nabla V = k \sum_{i=1}^{3} q_i \frac{\vec{r} - \vec{r}_i}{|\vec{r} - \vec{r}_i|^3}$$

Units: **N/C** (equivalently V/m)

### Field Lines

Electric field lines are curves that are everywhere tangent to $\vec{E}$. They:
- **Start** on positive charges, **end** on negative charges (or go to infinity)
- Never cross each other
- Are denser where the field is stronger

The simulator traces field lines by numerical integration: starting from 8 seed points arranged around each charge at a small radius, it steps along $\hat{E}$ (unit vector in field direction) at fixed arc length until the line exits the viewport or approaches another charge.

**Why use $\hat{E}$ instead of $\vec{E}$?** Field line density encodes field strength visually through line spacing — stepping by a fixed arc length keeps the lines visually uniform and avoids huge steps near strong-field regions.

---

## 8. Equipotential Surfaces

An **equipotential surface** (in 3D; equipotential **curve** in 2D) is a locus of points where $V = \text{const}$.

Key properties:
- The electric field $\vec{E}$ is **always perpendicular** to equipotential curves (since $\vec{E} = -\nabla V$, and $\nabla V$ is perpendicular to level sets of $V$)
- No work is done moving a charge along an equipotential
- Closer equipotentials = stronger field (same $\Delta V$ over shorter distance)

The simulator extracts equipotential curves using a **marching-squares** algorithm on the precomputed potential grid:
1. Divide the grid into cells
2. For each cell, determine which edges cross a target potential value $V_0$
3. Use linear interpolation to find the exact crossing points
4. Draw line segments connecting crossing points within each cell

About 10 iso-levels are drawn, evenly spaced between the minimum and maximum potential across the viewport.

---

## 9. Numerical Softening

A singularity occurs in Coulomb's law as $r \to 0$: the force diverges as $1/r^2$. In a discrete numerical integrator, two particles coming very close would produce enormous forces and completely destroy energy conservation.

The simulator adds a **softening length** $\varepsilon$ to the denominator:

$$F = k \frac{q_i q_j}{r^2 + \varepsilon^2}$$

With $\varepsilon = 0.05\ \text{m}$, the force is capped at a maximum of $F_{\max} = k q_i q_j / \varepsilon^2$ as $r \to 0$. This:
- Prevents numerical blow-up during close approaches
- Slightly smooths the potential energy near $r = 0$
- Introduces a small physical inaccuracy when $r \lesssim \varepsilon$ — visible as a slight energy drift during close passes

The same softening is applied in the potential energy calculation to maintain consistency:

$$PE_{ij} = k \frac{q_i q_j}{\sqrt{r^2 + \varepsilon^2}}$$

---

## 10. Time Reversal

In classical electrostatics, the equations of motion are **time-reversible**: if $(x(t), v(t))$ is a valid trajectory, so is $(x(-t), -v(-t))$.

The RK4 integrator preserves this: running with $\Delta t < 0$ is mathematically equivalent to:
1. Negating all velocities
2. Running forward in time
3. Negating all velocities again

In practice, the simulator simply sets $\Delta t \to -\Delta t$ when the ⏪ Reverse button is active. The particles retrace their paths backward — **provided** the integration error accumulated so far is small. Large integration errors (too-fast speed, close encounters) accumulate irreversibly and the reverse path will diverge from the forward path.

**Use time reversal to verify accuracy:** run forward for $N$ steps, reverse for $N$ steps, and check how close the particles return to their starting positions. Near-perfect return = small integration error.

---

## 11. Unit Conventions & Scaling

### SI Units Used

| Quantity | Unit | Symbol |
|---------|------|--------|
| Charge | microcoulomb | µC = $10^{-6}$ C |
| Position | metre | m |
| Velocity | metre per second | m/s |
| Force | Newton | N |
| Energy | Joule | J |
| Potential | Volt | V |
| Time | second | s |

### Why µC?

Real charge values in Coulombs span an enormous range. Everyday electrostatic phenomena involve charges in the **nano- to microcoulomb** range. Using 1 µC as the natural unit keeps input numbers human-readable (e.g., "2 µC" instead of "0.000002 C").

### Internal Simulation Scaling

The simulator uses a **normalized Coulomb constant**:

$$k_\text{sim} = k_\text{real} \times (10^{-6})^2 = 8.988 \times 10^9 \times 10^{-12} = 8.988 \times 10^{-3}$$

When charges are stored in µC and positions in metres, $k_\text{sim}$ produces force in simulation units. To convert to SI Newtons:

$$F_\text{SI} = F_\text{sim} \times k_\text{real} \times 10^{-12} = F_\text{sim} \times 8.988 \times 10^{-3} \ \text{N}$$

This factor (`PHYS_SCALE` in `simulation.js`) is applied to all displayed values of force and energy.

### Effective Particle Mass

The hidden internal mass (never shown to the user) is chosen so that **1 µC charges separated by 1 m produce an acceleration of 1 m/s²**:

$$m_\text{eff} = \frac{F}{a} = k_\text{real} \frac{(10^{-6})^2}{1^2} \cdot \frac{1}{1} = 8.988 \times 10^{-3} \ \text{kg} \approx 9 \ \text{g}$$

This is the "natural mass" for the chosen charge and length scales. It ensures that µC-range charges at metre-scale separation produce visually interesting motion without requiring extreme speed multipliers.

---

## 12. Computational Complexity

### Per Frame

| Operation | Cost |
|-----------|------|
| Coulomb force evaluation (3 pairs × 4 RK4 stages) | **12** multiplications, divisions, and square roots |
| Energy computation (3 pairs + 3 particles) | 6 additional evaluations |
| Potential map (160 × 120 grid, on demand) | 57,600 evaluations |
| Field line tracing (8 lines × 3 charges × 180 steps) | 4,320 field evaluations |
| Equipotential extraction (marching squares on 160×120) | ~76,000 cell checks |

### Total Coulomb Calls

The simulator displays a **running total** of Coulomb pair evaluations since the last reset. This number grows at:

$$\text{rate} = 12 \times \frac{\text{speed multiplier}}{\Delta t_\text{base}} \times \frac{1}{60} \ \text{calls/wall-second}$$

At default settings (speed = 1×, $\Delta t = 0.08\ \text{s}$), this is $12 \times 12.5 \approx 150$ calls per wall-second. At maximum speed, it reaches tens of thousands per second.

### Why RK4 Uses 4× More Computation Than Euler

Euler: 3 Coulomb calls per step (one force evaluation).  
RK4: 12 Coulomb calls per step (four force evaluations).  

The trade-off: RK4 is ~4× more expensive per step, but allows time steps ~$(\Delta t_\text{RK4}/\Delta t_\text{Euler})^{4/1} = $ many times larger for the same accuracy — a net win for smooth trajectories.

---

## 13. Known Limitations

| Limitation | Explanation |
|-----------|-------------|
| **No radiation** | Real accelerating charges emit Larmor radiation, losing energy. This simulator is purely electrostatic. |
| **Softening near r = 0** | Close encounters are physically inaccurate when $r \lesssim 0.05\ \text{m}$ (the softening radius). |
| **Fixed mass** | All particles have the same hidden effective mass. Charge-to-mass ratio cannot be varied. |
| **2D only** | Motion is restricted to a plane. Real 3D trajectories can differ qualitatively. |
| **Non-symplectic RK4** | Standard RK4 is not a symplectic integrator, meaning long-term energy conservation is not guaranteed. For very long simulations, energy will slowly drift. Symplectic integrators (Verlet, leapfrog) would be better for long-term accuracy. |
| **No quantum effects** | At subnanometre scales, quantum mechanics dominates. This is a purely classical model. |
| **History buffer limit** | The energy graph and CSV export store at most 600 frames. Older data is discarded as the simulation runs. |

---

## References

1. Griffiths, D. J. *Introduction to Electrodynamics*, 4th ed. Cambridge University Press, 2017.
2. Press, W. H. et al. *Numerical Recipes*, 3rd ed. Cambridge University Press, 2007. (Chapter 17: Integration of ODEs)
3. Valtonen, M. & Karttunen, H. *The Three-Body Problem*. Cambridge University Press, 2006.
4. Larmor, J. "On a dynamical theory of the electric and luminiferous medium." *Philosophical Transactions of the Royal Society*, 1897.
5. NIST CODATA: [Fundamental Physical Constants](https://physics.nist.gov/cuu/Constants/)
