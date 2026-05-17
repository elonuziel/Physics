'use strict';
// ─── Presets ──────────────────────────────────────────────────────────────────
// Each preset is {label, configs:[{charge_uC, x, y}]}
const PRESETS = {
  equilateral: {
    label: 'Equilateral Repulsion',
    configs: [
      { charge_uC:  2.0, x:  0.00, y:  2.31 },
      { charge_uC:  2.0, x: -2.00, y: -1.15 },
      { charge_uC:  2.0, x:  2.00, y: -1.15 },
    ],
  },
  dipole: {
    label: 'Dipole + Test Charge',
    configs: [
      { charge_uC:  4.0, x: -2.5, y:  0.0 },
      { charge_uC: -4.0, x:  2.5, y:  0.0 },
      { charge_uC:  0.5, x:  0.0, y:  2.0 },
    ],
  },
  attraction: {
    label: 'Opposite Pair + Disruptor',
    configs: [
      { charge_uC:  3.0, x: -2.0, y:  0.0 },
      { charge_uC: -3.0, x:  2.0, y:  0.0 },
      { charge_uC:  1.5, x:  0.0, y:  3.0 },
    ],
  },
  chaotic: {
    label: 'Chaotic Scatter',
    configs: [
      { charge_uC:  5.0, x: -1.0, y:  1.5 },
      { charge_uC: -3.0, x:  2.0, y: -1.0 },
      { charge_uC:  2.0, x: -0.5, y: -2.5 },
    ],
  },
  symmetric: {
    label: 'Symmetric Balance',
    configs: [
      { charge_uC:  3.0, x:  0.0, y:  2.5 },
      { charge_uC:  3.0, x: -2.17, y: -1.25 },
      { charge_uC: -6.0, x:  2.17, y: -1.25 },
    ],
  },
};
