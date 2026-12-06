# Lucky Patch — Game Design Document
*Working title. v0.1 — December 2026*

## 1. Pitch
A cozy incremental hunting game. You look over a huge, gently swaying field of clovers. Nearly all of them have three leaves, and a handful have four. Spot them, pick them and spend the Luck you earn on better eyes, better tools and a crew of garden critters who hunt for you. Unlock new meadows, fill your Clover Book, replant for permanent bonuses, and eventually find the legendary **Hundred-Leaf Clover**.

**Genre:** an incremental/idle game built around a hidden-object hunt.
**Target length:** about 10 hours to the ending, plus optional post-game completion.
**Platform:** Steam (Windows first, then macOS/Linux and Steam Deck).
**Price target:** $4.99–$7.99.

## 2. Design pillars
1. **The spot feels great.** Finding a 4-leaf in a sea of 3-leafs is the core thrill. Every upgrade should make that moment better or more frequent. None should remove it.
2. **Calm, not grindy.** Soft visuals, wind, ambient sound. No fail states, timers or punishments beyond a broken streak.
3. **Steady, visible growth.** There's always a next purchase within a few minutes. Numbers grow and the field fills with helpers.
4. **Active play is always rewarded.** Automation carries progress while you're away. A player who is actively hunting always earns noticeably more, through streaks, rare finds and the Clover Book.

## 3. Core loop
```
Look at the field → spot a lucky clover → click it → earn Luck (+ book progress)
        ↑                                                    ↓
   new tools/critters  ←  spend Luck in the shop  ←  more meadows unlock
```
**Meta loop:** about every 1.5–2 hours, **Replant** the garden. You reset Luck, upgrades and critters and earn **Seeds**, which give permanent bonuses and unlock new upgrade branches.

## 4. Controls
| Action | Mouse | Keyboard / pad |
|---|---|---|
| Pick a clover | Left-click | A on a pad (cursor moved with the stick) |
| Pan | Drag | WASD / arrow keys / left stick |
| Zoom | Mouse wheel | Q/E, +/- |
| Clover Sense ping | Button | Space |
| Toggle magnifier | Button | M |

Steam Deck: the trackpad acts as the cursor and the right trigger picks.

## 5. The field and spotting
- Each meadow is one large, persistent field (2,400×1,600 up to 6,000×4,000 world pixels) with 10k–60k clovers.
- Clovers vary in size, rotation, hue and leaf jitter, and they overlap their neighbors. Lucky clovers use **the same palette** as ordinary ones, so you find them by shape, not colour.
- **Wind:** a travelling gust wave sways every clover, and some meadows are windier than others. This adds life and makes spotting a little harder.
- **Decoys:** these appear from the second meadow onward.
  - *Split leaf*: a 3-leaf with one leaflet torn into two narrow halves, so it reads as four at a glance.
  - *Overlap*: a 3-leaf with a stray leaflet from a neighbor tucked into its gap.
  - *(Later)* wood sorrel lookalikes, 4-leaf **shadows** cast by clouds, and dew glare.
- When you pick a lucky clover, a new one grows somewhere else on the field, so the field never runs dry.
- **A misclick** on an ordinary clover gives a soft rustle and breaks your streak. Nothing else.

## 6. Clover variants and value
| Leaves | Base Luck | Base chance (per lucky spawn) |
|---|---|---|
| 4 | 1 | the rest |
| 5 | 8 | 6% |
| 6 | 50 | 0.8% |
| 7 | 300 | 0.1% |
| 8–12 *(Fairy Ring, post-Replant)* | 2k–100k | very rare |
| **100 (Hundred-Leaf)** | ending | one per playthrough, see §12 |

**Modifiers** stack on any leaf count:
- **Shiny**: about 4%. Sparkles faintly and is worth ×3.
- **Golden**: about 0.5%. Gold tint, worth ×20.
- *(Later)* **Moonlit**: Moonlit Field only, glows. **Dewy**: morning only, gives a combo bonus.

