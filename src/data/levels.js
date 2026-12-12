// 6 Unlock Levels + Level 7: The Huge Birthday Rush!
// Start with Mary, Joey & Tim, then unlock 2 new friends at the start of Levels 2-6.
// Cash-per-pop scales down each level (BTD6-style) while waves grow denser and tougher
// so free towers alone cannot win and active tower purchases are essential.

export const LEVELS = [
  {
    level: 1,
    name: 'Level 1: Birthday Warm-Up',
    subtitle: 'Mary, Joey & Tim kick off the party — fast Yellow & Pink rushes test your starter trio!',
    clearBonus: 25,
    cashScale: 0.72,
    unlocksAtStart: [],
    waves: [
      {
        waveNumber: 1,
        label: 'Wave 1A • Party Arrivals',
        unlocks: [],
        bonus: 25,
        groups: [
          { type: 'red', count: 28, interval: 0.42, delay: 0.3 },
          { type: 'blue', count: 22, interval: 0.42, delay: 4.5 },
          { type: 'green', count: 14, interval: 0.46, delay: 9.8 },
          { type: 'yellow', count: 8, interval: 0.48, delay: 14.5 }
        ]
      },
      {
        waveNumber: 2,
        label: 'Wave 1B • Speeding Streamers',
        unlocks: [],
        bonus: 30,
        groups: [
          { type: 'blue', count: 24, interval: 0.32, delay: 0.4 },
          { type: 'green', count: 22, interval: 0.34, delay: 4.5 },
          { type: 'yellow', count: 16, interval: 0.36, delay: 9.6 },
          { type: 'pink', count: 10, interval: 0.38, delay: 14.2 }
        ]
      }
    ]
  },
  {
    level: 2,
    name: 'Level 2: Gavels & Rockets',
    subtitle: 'Danny & Josh join! Crack armored Foil packs & stop early Rainbows!',
    clearBonus: 30,
    cashScale: 0.50,
    unlocksAtStart: ['danny', 'josh'],
    waves: [
      {
        waveNumber: 1,
        label: 'Wave 2A • Yellow & Foil Push',
        unlocks: [],
        bonus: 25,
        groups: [
          { type: 'green', count: 36, interval: 0.22, delay: 0.4 },
          { type: 'yellow', count: 32, interval: 0.22, delay: 3.8 },
          { type: 'foil', count: 16, interval: 0.46, delay: 7.8 },
          { type: 'pink', count: 26, interval: 0.22, delay: 12.2 }
        ]
      },
      {
        waveNumber: 2,
        label: 'Wave 2B • Foil & Rainbow Blitz',
        unlocks: [],
        bonus: 30,
        groups: [
          { type: 'yellow', count: 34, interval: 0.18, delay: 0.4 },
          { type: 'pink', count: 34, interval: 0.18, delay: 4.0 },
          { type: 'foil', count: 22, interval: 0.32, delay: 8.2 },
          { type: 'rainbow', count: 14, interval: 0.42, delay: 12.6 },
          { type: 'pink', count: 28, interval: 0.14, delay: 16.2 }
        ]
      }
    ]
  },
  {
    level: 3,
    name: 'Level 3: Brass & Volleyball',
    subtitle: 'Logan & Jake join! Sweep Rainbow crowds & crack the first Piñatas!',
    clearBonus: 30,
    cashScale: 0.30,
    unlocksAtStart: ['logan', 'jake'],
    waves: [
      {
        waveNumber: 1,
        label: 'Wave 3A • Crowd Crush',
        unlocks: [],
        bonus: 25,
        groups: [
          { type: 'yellow', count: 36, interval: 0.16, delay: 0.4 },
          { type: 'pink', count: 38, interval: 0.16, delay: 3.6 },
          { type: 'foil', count: 24, interval: 0.3, delay: 7.4 },
          { type: 'rainbow', count: 22, interval: 0.34, delay: 11.4 },
          { type: 'pinata', count: 4, interval: 1.1, delay: 15.6 }
        ]
      },
      {
        waveNumber: 2,
        label: 'Wave 3B • Rainbow & Piñata Push',
        unlocks: [],
        bonus: 35,
        groups: [
          { type: 'foil', count: 26, interval: 0.25, delay: 0.4 },
          { type: 'rainbow', count: 32, interval: 0.26, delay: 3.8 },
          { type: 'pink', count: 46, interval: 0.12, delay: 8.4 },
          { type: 'pinata', count: 8, interval: 0.8, delay: 12.2 },
          { type: 'rainbow', count: 24, interval: 0.22, delay: 16.5 }
        ]
      }
    ]
  },
  {
    level: 4,
    name: 'Level 4: Island Harvest',
    subtitle: 'Chloe & Jana join! Farm garden blooms & survive the first Birthday Blimp!',
    clearBonus: 35,
    cashScale: 0.22,
    unlocksAtStart: ['chloe', 'jana'],
    waves: [
      {
        waveNumber: 1,
        label: 'Wave 4A • Metallic Piñata Storm',
        unlocks: [],
        bonus: 30,
        groups: [
          { type: 'pink', count: 48, interval: 0.12, delay: 0.4 },
          { type: 'foil', count: 30, interval: 0.22, delay: 3.6 },
          { type: 'rainbow', count: 34, interval: 0.22, delay: 7.8 },
          { type: 'pinata', count: 14, interval: 0.56, delay: 12.2 }
        ]
      },
      {
        waveNumber: 2,
        label: 'Wave 4B • First Birthday Blimp!',
        unlocks: [],
        bonus: 35,
        groups: [
          { type: 'rainbow', count: 38, interval: 0.18, delay: 0.4 },
          { type: 'pinata', count: 16, interval: 0.48, delay: 4.4 },
          { type: 'moab', count: 1, interval: 1.0, delay: 9.0 },
          { type: 'foil', count: 28, interval: 0.2, delay: 11.4 },
          { type: 'pink', count: 52, interval: 0.1, delay: 15.2 }
        ]
      }
    ]
  },
  {
    level: 5,
    name: 'Level 5: Roadblocks & Glitter',
    subtitle: 'Noble & Skylar join! Armored Gold Super Piñatas & 3 Birthday Blimps inbound!',
    clearBonus: 40,
    cashScale: 0.16,
    unlocksAtStart: ['noble', 'skylar'],
    waves: [
      {
        waveNumber: 1,
        label: 'Wave 5A • Gold Super Piñatas',
        unlocks: [],
        bonus: 35,
        groups: [
          { type: 'rainbow', count: 40, interval: 0.18, delay: 0.4 },
          { type: 'pinata', count: 18, interval: 0.46, delay: 4.0 },
          { type: 'super_pinata', count: 8, interval: 0.9, delay: 8.6 },
          { type: 'moab', count: 1, interval: 1.0, delay: 12.8 },
          { type: 'foil', count: 30, interval: 0.18, delay: 15.4 }
        ]
      },
      {
        waveNumber: 2,
        label: 'Wave 5B • Twin Blimp Siege',
        unlocks: [],
        bonus: 40,
        groups: [
          { type: 'moab', count: 2, interval: 4.0, delay: 0.4 },
          { type: 'super_pinata', count: 12, interval: 0.65, delay: 4.2 },
          { type: 'rainbow', count: 44, interval: 0.16, delay: 9.2 },
          { type: 'pinata', count: 20, interval: 0.38, delay: 13.8 },
          { type: 'pink', count: 60, interval: 0.09, delay: 18.0 }
        ]
      }
    ]
  },
  {
    level: 6,
    name: 'Level 6: Boba & Atom Bombs',
    subtitle: 'Kiana & Drew complete the 13-friend squad! Brace for 5 Blimps & the Red MEGA Zeppelin!',
    clearBonus: 45,
    cashScale: 0.12,
    unlocksAtStart: ['kiana', 'drew'],
    waves: [
      {
        waveNumber: 1,
        label: 'Wave 6A • Blimp Squadron',
        unlocks: [],
        bonus: 40,
        groups: [
          { type: 'super_pinata', count: 16, interval: 0.52, delay: 0.4 },
          { type: 'moab', count: 3, interval: 3.4, delay: 3.2 },
          { type: 'rainbow', count: 48, interval: 0.14, delay: 8.5 },
          { type: 'pinata', count: 24, interval: 0.35, delay: 13.5 },
          { type: 'foil', count: 34, interval: 0.16, delay: 18.0 }
        ]
      },
      {
        waveNumber: 2,
        label: 'Wave 6B • Red MEGA Zeppelin!',
        unlocks: [],
        bonus: 45,
        groups: [
          { type: 'bfb', count: 1, interval: 1.0, delay: 0.5 },
          { type: 'super_pinata', count: 18, interval: 0.46, delay: 4.2 },
          { type: 'moab', count: 2, interval: 3.5, delay: 9.0 },
          { type: 'pink', count: 65, interval: 0.08, delay: 14.0 },
          { type: 'pinata', count: 24, interval: 0.34, delay: 18.5 }
        ]
      }
    ]
  },
  {
    level: 7,
    name: 'FINAL LEVEL: The Huge Birthday Rush!',
    subtitle: 'All 13 friends vs. Super Piñatas, 6 Birthday Blimps & 2 Red MEGA Zeppelins!',
    clearBonus: 0,
    cashScale: 0.09,
    isFinalLevel: true,
    unlocksAtStart: [],
    waves: [
      {
        waveNumber: 1,
        label: 'FINALE • Stage 1: Zeppelin Vanguard',
        unlocks: [],
        bonus: 45,
        groups: [
          { type: 'pink', count: 60, interval: 0.1, delay: 0.4 },
          { type: 'super_pinata', count: 16, interval: 0.5, delay: 3.8 },
          { type: 'moab', count: 2, interval: 3.6, delay: 7.5 },
          { type: 'bfb', count: 1, interval: 1.0, delay: 12.6 },
          { type: 'rainbow', count: 44, interval: 0.15, delay: 16.0 },
          { type: 'pinata', count: 22, interval: 0.36, delay: 20.0 }
        ]
      },
      {
        waveNumber: 2,
        label: 'FINALE • Stage 2: MEGA BIRTHDAY APOCALYPSE!',
        unlocks: [],
        bonus: 0,
        groups: [
          { type: 'bfb', count: 1, interval: 1.0, delay: 0.5 },
          { type: 'moab', count: 2, interval: 3.4, delay: 4.0 },
          { type: 'super_pinata', count: 20, interval: 0.42, delay: 8.2 },
          { type: 'pinata', count: 24, interval: 0.34, delay: 13.0 },
          { type: 'moab', count: 2, interval: 3.6, delay: 17.5 },
          { type: 'pink', count: 70, interval: 0.08, delay: 22.0 },
          { type: 'super_pinata', count: 16, interval: 0.4, delay: 26.0 }
        ]
      }
    ]
  }
];

export const STARTING_LIVES = 100;
export const STARTING_CASH = 80;
export const STARTING_FRIENDS = ['mary', 'joey', 'tim'];
