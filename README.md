# Lucky Patch (prototype)

A cozy incremental game about finding four-leaf clovers. The full design is in [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md).

## How to play it
Double-click **index.html**. It opens in your browser, and nothing needs to be installed.

## Controls
| | |
|---|---|
| Click | Pick a clover |
| Drag / WASD / arrow keys | Look around |
| Mouse wheel / Q, E | Zoom |
| Space | Clover Sense ping (once unlocked) |
| M | Turn the magnifier on or off (once unlocked) |

## Where things are
| File | What it does |
|---|---|
| `js/data.js` | **All the numbers**: meadows, prices, upgrades, critters, achievements. Edit this to rebalance the game. |
| `js/sprites.js` | Draws the clovers, flowers and grass in code. Replace with real art later. |
| `js/field.js` | Builds the meadow and draws it each frame. |
| `js/critters.js` | Ladybug, Bunny and Bee behaviour and drawings. |
| `js/game.js` | Economy, clicking, saving, offline progress, main loop. |
| `js/ui.js` + `css/style.css` | The panels, tabs and pop-ups. |
| `js/audio.js` | Synthesized sound effects and ambience. |

## Testers (always-live version)
- **Android app:** https://github.com/codename-jamo/lucky-patch/releases/latest/download/LuckyPatch.apk. Install it once. Every time the app opens it loads the newest game, and with no internet it uses its built-in copy.
- **Any phone or computer, no install:** https://codename-jamo.github.io/lucky-patch/
- **Feedback:** testers press Garden → 💬 Send feedback. It opens a new issue on the GitHub page with their stats filled in, and all the reports are at https://github.com/codename-jamo/lucky-patch/issues. "Copy my playtest stats" is there for testers without a GitHub account.
- **Publishing an update:** change the game, bump `GAME_VERSION` in `js/data.js`, then commit and push to GitHub. It goes live in about a minute, and the version shows on the title screen.
- You only need to build and upload a new app file if something in `android/` changes, such as the app name, the icon or permissions.

## Android app
- Double-click **Build Android App.bat**. It builds `LuckyPatch.apk` from the current game files. If the emulator or your phone is connected, it also installs and opens the app.
- **Putting it on your phone:** turn on *Developer options → USB debugging* on the phone, plug it in by USB, and run the .bat. Alternatively, copy `LuckyPatch.apk` to the phone and open it, allowing "install unknown apps" when asked.
- The Android project is in `android/`, and Android Studio can open it. You never edit the game inside it: it copies `index.html`, `css/` and `js/` from this folder on every build.
- On phones: tap to pick, drag to look around, pinch to zoom, and press and hold for the magnifier.

## Saves
The game autosaves to your browser every 15 seconds. To start over, open Garden → Reset.