**Final value** = base × modifier × Appraisal upgrade × meadow multiplier × streak × Clover Book bonus × achievement bonus × Seed bonus.

## 7. Streak
Picking lucky clovers in quick succession builds a streak (the window starts at 10s and can be upgraded). Each streak step adds +10% value, up to a cap of +100% that can be raised. A misclick or letting the window run out resets it. This is the main reward for active play.

## 8. Meadows (areas)
| # | Meadow | Size | Lucky on field | Decoys | Luck × | Unlock cost | Feel |
|---|---|---|---|---|---|---|---|
| 1 | Backyard | 2.4k×1.6k | 4 | none | ×1 | — | Bright lawn, a few daisies |
| 2 | Wildflower Meadow | 3.6k×2.4k | 5 | light | ×5 | 2.5K | Poppies, butterflies |
| 3 | Windy Hillside | 4.4k×3k | 5 | medium | ×30 | 60K | Golden-green, strong gusts |
| 4 | Moonlit Field | 5k×3.4k | 6 | medium | ×200 | 1.5M | Night, fireflies, Moonlit variants |
| 5 | Fairy Ring | 6k×4k | 6 | heavy | ×1,500 | 40M | Teal/violet, mushrooms, 8+ leaf clovers |

Critters work in whichever meadow you're currently in. *(Planned: assign critters to meadows separately for true idle play.)*

## 9. Upgrades (Luck shop)
| Upgrade | Effect | Notes |
|---|---|---|
| Clover Appraisal | +25% Luck per level | The main way to scale value |
| Rich Soil | +1 lucky clover on the field per level | More finds per minute |
| Green Thumb | +15% rarity per level | More 5/6/7-leafs |
| Keen Eyes | Lucky clovers glow faintly, stronger each level | A spotting aid that stays subtle |
| Magnifier | A lens follows the cursor and enlarges clovers; higher levels widen it | A tactile tool everyone uses |
| Clover Sense | A ping that reveals one lucky clover; higher levels shorten the cooldown | An arrow points to it if it's off-screen |
| Intuition | Clover Sense fires on its own | Turns the active tool into an idle one |
| Long Reach | Clicks pick lucky clovers within a larger radius | Fewer frustrating near-misses |
| Lucky Streak | Longer window and higher cap | Rewards active play |
| Critter Treats / Keen Noses | Critter speed / critter sensing radius | Scales automation |
| Garden Diary | Longer offline cap and better offline efficiency | |

Costs grow geometrically, by ×1.45 to ×2.0 per level depending on the upgrade.

## 10. Critters (automation)
Critters wander the field, sense lucky clovers within a small radius, walk over and pick them. They're visible and charming: watching your bunnies hop to a find is part of the fun.
| Critter | Speed | Sense | Base cost | Personality |
|---|---|---|---|---|
| Ladybug | slow | small | 50 | Cheap, many |
| Bunny | medium | medium | 400 | Hops in bursts |
| Bee | fast | small | 3K | Flies in loops, ignores overlap |
| *(Later)* Fox | fast | large | Meadow 3 | Gets the rarest one in range first |
| *(Later)* Owl | — | whole screen | Moonlit Field | Swoops periodically |

**Offline progress:** the game measures critter income over the last ~2 minutes and pays 50% of that rate (more with Garden Diary) for up to 4 hours (more with Garden Diary).

## 11. Clover Book (collection)
- There's an entry for each combination of leaf count and modifier (4–7 leaves × normal/shiny/golden = 12 in the prototype, about 40 in the full game, including meadow-specific variants).
- Each entry has milestones at **1 / 10 / 50 / 250** finds. Every milestone reached gives +3% to all Luck.
- Unfound entries show as silhouettes ("???"), which gives players a clear collection goal.
- *(Full game)* Each page has a little flavour text about clover folklore.

