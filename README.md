# BRUTAL CHOMP — Neubrutalism Pac-Man

> **Zero bloat. Thick ink borders. Hard offset shadows. Pure arcade chomp.**

**BRUTAL CHOMP** is a complete, playable Pac-Man web game styled in bold **Neubrutalism**, built with clean **HTML5 Canvas**, **CSS3**, and **vanilla JavaScript** — zero frameworks, zero bundlers, and ready for instant GitHub Pages deployment.

---

## ✨ Key Features

- **Neubrutalist Design System**: Thick `3px–4px solid #000000` ink borders, hard offset drop shadows (`4px`/`6px`), tactile button press states, warm cream `#FFFDF5` canvas, electric yellow (`#FFE600`), hot coral (`#FF5E7E`), electric cyan (`#00E5FF`), and lime (`#A6FF00`) accents.
- **Classic Arcade Gameplay**:
  - Symmetric 19×21 grid maze with wrap-around side tunnel and central ghost house.
  - Animated Pac-Man with directional rotation and buffered corner turning.
  - 4 distinct ghosts (**Blinky**, **Pinky**, **Inky**, **Clyde**) with scatter/chase wave AI, frightened mode, and combo scoring (`+200`, `+400`, `+800`, `+1600`).
  - Live **Power Mode** countdown bar with warning flash in the final 2.5 seconds.
- **Game States & Persistence**:
  - Ready/Start screen, Active gameplay, Pause/Resume, Level Clear progression (scaling speed & shorter power duration), and Game Over screen.
  - High score and audio mute preference persisted automatically in `localStorage`.
- **Synthesized Web Audio SFX**:
  - Built-in retro Web Audio API synth for chomp, power-up, ghost eat, death, level clear, and UI clicks — no external audio files required, with an instant **SFX ON/OFF** toggle.
- **Responsive Desktop & Mobile Controls**:
  - Keyboard controls (`Arrow Keys` / `WASD`), pause (`P` / `Space` / `Esc`), mute (`M`), and reset (`R`).
  - On-screen Neubrutalist D-pad and canvas swipe gestures on touch/mobile devices.

---

## 🎮 Gameplay Controls

| Input | Action |
| --- | --- |
| `Arrow Keys` or `W A S D` | Move Pac-Man (supports corner pre-buffering) |
| `P` / `Space` / `Esc` | Pause or Resume game |
| `Enter` / `Space` | Start game / Advance to next level |
| `M` | Toggle sound effects (Mute / Unmute) |
| `R` | Reset current run |
| **Touch / Mobile** | Use the on-screen D-pad or swipe directly on the board |

---

## 📁 Project Structure

```text
neubrutalism-pacman/
├── index.html          # Main semantic HTML5 layout, HUD cards, overlays, and touch D-pad
├── css/
│   └── style.css       # Neubrutalist theme, typography, responsive layout, button states
├── js/
│   ├── maze.js         # 19×21 maze grid definition, tile helpers, and movement directions
│   ├── audio.js        # Zero-dependency Web Audio API synthesizer & mute state persistence
│   └── game.js         # Game loop, Pac-Man physics, ghost AI, collision, and Canvas renderer
├── assets/
│   └── favicon.svg     # Custom Neubrutalist Pac-Man vector favicon
├── .gitignore          # Standard OS, editor, and temp file ignores
└── README.md           # Documentation and deployment guide
```

---

## 🚀 Local Setup

No build tools or dependencies are required.

### Option 1: Open Directly
Double-click `index.html` (or open it in any modern browser). Because the scripts use standard defer loading without ES module CORS restrictions, it runs directly over `file://` as well as HTTP.

### Option 2: Run a Local Static Server
```bash
# Using Python 3
python -m http.server 8080

# Or using Node.js (npx)
npx serve .
```
Then open `http://localhost:8080` in your browser.

---

## 🌐 Deploy to GitHub Pages

1. Create a new GitHub repository and push this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Neubrutalism Pac-Man"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. On GitHub, open your repository and go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
5. After ~1 minute, your game will be live at `https://<your-username>.github.io/<your-repo>/`.

---

## 🗺️ Roadmap & Future Ideas

- [ ] Bonus fruit spawns (cherry, strawberry, neon star) for extra combo points
- [ ] Optional maze layout selector (Classic, Tight Grid, Hyper Tunnel)
- [ ] Persistent top-5 arcade leaderboard with 3-letter initials
- [ ] Customizable color themes (e.g., Acid Lime, Cyber Magenta, Monochrome Ink)
- [ ] Gamepad API controller support

---

## 📄 License

This project is open source and available under the [MIT License](https://opensource.org/licenses/MIT).
