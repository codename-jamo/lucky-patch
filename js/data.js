// Shown on the title screen so testers can say which build they played.
// Bump this every time an update is published.
const GAME_VERSION = '0.2.1 · Dec 6';

// ============================================================
//  GAME DATA — all the tunable numbers live here.
//  Change values in this file to rebalance the game.
// ============================================================

const MEADOWS = [
  {
    id: 'backyard', name: 'Backyard', cost: 0, mult: 1, rarity: 1,
    w: 2400, h: 1600, spacing: 21, lucky: 4, decoy: 0, sway: 0.05, seed: 101,
    leaves: [[118, 52, 38], [112, 48, 34], [124, 46, 42], [105, 50, 36], [130, 40, 33], [115, 55, 45]],
    ground: ['#3d6b2a', '#4a7a30', '#2f5a22'], flowers: ['#ffffff', '#fff6c8'], flowerRate: 0.004,
    night: false, desc: 'A bright little lawn. Every hunter starts here.',
  },
  {
    id: 'meadow', name: 'Wildflower Meadow', cost: 2500, mult: 5, rarity: 1.2,
    w: 3600, h: 2400, spacing: 20, lucky: 5, decoy: 0.012, sway: 0.07, seed: 202,
    leaves: [[110, 50, 36], [120, 44, 40], [100, 46, 35], [128, 42, 37], [114, 54, 43], [96, 44, 39]],
    ground: ['#3f6626', '#4d7a2c', '#33561f'], flowers: ['#ff5d5d', '#ffd84d', '#c9a2ff', '#ffffff'], flowerRate: 0.012,
    night: false, desc: 'Poppies, butterflies, and the first sneaky decoys.',
  },
  {
    id: 'hillside', name: 'Windy Hillside', cost: 60000, mult: 30, rarity: 1.5,
    w: 4400, h: 3000, spacing: 19, lucky: 5, decoy: 0.022, sway: 0.13, seed: 303,
    leaves: [[88, 46, 38], [96, 42, 42], [82, 40, 36], [100, 48, 34], [92, 52, 44], [78, 38, 40]],
    ground: ['#5a6a2a', '#6b7a33', '#4b5a22'], flowers: ['#ffe066', '#ffffff'], flowerRate: 0.006,
    night: false, desc: 'Golden-green grass and gusts that never stop.',
  },
  {
    id: 'moonlit', name: 'Moonlit Field', cost: 1.5e6, mult: 200, rarity: 2,
    w: 5000, h: 3400, spacing: 19, lucky: 6, decoy: 0.026, sway: 0.06, seed: 404,
    leaves: [[150, 30, 30], [160, 28, 26], [140, 32, 33], [170, 26, 28], [155, 34, 35], [145, 24, 24]],
    ground: ['#1d3a32', '#234438', '#162e28'], flowers: ['#cfe7ff', '#ffffff'], flowerRate: 0.005,
    night: true, desc: 'Fireflies drift over silver clovers. Lucky ones catch the moonlight.',
  },
  {
    id: 'fairy', name: 'Fairy Ring', cost: 4e7, mult: 1500, rarity: 3,
    w: 6000, h: 4000, spacing: 18, lucky: 6, decoy: 0.036, sway: 0.08, seed: 505,
    leaves: [[165, 40, 34], [175, 38, 30], [155, 44, 36], [185, 34, 33], [170, 46, 40], [160, 36, 28]],
    ground: ['#22403f', '#2a4b48', '#1a3534'], flowers: ['#ff9ee8', '#b9a2ff', '#9ef0ff'], flowerRate: 0.01,
    night: false, magic: true, desc: 'Mushroom rings and impossible clovers. Something legendary grows here.',
  },
];

// Leaf-count tiers for lucky clovers.
const VARIANTS = {
  4: { value: 1, chance: 1 },       // "the rest"
  5: { value: 8, chance: 0.06 },
  6: { value: 50, chance: 0.008 },
  7: { value: 300, chance: 0.001 },
};

const MODIFIERS = {
  normal: { name: '', mult: 1, chance: 1 },
  shiny: { name: 'Shiny', mult: 3, chance: 0.04 },
  golden: { name: 'Golden', mult: 20, chance: 0.005 },
};