## 12. Prestige and ending
**Replant (prestige layer 1):** this unlocks once you've earned 1M Luck in a run. You gain **Seeds** = floor(√(run Luck ÷ 100K)). Each Seed gives +10% Luck and +2% rarity, permanently. Replanting resets Luck, upgrades, critters and meadow unlocks. The Clover Book and achievements are kept.

**Seed tree (full game):** spend Seeds on permanent nodes, such as starting with Meadow 2 unlocked, critters starting at 2× speed, decoy detection, and an auto-buy shop.

**Ending:** the Fairy Ring holds the **Hundred-Leaf Clover**. It can only spawn after 3 Replants once the Clover Book is 75% complete. When found, it plays a short ending sequence: the field blooms, credits roll and an epilogue unlocks. Play continues afterward in a post-game "Everbloom" mode with all meadows and new achievements.

### 10-hour pacing target
| Time | Milestone |
|---|---|
| 0–10 min | First finds, Appraisal, Magnifier, first Ladybug |
| 10–40 min | Rich Soil, Bunnies, Meadow 2 |
| 40–90 min | Hillside, first 6-leaf, book filling up |
| ~1.5–2 h | First Replant |
| 2–5 h | Moonlit Field, Seed tree, Bees and Foxes |
| 5–8 h | Fairy Ring, 8+ leaf clovers, Owl |
| 8–10 h | Third Replant, 75% of the book, the Hundred-Leaf Clover, ending |

## 13. Steam feature list
- Achievements (about 40) through the Steamworks API.
- Steam Cloud saves (the save is a single JSON blob, so it's simple).
- Steam Deck verified: controller support, 1280×800 layout, readable text.
- Rich Presence, e.g. "Hunting in the Moonlit Field — 12,345 clovers found".
- Trading cards / backgrounds (optional, after launch).
- Windowed and fullscreen modes, a UI scale setting, a colour-blind-friendly golden/shiny indicator, and a reduce-motion option that turns off wind sway.

## 14. Audio
- Fully synthesized in the prototype; swap in recorded sounds for release.
- Find chime: the pitch rises with rarity, and the streak adds a harmony note.
- Ambient wind bed per meadow, birds in the daytime and crickets at night.
- Music (for release): soft acoustic loops, one per meadow, crossfaded.

## 15. Tech plan
- **The game:** plain JavaScript and HTML5 Canvas, with no build step. Open `index.html` in a browser to play.
- **Rendering:** clovers are pre-rendered to sprite canvases, only the visible part of the field is drawn, and a spatial grid speeds up hit-testing and critter sensing.
- **Saves:** localStorage in the browser, moving to a file plus Steam Cloud in the desktop build.
- **Steam build:** wrap the game in **Electron** and use **steamworks.js** for achievements and cloud saves. Package it with electron-builder and upload with SteamPipe. (These steps will be documented when we get there.)
- **Steam paperwork:** a $100 Steam Direct fee, a store page (capsule art, trailer, screenshots) live for at least 2 weeks before launch, and a "Coming Soon" period for collecting wishlists.

## 16. Roadmap
1. **Prototype (this build):** all 5 meadows (procedural), the shop, 3 critters, the book, achievements, Replant, saves, offline progress and sound.
2. **Vertical slice:** tune the first 2 hours, add juice (screen shake, better particles), add music, and playtest with 5–10 people.
3. **Content:** the Seed tree, Fox and Owl, meadow-specific variants, the ending and the post-game.
4. **Steam:** Electron wrapper, Steamworks, controller support, settings, store page, demo (for Next Fest).
5. **Art pass:** commission or hand-paint clover and critter art, a logo and a capsule. (The procedural art can stay as a fallback.)

## 17. Open questions
- Should critters be assigned per meadow, so every meadow runs as its own idle engine?
- Should there be a daily "Lucky Day" event, or is that too mobile-feeling for Steam?
- What does the Seed tree layout look like? It needs its own design pass.
- Final name: Lucky Patch? Four-Leaf? Clover Country?
