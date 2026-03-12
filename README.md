# ♚ Grandmaster Chess Engine

A fully playable, browser-based chess game powered by a **custom-built AI engine** — written from scratch in vanilla JavaScript with zero external dependencies.

![Chess Engine](https://img.shields.io/badge/Engine-Minimax%20+%20Alpha--Beta-c9a84c?style=flat-square)
![JavaScript](https://img.shields.io/badge/JavaScript-ES5-f7df1e?style=flat-square&logo=javascript&logoColor=black)
![No Dependencies](https://img.shields.io/badge/Dependencies-None-brightgreen?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

---

## Features

- **Custom Chess Engine** — Complete move generation for all pieces including castling, en passant, pawn promotion, and all draw conditions (stalemate, fifty-move rule, threefold repetition, insufficient material)
- **AI Opponent** — Minimax search with alpha-beta pruning, MVV-LVA move ordering, and piece-square table evaluation
- **4 Difficulty Levels** — Depth 1 (Beginner) to Depth 4 (Strong) with a 5-second time safety limit
- **Game Modes** — Play as White vs AI, Play as Black vs AI, or Player vs Player
- **Modern UI** — Dark theme with gold accents, evaluation bar, move history, captured pieces, check/checkmate indicators, and move highlighting
- **Undo Support** — Take back moves (undoes both player + AI moves in AI mode)
- **Board Flip** — View from either side
- **Sound Effects** — Audio feedback for moves and captures
- **Responsive** — Works on desktop, tablet, and mobile
- **Zero Dependencies** — No libraries, no frameworks, no build tools

---

## Live Demo

> Open `index.html` in any modern browser — that's it. No server, no install, no setup.

---

## Architecture

The project follows a clean **three-module separation of concerns**:

```
src/
├── js/
│   ├── chess-engine.js    → Core engine: move generation, validation, AI search
│   ├── chess-ui.js        → Board rendering, piece display, user interactions
│   └── chess-game.js      → Game controller, state management, UI updates
├── css/
│   └── styles.css         → Complete design system with CSS custom properties
└── index.html             → Entry point (loads all modules)
```

| Module | Responsibility |
|--------|---------------|
| **Engine** | Board representation, pseudo-legal & legal move generation, square-attack detection, fast move execution, static evaluation, minimax search with alpha-beta pruning |
| **UI** | Board rendering with coordinate labels, piece rendering via Unicode, click-to-move interaction, move highlighting (dots/rings), check indicators, promotion dialog, board flipping |
| **Controller** | Game loop, AI turn scheduling, move history tracking, captured piece tracking, evaluation bar, undo system, game-over detection & modal, sound effects |

---

## Engine Details

### Board Representation
- Flat 64-element array with **bitwise piece encoding**
- `piece & 7` → piece type (Pawn=1, Knight=2, Bishop=3, Rook=4, Queen=5, King=6)
- `piece & 24` → color (White=8, Black=16)
- Allows fast type/color extraction without lookup tables

### Search Algorithm
- **Minimax** with **Negamax** formulation
- **Alpha-Beta Pruning** for exponential search reduction
- **MVV-LVA Move Ordering** (Most Valuable Victim – Least Valuable Attacker) to maximize cutoffs
- **5-second hard time limit** to prevent UI freezing on deep searches

### Evaluation Function
- **Material counting** with standard piece values (P=100, N=320, B=330, R=500, Q=900)
- **Piece-Square Tables** for positional awareness (center control, king safety, pawn structure incentives)
- Runs in O(64) — pure board scan with no expensive sub-calls

### Key Performance Optimization
The engine uses a **two-tier move execution system**:

| Function | Used By | What It Does |
|----------|---------|-------------|
| `makeMoveFast()` | AI search | Board-only: copies array, updates castling/en-passant. No notation, no history, no hashing. |
| `makeMove()` | UI/display | Full state: builds notation, tracks captures, appends to history. Called once per human/AI move. |

This separation was critical — an earlier version called `getMoveNotation()` inside every `makeMove()`, which recursively called `makeMove()` + `getLegalMoves()` to determine check/checkmate symbols. This caused **exponential blowup** in the search tree, making depth-3 take 30+ seconds. After the fix, depth-3 runs in under 1 second.

---

## Getting Started

### Option 1: Just Open It
```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/grandmaster-chess.git

# Open in browser
open index.html
# or on Windows:
start index.html
```

### Option 2: Live Server (for development)
```bash
# If you have VS Code + Live Server extension:
# Right-click index.html → "Open with Live Server"

# Or with npx:
npx serve src/
```

---

## Future Improvements

- [ ] **Transposition Table** with Zobrist hashing to avoid re-evaluating seen positions
- [ ] **Iterative Deepening** for better time management and move ordering from previous iterations
- [ ] **Quiescence Search** to avoid horizon effect on capture sequences
- [ ] **Opening Book** for strong early-game play
- [ ] **Web Worker** for non-blocking AI computation
- [ ] **Drag-and-Drop** piece movement
- [ ] **PGN Export/Import** for game analysis
- [ ] **Move Animations** with smooth CSS transitions

---

## Tech Stack

`JavaScript (ES5)` · `HTML5` · `CSS3` · `Minimax Algorithm` · `Alpha-Beta Pruning` · `Piece-Square Tables`

---

## License

MIT License — see [LICENSE](LICENSE) for details.
"# grandmaster_chess" 