// ---------- Upgrades ----------
// cost(level) = base * growth^level
const UPGRADES = [
  { id: 'value', name: 'Clover Appraisal', icon: '💰', base: 12, growth: 1.42, max: 200,
    desc: l => `+25% Luck per clover. (now ×${(1 + 0.25 * l).toFixed(2)})` },
  { id: 'lens', name: 'Magnifier', icon: '🔍', base: 25, growth: 2.1, max: 8,
    desc: l => {
      const how = IS_TOUCH ? 'Press and hold the field for a lens' : 'A lens follows your cursor';
      return l ? `${how}. Radius ${lensRadius(l)}px → ${lensRadius(l + 1)}px` : `${how} that enlarges clovers.${IS_TOUCH ? '' : ' (Toggle: M)'}`;
    } },
  { id: 'soil', name: 'Rich Soil', icon: '🌱', base: 35, growth: 1.6, max: 20,
    desc: l => `+1 lucky clover growing in the field. (now +${l})` },
  { id: 'sense', name: 'Clover Sense', icon: '✨', base: 60, growth: 1.75, max: 10,
    desc: l => l ? `Ping reveals a lucky clover. Cooldown ${senseCooldown(l)}s → ${senseCooldown(l + 1)}s` : `Unlocks a ping (${IS_TOUCH ? 'the ✨ button' : 'Space'}) that reveals one lucky clover.` },
  { id: 'eyes', name: 'Keen Eyes', icon: '👁️', base: 80, growth: 1.9, max: 8,
    desc: l => `Lucky clovers glow ever so slightly. (level ${l}/8)` },
  { id: 'reach', name: 'Long Reach', icon: '🤚', base: 150, growth: 2.2, max: 6,
    desc: l => `Clicks pick lucky clovers within +${(l + 1) * 4}px. (now +${l * 4}px)` },
  { id: 'thumb', name: 'Green Thumb', icon: '🍀', base: 250, growth: 1.85, max: 15,
    desc: l => `+15% chance for 5, 6 and 7-leaf clovers. (now ×${(1 + 0.15 * l).toFixed(2)})` },
  { id: 'streak', name: 'Lucky Streak', icon: '🔥', base: 300, growth: 2.4, max: 5,
    desc: l => `Streak window ${streakWindow(l)}s → ${streakWindow(l + 1)}s, max bonus +${streakCap(l) * 100}% → +${streakCap(l + 1) * 100}%` },
  { id: 'intuition', name: 'Intuition', icon: '🔮', base: 2000, growth: 3, max: 1, req: 'sense',
    desc: () => 'Clover Sense pings by itself whenever it is ready.' },
  { id: 'crSpeed', name: 'Critter Treats', icon: '🥕', base: 500, growth: 1.9, max: 15,
    desc: l => `Critters move 15% faster. (now ×${(1 + 0.15 * l).toFixed(2)})` },
  { id: 'crSense', name: 'Keen Noses', icon: '👃', base: 700, growth: 1.95, max: 15,
    desc: l => `Critters sense clovers 15% farther. (now ×${(1 + 0.15 * l).toFixed(2)})` },
  { id: 'offline', name: 'Garden Diary', icon: '📔', base: 1500, growth: 2.5, max: 6,
    desc: l => `Offline: up to ${offlineCapH(l + 1)}h at ${offlineEff(l + 1) * 100 | 0}% (now ${offlineCapH(l)}h at ${offlineEff(l) * 100 | 0}%)` },
];

const lensRadius = l => 60 + l * 18;
const senseCooldown = l => Math.max(4, 32 - l * 3);
const streakWindow = l => 10 + l * 2;
const streakCap = l => 1 + l * 0.5;
const offlineCapH = l => 4 + l * 2;
const offlineEff = l => 0.5 + l * 0.05;

// ---------- Critters ----------
const CRITTERS = [
  { id: 'ladybug', name: 'Ladybug', icon: '🐞', base: 50, growth: 1.25, speed: 22, sense: 55, pause: 1.2,
    desc: 'Slow and small, but cheap. They add up.' },
  { id: 'bunny', name: 'Bunny', icon: '🐰', base: 450, growth: 1.3, speed: 60, sense: 100, pause: 0.8, hop: true,
    desc: 'Hops around in bursts and nibbles lucky clovers out of the ground.' },
  { id: 'bee', name: 'Bee', icon: '🐝', base: 3500, growth: 1.35, speed: 130, sense: 70, pause: 0.5, fly: true,
    desc: 'Zips over the field in loops. Very fast.' },
];

