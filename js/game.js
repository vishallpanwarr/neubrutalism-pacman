(function (global) {
  'use strict';

  const Maze = global.PacManMaze;
  const Audio = global.PacManAudio;

  const { COLS, ROWS, TILE_SIZE, TUNNEL_ROW, DIRS } = Maze;
  const LOGICAL_WIDTH = COLS * TILE_SIZE;
  const LOGICAL_HEIGHT = ROWS * TILE_SIZE;

  const STORAGE_KEY_HIGHSCORE = 'brutal_chomp_highscore';

  const PALETTE = {
    bg: '#FFFDF5',
    wallFill: '#141414',
    wallHighlight: '#2B2B2B',
    ink: '#000000',
    yellow: '#FFE600',
    coral: '#FF5E7E',
    cyan: '#00E5FF',
    lime: '#A6FF00',
    orange: '#FF9E00',
    frightened: '#2962FF',
    frightenedFlash: '#FFFFFF',
    white: '#FFFFFF',
  };

  const GHOST_SPECS = [
    {
      id: 'blinky',
      name: 'BLINKY',
      color: PALETTE.coral,
      spawn: { x: 9, y: 7 },
      scatterTarget: { x: COLS - 2, y: 1 },
      startDir: DIRS.LEFT,
      releaseDelay: 0,
      startOutside: true,
    },
    {
      id: 'pinky',
      name: 'PINKY',
      color: PALETTE.orange,
      spawn: { x: 9, y: 9 },
      scatterTarget: { x: 1, y: 1 },
      startDir: DIRS.UP,
      releaseDelay: 1.5,
      startOutside: false,
    },
    {
      id: 'inky',
      name: 'INKY',
      color: PALETTE.cyan,
      spawn: { x: 8, y: 9 },
      scatterTarget: { x: COLS - 2, y: ROWS - 2 },
      startDir: DIRS.RIGHT,
      releaseDelay: 3.5,
      startOutside: false,
    },
    {
      id: 'clyde',
      name: 'CLYDE',
      color: PALETTE.lime,
      spawn: { x: 10, y: 9 },
      scatterTarget: { x: 1, y: ROWS - 2 },
      startDir: DIRS.LEFT,
      releaseDelay: 5.5,
      startOutside: false,
    },
  ];

  // DOM Elements
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const elScore = document.getElementById('hud-score');
  const elHighScore = document.getElementById('hud-highscore');
  const elLevel = document.getElementById('hud-level');
  const elLives = document.getElementById('hud-lives');

  const elPowerBanner = document.getElementById('power-banner');
  const elPowerTimerText = document.getElementById('power-timer-text');
  const elPowerBarFill = document.getElementById('power-bar-fill');

  const overlayStart = document.getElementById('overlay-start');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayLevel = document.getElementById('overlay-level');
  const overlayGameOver = document.getElementById('overlay-gameover');

  const elLevelClearTitle = document.getElementById('level-clear-title');
  const elLevelClearScore = document.getElementById('level-clear-score');
  const elFinalScore = document.getElementById('final-score');
  const elFinalLevel = document.getElementById('final-level');
  const elNewHighBadge = document.getElementById('new-highscore-badge');

  const btnStart = document.getElementById('btn-start');
  const btnPause = document.getElementById('btn-pause');
  const btnPauseLabel = document.getElementById('pause-label');
  const btnResume = document.getElementById('btn-resume');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnRestart = document.getElementById('btn-restart');
  const btnNextLevel = document.getElementById('btn-next-level');
  const btnPlayAgain = document.getElementById('btn-play-again');
  const btnMute = document.getElementById('btn-mute');
  const elMuteLabel = document.getElementById('mute-label');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');

  // Game State
  const state = {
    mode: 'READY', // READY | PLAYING | PAUSED | DYING | LEVEL_CLEAR | GAME_OVER
    score: 0,
    highScore: loadHighScore(),
    newHighScoreReached: false,
    level: 1,
    lives: 3,
    maze: null,
    pacman: null,
    ghosts: [],
    frightenedTimer: 0,
    frightenedDuration: 7.5,
    frightenedCombo: 0,
    globalPhase: 'scatter', // scatter | chase
    globalPhaseTimer: 6.0,
    readyBannerTimer: 0,
    deathTimer: 0,
    hitstopTimer: 0,
    elapsed: 0,
    popups: [],
    lastFrameTime: 0,
  };

  function loadHighScore() {
    try {
      const saved = parseInt(localStorage.getItem(STORAGE_KEY_HIGHSCORE) || '0', 10);
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch (_) {
      return 0;
    }
  }

  function saveHighScore(val) {
    try {
      localStorage.setItem(STORAGE_KEY_HIGHSCORE, String(val));
    } catch (_) {
      // Ignore storage errors
    }
  }

  function setupCanvasResolution() {
    const dpr = Math.min(global.devicePixelRatio || 1, 2.5);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createPacman(spawn) {
    return {
      x: spawn.x,
      y: spawn.y,
      dir: DIRS.LEFT,
      nextDir: DIRS.LEFT,
      speed: Math.min(7.8, 5.8 + (state.level - 1) * 0.25),
      mouthPhase: 0,
      moving: false,
    };
  }

  function createGhosts() {
    const levelSpeedBoost = Math.min(2.0, (state.level - 1) * 0.28);
    const delayScale = Math.max(0.45, 1 - (state.level - 1) * 0.1);

    return GHOST_SPECS.map((spec) => ({
      id: spec.id,
      name: spec.name,
      color: spec.color,
      x: spec.spawn.x,
      y: spec.spawn.y,
      dir: spec.startDir,
      scatterTarget: spec.scatterTarget,
      mode: spec.startOutside ? 'scatter' : 'house', // house | exiting | entering | scatter | chase | frightened | eaten
      releaseTimer: spec.releaseDelay * delayScale,
      baseSpeed: 4.9 + levelSpeedBoost,
      lastDecisionTileKey: null,
    }));
  }

  function resetPositions() {
    state.pacman = createPacman(state.maze.pacmanSpawn);
    state.ghosts = createGhosts();
    state.frightenedTimer = 0;
    state.frightenedCombo = 0;
    state.globalPhase = 'scatter';
    state.globalPhaseTimer = 6.0;
    state.popups = [];
  }

  function initNewGame() {
    state.score = 0;
    state.level = 1;
    state.lives = 3;
    state.newHighScoreReached = false;
    state.maze = Maze.createMazeState();
    resetPositions();
    state.mode = 'READY';
    state.readyBannerTimer = 0;
    updateHUD();
    syncOverlays();
  }

  function startNextLevel() {
    state.level += 1;
    state.maze = Maze.createMazeState();
    resetPositions();
    state.mode = 'PLAYING';
    state.readyBannerTimer = 1.1;
    updateHUD();
    syncOverlays();
  }

  function startGame() {
    Audio.ensureContext();
    Audio.playButton();
    if (state.mode === 'GAME_OVER') {
      initNewGame();
    }
    state.mode = 'PLAYING';
    state.readyBannerTimer = 1.0;
    syncOverlays();
    updateHUD();
  }

  function togglePause() {
    if (state.mode === 'PLAYING') {
      state.mode = 'PAUSED';
      Audio.playButton();
      syncOverlays();
      updateHUD();
    } else if (state.mode === 'PAUSED') {
      state.mode = 'PLAYING';
      Audio.playButton();
      syncOverlays();
      updateHUD();
    }
  }

  function restartGame() {
    Audio.playButton();
    initNewGame();
    state.mode = 'PLAYING';
    state.readyBannerTimer = 0.9;
    syncOverlays();
    updateHUD();
  }

  function addScore(points) {
    state.score += points;
    if (state.score > state.highScore) {
      state.highScore = state.score;
      state.newHighScoreReached = true;
      saveHighScore(state.highScore);
    }
  }

  function addPopup(text, x, y, bgColor) {
    state.popups.push({
      text,
      x,
      y,
      bgColor,
      timer: 0.9,
      maxTimer: 0.9,
    });
  }

  function updateHUD() {
    elScore.textContent = String(state.score).padStart(5, '0');
    elHighScore.textContent = String(state.highScore).padStart(5, '0');
    elLevel.textContent = String(state.level).padStart(2, '0');

    // Lives SVG icons
    elLives.innerHTML = '';
    for (let i = 0; i < state.lives; i++) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'life-icon');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M12 12 L21 7 A10 10 0 1 0 21 17 Z');
      path.setAttribute('fill', PALETTE.yellow);
      path.setAttribute('stroke', PALETTE.ink);
      path.setAttribute('stroke-width', '2.5');
      path.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(path);
      elLives.appendChild(svg);
    }

    // Power timer banner
    if (state.frightenedTimer > 0 && (state.mode === 'PLAYING' || state.mode === 'PAUSED')) {
      elPowerBanner.classList.remove('hidden');
      const pct = Math.max(0, Math.min(100, (state.frightenedTimer / state.frightenedDuration) * 100));
      elPowerBarFill.style.width = `${pct}%`;
      elPowerTimerText.textContent = `${state.frightenedTimer.toFixed(1)}s`;
      if (state.frightenedTimer <= 2.5) {
        elPowerBanner.classList.add('is-warning');
      } else {
        elPowerBanner.classList.remove('is-warning');
      }
    } else {
      elPowerBanner.classList.add('hidden');
    }

    // Pause label
    btnPauseLabel.textContent = state.mode === 'PAUSED' ? 'RESUME' : 'PAUSE';
    btnPause.disabled = state.mode !== 'PLAYING' && state.mode !== 'PAUSED';

    // Mute button UI
    const isMuted = Audio.muted;
    btnMute.setAttribute('aria-pressed', String(isMuted));
    elMuteLabel.textContent = isMuted ? 'SFX OFF' : 'SFX ON';
    iconSoundOn.classList.toggle('hidden', isMuted);
    iconSoundOff.classList.toggle('hidden', !isMuted);
  }

  function syncOverlays() {
    overlayStart.classList.toggle('hidden', state.mode !== 'READY');
    overlayPause.classList.toggle('hidden', state.mode !== 'PAUSED');
    overlayLevel.classList.toggle('hidden', state.mode !== 'LEVEL_CLEAR');
    overlayGameOver.classList.toggle('hidden', state.mode !== 'GAME_OVER');

    if (state.mode === 'LEVEL_CLEAR') {
      elLevelClearTitle.textContent = `LEVEL ${String(state.level).padStart(2, '0')} CLEAR!`;
      elLevelClearScore.textContent = String(state.score).padStart(5, '0');
    }

    if (state.mode === 'GAME_OVER') {
      elFinalScore.textContent = String(state.score).padStart(5, '0');
      elFinalLevel.textContent = String(state.level).padStart(2, '0');
      elNewHighBadge.classList.toggle('hidden', !state.newHighScoreReached);
    }
  }

  function isOppositeDir(d1, d2) {
    return d1.x === -d2.x && d1.y === -d2.y && (d1.x !== 0 || d1.y !== 0);
  }

  function wrapHorizontal(entity) {
    if (Math.round(entity.y) !== TUNNEL_ROW) return;
    if (entity.x < -0.5) {
      entity.x = COLS - 0.5;
    } else if (entity.x > COLS - 0.5) {
      entity.x = -0.5;
    }
  }

  function updatePacman(dt) {
    const pac = state.pacman;
    const grid = state.maze.grid;

    // Immediate reversal
    if (pac.nextDir !== DIRS.NONE && isOppositeDir(pac.nextDir, pac.dir)) {
      pac.dir = pac.nextDir;
    }

    // Attempt queued perpendicular turn at tile center
    const cx = Math.round(pac.x);
    const cy = Math.round(pac.y);
    const distToCenter = Math.hypot(pac.x - cx, pac.y - cy);

    if (pac.nextDir !== DIRS.NONE && pac.nextDir !== pac.dir && distToCenter < 0.22) {
      if (Maze.isWalkableForPacman(grid, cx + pac.nextDir.x, cy + pac.nextDir.y)) {
        pac.x = cx;
        pac.y = cy;
        pac.dir = pac.nextDir;
      }
    }

    // Move along current direction if path ahead is open
    const step = pac.speed * dt;
    const curCol = Math.round(pac.x);
    const curRow = Math.round(pac.y);

    if (pac.dir !== DIRS.NONE) {
      const nextX = pac.x + pac.dir.x * step;
      const nextY = pac.y + pac.dir.y * step;

      const aheadCol = curCol + pac.dir.x;
      const aheadRow = curRow + pac.dir.y;
      const canAdvance = Maze.isWalkableForPacman(grid, aheadCol, aheadRow);

      // Check whether moving forward would overshoot current tile center into a wall
      const movingPastCenter =
        (pac.dir.x > 0 && pac.x <= curCol && nextX >= curCol) ||
        (pac.dir.x < 0 && pac.x >= curCol && nextX <= curCol) ||
        (pac.dir.y > 0 && pac.y <= curRow && nextY >= curRow) ||
        (pac.dir.y < 0 && pac.y >= curRow && nextY <= curRow);

      if (!canAdvance && (movingPastCenter || distToCenter < 0.06)) {
        pac.x = curCol;
        pac.y = curRow;
        pac.moving = false;
      } else {
        pac.x = nextX;
        pac.y = nextY;
        pac.moving = true;
      }

      // Keep aligned on perpendicular axis
      if (pac.dir.x !== 0) {
        pac.y = curRow;
      } else if (pac.dir.y !== 0) {
        pac.x = curCol;
      }

      wrapHorizontal(pac);
    } else {
      pac.moving = false;
    }

    if (pac.moving) {
      pac.mouthPhase += dt * 13;
    }

    // Consume pellets at current tile
    const tileCol = Math.round(pac.x);
    const tileRow = Math.round(pac.y);
    if (tileCol >= 0 && tileCol < COLS && tileRow >= 0 && tileRow < ROWS) {
      const tile = grid[tileRow][tileCol];
      if (tile === '.') {
        grid[tileRow][tileCol] = ' ';
        state.maze.remainingPellets -= 1;
        addScore(10);
        Audio.playChomp();
      } else if (tile === 'o') {
        grid[tileRow][tileCol] = ' ';
        state.maze.remainingPellets -= 1;
        addScore(50);
        activateFrightenedMode();
        Audio.playPowerUp();
      }
    }

    if (state.maze.remainingPellets <= 0) {
      state.mode = 'LEVEL_CLEAR';
      Audio.playLevelClear();
      updateHUD();
      syncOverlays();
    }
  }

  function activateFrightenedMode() {
    state.frightenedDuration = Math.max(4.0, 7.5 - (state.level - 1) * 0.45);
    state.frightenedTimer = state.frightenedDuration;
    state.frightenedCombo = 0;

    state.ghosts.forEach((ghost) => {
      if (ghost.mode === 'scatter' || ghost.mode === 'chase' || ghost.mode === 'frightened') {
        ghost.mode = 'frightened';
        // Reverse direction on power-up
        const rev = Object.values(DIRS).find((d) => isOppositeDir(d, ghost.dir));
        if (rev) {
          ghost.dir = rev;
        }
        ghost.lastDecisionTileKey = null;
      }
    });
  }

  function getGhostTarget(ghost) {
    if (ghost.mode === 'scatter') {
      return ghost.scatterTarget;
    }
    if (ghost.mode === 'eaten') {
      return { x: 9, y: 7 };
    }

    const pac = state.pacman;
    const pacTile = { x: Math.round(pac.x), y: Math.round(pac.y) };

    if (ghost.id === 'blinky') {
      return pacTile;
    }

    if (ghost.id === 'pinky') {
      return {
        x: pacTile.x + pac.dir.x * 4,
        y: pacTile.y + pac.dir.y * 4,
      };
    }

    if (ghost.id === 'inky') {
      const blinky = state.ghosts[0];
      const aheadX = pacTile.x + pac.dir.x * 2;
      const aheadY = pacTile.y + pac.dir.y * 2;
      return {
        x: aheadX + (aheadX - Math.round(blinky.x)),
        y: aheadY + (aheadY - Math.round(blinky.y)),
      };
    }

    // Clyde: chases when far, scatters to corner when close
    const dist = Math.hypot(ghost.x - pac.x, ghost.y - pac.y);
    return dist > 6 ? pacTile : ghost.scatterTarget;
  }

  function chooseGhostDirection(ghost, col, row) {
    const grid = state.maze.grid;
    const allowGate = ghost.mode === 'eaten';
    const candidates = [DIRS.UP, DIRS.LEFT, DIRS.DOWN, DIRS.RIGHT];

    let valid = candidates.filter((d) => {
      if (isOppositeDir(d, ghost.dir)) return false;
      return Maze.isWalkableForGhost(grid, col + d.x, row + d.y, allowGate);
    });

    if (valid.length === 0) {
      valid = candidates.filter((d) =>
        Maze.isWalkableForGhost(grid, col + d.x, row + d.y, allowGate)
      );
    }

    if (valid.length === 0) {
      return ghost.dir;
    }

    if (ghost.mode === 'frightened') {
      return valid[Math.floor(Math.random() * valid.length)];
    }

    const target = getGhostTarget(ghost);
    let bestDir = valid[0];
    let bestDist = Infinity;

    for (const d of valid) {
      const nx = col + d.x;
      const ny = row + d.y;
      const dist = (nx - target.x) ** 2 + (ny - target.y) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        bestDir = d;
      }
    }

    return bestDir;
  }

  function updateSingleGhost(ghost, dt) {
    if (ghost.mode === 'house') {
      ghost.releaseTimer -= dt;
      if (ghost.releaseTimer <= 0) {
        ghost.mode = 'exiting';
      }
      return;
    }

    if (ghost.mode === 'exiting') {
      const exitSpeed = ghost.baseSpeed * 0.75 * dt;
      if (Math.abs(ghost.x - 9) > 0.08) {
        ghost.x += Math.sign(9 - ghost.x) * Math.min(exitSpeed, Math.abs(9 - ghost.x));
        ghost.dir = ghost.x < 9 ? DIRS.RIGHT : DIRS.LEFT;
      } else {
        ghost.x = 9;
        ghost.y -= exitSpeed;
        ghost.dir = DIRS.UP;
        if (ghost.y <= 7) {
          ghost.y = 7;
          ghost.mode = state.frightenedTimer > 0 ? 'frightened' : state.globalPhase;
          ghost.dir = Math.random() < 0.5 ? DIRS.LEFT : DIRS.RIGHT;
          ghost.lastDecisionTileKey = null;
        }
      }
      return;
    }

    if (ghost.mode === 'entering') {
      const enterSpeed = ghost.baseSpeed * 1.6 * dt;
      ghost.x = 9;
      ghost.y += enterSpeed;
      ghost.dir = DIRS.DOWN;
      if (ghost.y >= 9) {
        ghost.y = 9;
        ghost.mode = 'exiting';
      }
      return;
    }

    // Active navigation on grid
    let speed = ghost.baseSpeed;
    if (ghost.mode === 'frightened') {
      speed *= 0.58;
    } else if (ghost.mode === 'eaten') {
      speed *= 1.9;
    } else if (Math.round(ghost.y) === TUNNEL_ROW && (ghost.x < 3 || ghost.x > COLS - 4)) {
      speed *= 0.65;
    }

    const col = Math.round(ghost.x);
    const row = Math.round(ghost.y);

    // If eaten ghost reaches ghost-house door (9, 7), descend inside
    if (ghost.mode === 'eaten' && Math.hypot(ghost.x - 9, ghost.y - 7) < 0.22) {
      ghost.x = 9;
      ghost.y = 7;
      ghost.mode = 'entering';
      return;
    }

    const step = speed * dt;
    const prevX = ghost.x;
    const prevY = ghost.y;
    const nextX = prevX + ghost.dir.x * step;
    const nextY = prevY + ghost.dir.y * step;

    // Detect crossing or landing on tile center
    const crossedCenter =
      (ghost.dir.x > 0 && prevX <= col && nextX >= col) ||
      (ghost.dir.x < 0 && prevX >= col && nextX <= col) ||
      (ghost.dir.y > 0 && prevY <= row && nextY >= row) ||
      (ghost.dir.y < 0 && prevY >= row && nextY <= row) ||
      Math.hypot(prevX - col, prevY - row) < 0.05;

    const tileKey = `${col},${row}`;
    if (crossedCenter && col >= 0 && col < COLS && ghost.lastDecisionTileKey !== tileKey) {
      ghost.x = col;
      ghost.y = row;
      ghost.dir = chooseGhostDirection(ghost, col, row);
      ghost.lastDecisionTileKey = tileKey;

      const afterTurnStep = Math.max(0, step - Math.hypot(col - prevX, row - prevY));
      ghost.x += ghost.dir.x * afterTurnStep;
      ghost.y += ghost.dir.y * afterTurnStep;
    } else {
      ghost.x = nextX;
      ghost.y = nextY;
      if (Math.hypot(ghost.x - col, ghost.y - row) > 0.25) {
        ghost.lastDecisionTileKey = null;
      }
    }

    // Keep aligned on perpendicular axis
    if (ghost.dir.x !== 0) {
      ghost.y = Math.round(ghost.y);
    } else if (ghost.dir.y !== 0) {
      ghost.x = Math.round(ghost.x);
    }

    wrapHorizontal(ghost);
  }

  function updateGhosts(dt) {
    // Global scatter/chase wave alternation
    if (state.frightenedTimer > 0) {
      state.frightenedTimer -= dt;
      if (state.frightenedTimer <= 0) {
        state.frightenedTimer = 0;
        state.ghosts.forEach((g) => {
          if (g.mode === 'frightened') {
            g.mode = state.globalPhase;
          }
        });
      }
    } else {
      state.globalPhaseTimer -= dt;
      if (state.globalPhaseTimer <= 0) {
        if (state.globalPhase === 'scatter') {
          state.globalPhase = 'chase';
          state.globalPhaseTimer = 18.0;
        } else {
          state.globalPhase = 'scatter';
          state.globalPhaseTimer = 6.0;
        }
        state.ghosts.forEach((g) => {
          if (g.mode === 'scatter' || g.mode === 'chase') {
            g.mode = state.globalPhase;
            const rev = Object.values(DIRS).find((d) => isOppositeDir(d, g.dir));
            if (rev) g.dir = rev;
          }
        });
      }
    }

    state.ghosts.forEach((ghost) => updateSingleGhost(ghost, dt));
  }

  function checkCollisions() {
    const pac = state.pacman;

    for (const ghost of state.ghosts) {
      if (ghost.mode === 'eaten' || ghost.mode === 'entering' || ghost.mode === 'house') {
        continue;
      }

      const rawDx = Math.abs(pac.x - ghost.x);
      const dx = Math.round(pac.y) === TUNNEL_ROW ? Math.min(rawDx, COLS - rawDx) : rawDx;
      const dy = Math.abs(pac.y - ghost.y);
      const dist = Math.hypot(dx, dy);

      if (dist < 0.62) {
        if (ghost.mode === 'frightened') {
          ghost.mode = 'eaten';
          state.frightenedCombo += 1;
          const pts = 200 * Math.pow(2, state.frightenedCombo - 1);
          addScore(pts);
          addPopup(`+${pts}`, ghost.x, ghost.y, PALETTE.cyan);
          state.hitstopTimer = 0.12;
          Audio.playEatGhost();
          updateHUD();
        } else {
          // Pac-Man caught
          state.mode = 'DYING';
          state.deathTimer = 1.1;
          state.frightenedTimer = 0;
          Audio.playDeath();
          updateHUD();
          return;
        }
      }
    }
  }

  function updatePopups(dt) {
    for (let i = state.popups.length - 1; i >= 0; i--) {
      state.popups[i].timer -= dt;
      state.popups[i].y -= dt * 0.9;
      if (state.popups[i].timer <= 0) {
        state.popups.splice(i, 1);
      }
    }
  }

  function update(dt) {
    state.elapsed += dt;

    if (state.mode === 'DYING') {
      state.deathTimer -= dt;
      if (state.deathTimer <= 0) {
        state.lives -= 1;
        if (state.lives <= 0) {
          state.mode = 'GAME_OVER';
          updateHUD();
          syncOverlays();
        } else {
          resetPositions();
          state.mode = 'PLAYING';
          state.readyBannerTimer = 0.9;
          updateHUD();
        }
      }
      return;
    }

    if (state.mode !== 'PLAYING') {
      return;
    }

    if (state.readyBannerTimer > 0) {
      state.readyBannerTimer -= dt;
      return;
    }

    if (state.hitstopTimer > 0) {
      state.hitstopTimer -= dt;
      updatePopups(dt);
      return;
    }

    updatePacman(dt);
    if (state.mode !== 'PLAYING') return;

    updateGhosts(dt);
    checkCollisions();
    updatePopups(dt);
    updateHUD();
  }

  // Rendering
  function drawMaze() {
    const grid = state.maze.grid;
    const S = TILE_SIZE;

    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle crisp architectural grid dots on walkable floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!Maze.isWallTile(grid[r][c])) {
          ctx.fillRect(c * S + S / 2 - 1, r * S + S / 2 - 1, 2, 2);
        }
      }
    }

    // Walls: Neubrutalist thick black blocks with crisp inner edge
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = grid[r][c];
        const px = c * S;
        const py = r * S;

        if (tile === '#') {
          // Hard shadow under wall block
          ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
          ctx.fillRect(px + 3, py + 3, S, S);

          // Main wall fill
          ctx.fillStyle = PALETTE.wallFill;
          ctx.fillRect(px, py, S, S);

          // Subtle neo-brutalist inner block facet if surrounded or standalone
          ctx.fillStyle = PALETTE.wallHighlight;
          ctx.fillRect(px + 4, py + 4, S - 8, S - 8);
        } else if (tile === '-') {
          // Ghost house gate
          ctx.fillStyle = PALETTE.coral;
          ctx.fillRect(px, py + S * 0.38, S, S * 0.24);
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(px, py + S * 0.38, S, S * 0.24);
        } else if (tile === '.') {
          // Standard pellet: electric yellow dot with black ink outline
          const cx = px + S / 2;
          const cy = py + S / 2;
          ctx.beginPath();
          ctx.arc(cx, cy, 3.8, 0, Math.PI * 2);
          ctx.fillStyle = PALETTE.yellow;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = PALETTE.ink;
          ctx.stroke();
        } else if (tile === 'o') {
          // Power pellet: pulsing coral circle with black border and hard shadow
          const cx = px + S / 2;
          const cy = py + S / 2;
          const pulse = 7.4 + Math.sin(state.elapsed * 7) * 1.4;

          ctx.beginPath();
          ctx.arc(cx + 2, cy + 2, pulse, 0, Math.PI * 2);
          ctx.fillStyle = PALETTE.ink;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
          ctx.fillStyle = PALETTE.coral;
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = PALETTE.ink;
          ctx.stroke();
        }
      }
    }
  }

  function drawPacman() {
    const pac = state.pacman;
    const S = TILE_SIZE;
    const cx = pac.x * S + S / 2;
    const cy = pac.y * S + S / 2;
    const radius = S * 0.42;

    if (state.mode === 'DYING') {
      const progress = Math.max(0, Math.min(1, 1 - state.deathTimer / 1.1));
      const mouth = Math.PI * (0.15 + progress * 0.85);
      const angle = pac.dir.angle;

      if (progress < 0.96) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius * (1 - progress * 0.45), mouth, Math.PI * 2 - mouth);
        ctx.closePath();
        ctx.fillStyle = PALETTE.yellow;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = PALETTE.ink;
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    const mouthOpen = pac.moving ? 0.12 + Math.abs(Math.sin(pac.mouthPhase)) * 0.42 : 0.25;
    const angle = pac.dir === DIRS.NONE ? 0 : pac.dir.angle;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Hard offset shadow
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.arc(2, 2, radius, mouthOpen, Math.PI * 2 - mouthOpen);
    ctx.closePath();
    ctx.fillStyle = PALETTE.ink;
    ctx.fill();

    // Pac-Man body
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, mouthOpen, Math.PI * 2 - mouthOpen);
    ctx.closePath();
    ctx.fillStyle = PALETTE.yellow;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();

    // Crisp eye
    ctx.beginPath();
    ctx.arc(2, -radius * 0.45, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.ink;
    ctx.fill();

    ctx.restore();
  }

  function drawGhost(ghost) {
    const S = TILE_SIZE;
    const cx = ghost.x * S + S / 2;
    const cy = ghost.y * S + S / 2;
    const r = S * 0.41;

    const isEaten = ghost.mode === 'eaten' || ghost.mode === 'entering';
    const isFrightened = ghost.mode === 'frightened';

    let bodyColor = ghost.color;
    if (isFrightened) {
      const warningFlash =
        state.frightenedTimer <= 2.5 && Math.floor(state.elapsed * 10) % 2 === 0;
      bodyColor = warningFlash ? PALETTE.frightenedFlash : PALETTE.frightened;
    }

    if (!isEaten) {
      // Build ghost silhouette path
      const drawBody = (ox, oy) => {
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy - 2, r, Math.PI, 0, false);
        ctx.lineTo(cx + ox + r, cy + oy + r);
        const waveCount = 3;
        const step = (r * 2) / waveCount;
        for (let i = 0; i < waveCount; i++) {
          const xRight = cx + ox + r - i * step;
          const xMid = xRight - step / 2;
          const xLeft = xRight - step;
          ctx.lineTo(xMid, cy + oy + r - 4.5);
          ctx.lineTo(xLeft, cy + oy + r);
        }
        ctx.closePath();
      };

      // Hard offset shadow
      drawBody(2.5, 2.5);
      ctx.fillStyle = PALETTE.ink;
      ctx.fill();

      // Main body
      drawBody(0, 0);
      ctx.fillStyle = bodyColor;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = PALETTE.ink;
      ctx.stroke();
    }

    if (isFrightened && !isEaten) {
      // Frightened face: square eyes + jagged mouth
      const eyeColor = bodyColor === PALETTE.frightenedFlash ? PALETTE.ink : PALETTE.white;
      ctx.fillStyle = eyeColor;
      ctx.fillRect(cx - 6, cy - 5, 4, 4);
      ctx.fillRect(cx + 2, cy - 5, 4, 4);

      ctx.beginPath();
      ctx.moveTo(cx - 7, cy + 4);
      ctx.lineTo(cx - 3.5, cy + 1.5);
      ctx.lineTo(cx, cy + 4);
      ctx.lineTo(cx + 3.5, cy + 1.5);
      ctx.lineTo(cx + 7, cy + 4);
      ctx.strokeStyle = eyeColor;
      ctx.lineWidth = 2;
      ctx.stroke();
      return;
    }

    // Normal or eaten eyes with directional pupils
    const lookX = ghost.dir.x * 2.1;
    const lookY = ghost.dir.y * 2.1;

    [-4.5, 4.5].forEach((offsetX) => {
      ctx.beginPath();
      ctx.arc(cx + offsetX, cy - 2.5, 4.1, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.white;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = PALETTE.ink;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + offsetX + lookX, cy - 2.5 + lookY, 2.0, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.ink;
      ctx.fill();
    });
  }

  function drawPopups() {
    const S = TILE_SIZE;
    state.popups.forEach((p) => {
      const px = p.x * S + S / 2;
      const py = p.y * S + S / 2;
      const alpha = Math.min(1, p.timer / 0.3);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 13px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const w = 48;
      const h = 20;
      ctx.fillStyle = PALETTE.ink;
      ctx.fillRect(px - w / 2 + 2, py - h / 2 + 2, w, h);

      ctx.fillStyle = p.bgColor;
      ctx.fillRect(px - w / 2, py - h / 2, w, h);
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALETTE.ink;
      ctx.strokeRect(px - w / 2, py - h / 2, w, h);

      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(p.text, px, py + 0.5);
      ctx.restore();
    });
  }

  function drawReadyBanner() {
    if (state.mode !== 'PLAYING' || state.readyBannerTimer <= 0) return;

    const w = 190;
    const h = 44;
    const x = LOGICAL_WIDTH / 2 - w / 2;
    const y = LOGICAL_HEIGHT / 2 + 34;

    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(x + 4, y + 4, w, h);

    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 18px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GET READY!', LOGICAL_WIDTH / 2, y + h / 2 + 1);
  }

  function render() {
    drawMaze();
    drawPacman();
    state.ghosts.forEach(drawGhost);
    drawPopups();
    drawReadyBanner();
  }

  function gameLoop(timestamp) {
    if (!state.lastFrameTime) {
      state.lastFrameTime = timestamp;
    }
    const rawDt = (timestamp - state.lastFrameTime) / 1000;
    state.lastFrameTime = timestamp;
    const dt = Math.min(0.05, Math.max(0, rawDt));

    update(dt);
    render();
    global.requestAnimationFrame(gameLoop);
  }

  // Input Handling
  function setDirection(dirKey) {
    if (!state.pacman) return;
    const dir = DIRS[dirKey];
    if (!dir) return;
    state.pacman.nextDir = dir;
  }

  document.addEventListener('keydown', (e) => {
    const key = e.key;

    if (key === 'ArrowUp' || key === 'w' || key === 'W') {
      e.preventDefault();
      setDirection('UP');
    } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
      e.preventDefault();
      setDirection('DOWN');
    } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      e.preventDefault();
      setDirection('LEFT');
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      e.preventDefault();
      setDirection('RIGHT');
    } else if (key === 'p' || key === 'P' || key === 'Escape') {
      e.preventDefault();
      togglePause();
    } else if (key === ' ') {
      e.preventDefault();
      if (state.mode === 'READY' || state.mode === 'GAME_OVER') {
        startGame();
      } else if (state.mode === 'LEVEL_CLEAR') {
        Audio.playButton();
        startNextLevel();
      } else {
        togglePause();
      }
    } else if (key === 'Enter') {
      if (state.mode === 'READY' || state.mode === 'GAME_OVER') {
        e.preventDefault();
        startGame();
      } else if (state.mode === 'LEVEL_CLEAR') {
        e.preventDefault();
        Audio.playButton();
        startNextLevel();
      } else if (state.mode === 'PAUSED') {
        e.preventDefault();
        togglePause();
      }
    } else if (key === 'm' || key === 'M') {
      Audio.toggleMute();
      updateHUD();
    } else if (key === 'r' || key === 'R') {
      restartGame();
    }
  });

  // Button Events
  btnStart.addEventListener('click', startGame);
  btnPause.addEventListener('click', togglePause);
  btnResume.addEventListener('click', togglePause);
  btnPauseRestart.addEventListener('click', restartGame);
  btnRestart.addEventListener('click', restartGame);
  btnNextLevel.addEventListener('click', () => {
    Audio.playButton();
    startNextLevel();
  });
  btnPlayAgain.addEventListener('click', startGame);

  btnMute.addEventListener('click', () => {
    Audio.toggleMute();
    updateHUD();
  });

  // On-Screen Touch D-Pad
  document.querySelectorAll('.dpad-btn').forEach((btn) => {
    const dirKey = btn.dataset.dir;
    const handlePress = (e) => {
      e.preventDefault();
      btn.classList.add('is-pressed');
      if (state.mode === 'READY') {
        startGame();
      }
      setDirection(dirKey);
    };
    const handleRelease = () => {
      btn.classList.remove('is-pressed');
    };

    btn.addEventListener('pointerdown', handlePress);
    btn.addEventListener('pointerup', handleRelease);
    btn.addEventListener('pointercancel', handleRelease);
    btn.addEventListener('pointerleave', handleRelease);
  });

  // Swipe Gestures on Canvas
  let touchStart = null;
  canvas.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 1) {
        touchStart = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      }
    },
    { passive: true }
  );

  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (!touchStart || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStart.x;
      const dy = e.touches[0].clientY - touchStart.y;
      if (Math.hypot(dx, dy) > 24) {
        if (Math.abs(dx) > Math.abs(dy)) {
          setDirection(dx > 0 ? 'RIGHT' : 'LEFT');
        } else {
          setDirection(dy > 0 ? 'DOWN' : 'UP');
        }
        touchStart = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      }
    },
    { passive: true }
  );

  canvas.addEventListener('touchend', () => {
    touchStart = null;
  });

  // Boot
  setupCanvasResolution();
  global.addEventListener('resize', setupCanvasResolution);
  initNewGame();
  global.requestAnimationFrame(gameLoop);
})(window);
