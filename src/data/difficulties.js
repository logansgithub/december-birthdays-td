// Four selectable difficulty tiers. "medium" matches the exact baseline 1.0x balance.
// "impoppable" demands near-perfect placement, budgeting, Jana farming, and boss focus with 1 life.

export const DIFFICULTIES = [
  {
    id: 'easy',
    name: 'Easy',
    tag: 'Party Chill',
    icon: '🎈',
    color: '#22c55e',
    lives: 150,
    startingCash: 120,
    costMult: 0.85,
    speedMult: 0.90,
    hpMult: 0.85,
    countMult: 0.80,
    intervalMult: 1.15,
    cashMult: 1.20,
    bloomMult: 1.15,
    sellRate: 0.75,
    freeSellRate: 0.50,
    extraBossTier: 0,
    desc: '150 Lives • -15% tower costs • Slower, smaller waves & extra cash.'
  },
  {
    id: 'medium',
    name: 'Medium',
    tag: 'Classic Party',
    icon: '🎂',
    color: '#3b82f6',
    lives: 100,
    startingCash: 80,
    costMult: 1.0,
    speedMult: 1.0,
    hpMult: 1.0,
    countMult: 1.0,
    intervalMult: 1.0,
    cashMult: 1.0,
    bloomMult: 1.0,
    sellRate: 0.75,
    freeSellRate: 0.50,
    extraBossTier: 0,
    desc: '100 Lives • Standard costs & waves • Balanced birthday challenge.'
  },
  {
    id: 'hard',
    name: 'Hard',
    tag: 'Balloon Blitz',
    icon: '🔥',
    color: '#f97316',
    lives: 75,
    startingCash: 75,
    costMult: 1.08,
    speedMult: 1.04,
    hpMult: 1.06,
    countMult: 1.06,
    intervalMult: 0.94,
    cashMult: 0.98,
    bloomMult: 1.0,
    sellRate: 0.70,
    freeSellRate: 0.40,
    extraBossTier: 1,
    desc: '75 Lives • +8% costs • Faster, denser waves, extra bosses & tighter cash.'
  },
  {
    id: 'impoppable',
    name: 'Impoppable',
    tag: 'Cake Nightmare',
    icon: '💀',
    color: '#dc2626',
    lives: 1,
    startingCash: 100,
    costMult: 1.15,
    speedMult: 1.05,
    hpMult: 1.08,
    countMult: 1.06,
    intervalMult: 0.92,
    cashMult: 0.96,
    bloomMult: 1.0,
    sellRate: 0.65,
    freeSellRate: 0.0,
    extraBossTier: 2,
    desc: '1 Life (No Leaks!) • +15% costs • Extra bosses & strict budget. Near-perfect play required!'
  }
];

export const DIFFICULTIES_BY_ID = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d]));
export const DEFAULT_DIFFICULTY = 'medium';