// ---------- Clover Book ----------
const BOOK_LEAVES = [4, 5, 6, 7];
const BOOK_MODS = ['normal', 'shiny', 'golden'];
const BOOK_MILESTONES = [1, 10, 50, 250];
const BOOK_BONUS = 0.03; // per milestone reached

// ---------- Achievements ----------
// check(s) gets the save state; each achievement gives +1% Luck.
const ACHIEVEMENTS = [
  { id: 'first', name: 'Beginner\'s Luck', desc: 'Find your first lucky clover.', check: s => s.stats.found >= 1 },
  { id: 'f100', name: 'Clover Picker', desc: 'Find 100 lucky clovers.', check: s => s.stats.found >= 100 },
  { id: 'f1000', name: 'Clover Connoisseur', desc: 'Find 1,000 lucky clovers.', check: s => s.stats.found >= 1000 },
  { id: 'f10000', name: 'Walking Horseshoe', desc: 'Find 10,000 lucky clovers.', check: s => s.stats.found >= 10000 },
  { id: 'five', name: 'High Five', desc: 'Find a 5-leaf clover.', check: s => bookTotal(s, 5) > 0 },
  { id: 'six', name: 'Six Sense', desc: 'Find a 6-leaf clover.', check: s => bookTotal(s, 6) > 0 },
  { id: 'seven', name: 'Lucky Number Seven', desc: 'Find a 7-leaf clover.', check: s => bookTotal(s, 7) > 0 },
  { id: 'shiny', name: 'Something Sparkly', desc: 'Find a shiny clover.', check: s => bookMod(s, 'shiny') > 0 },
  { id: 'golden', name: 'Midas Touch', desc: 'Find a golden clover.', check: s => bookMod(s, 'golden') > 0 },
  { id: 'streak10', name: 'On a Roll', desc: 'Reach a 10 streak.', check: s => s.stats.bestStreak >= 10 },
  { id: 'streak25', name: 'Unstoppable', desc: 'Reach a 25 streak.', check: s => s.stats.bestStreak >= 25 },
  { id: 'critter1', name: 'Little Helper', desc: 'Hire your first critter.', check: s => totalCritters(s) >= 1 },
  { id: 'critter25', name: 'Menagerie', desc: 'Have 25 critters at once.', check: s => totalCritters(s) >= 25 },
  { id: 'meadow2', name: 'Into the Wildflowers', desc: 'Unlock the Wildflower Meadow.', check: s => s.unlocked.meadow },
  { id: 'meadow3', name: 'Hold Onto Your Hat', desc: 'Unlock the Windy Hillside.', check: s => s.unlocked.hillside },
  { id: 'meadow4', name: 'Night Shift', desc: 'Unlock the Moonlit Field.', check: s => s.unlocked.moonlit },
  { id: 'meadow5', name: 'Off the Map', desc: 'Unlock the Fairy Ring.', check: s => s.unlocked.fairy },
  { id: 'luck1k', name: 'Pocket Change', desc: 'Earn 1,000 Luck in total.', check: s => s.stats.lifetimeLuck >= 1e3 },
  { id: 'luck1m', name: 'Fortune Favours', desc: 'Earn 1,000,000 Luck in total.', check: s => s.stats.lifetimeLuck >= 1e6 },
  { id: 'replant', name: 'Fresh Start', desc: 'Replant your garden.', check: s => s.prestiges >= 1 },
  { id: 'book', name: 'Field Guide', desc: 'Discover every page of the Clover Book.', check: s => BOOK_LEAVES.every(l => BOOK_MODS.every(m => (s.book[l + '_' + m] || 0) > 0)) },
];

function bookTotal(s, leaves) { return BOOK_MODS.reduce((a, m) => a + (s.book[leaves + '_' + m] || 0), 0); }
function bookMod(s, mod) { return BOOK_LEAVES.reduce((a, l) => a + (s.book[l + '_' + mod] || 0), 0); }
function totalCritters(s) { return Object.values(s.critters).reduce((a, b) => a + b, 0); }

// ---------- Prestige ----------
const REPLANT_MIN = 1e6;
const seedsFor = runLuck => Math.floor(Math.sqrt(runLuck / 1e5));
