(function (global) {
  'use strict';

  const COLS = 19;
  const ROWS = 21;
  const TILE_SIZE = 30;
  const TUNNEL_ROW = 9;

  // Legend:
  // '#' = wall
  // '.' = pellet (10 pts)
  // 'o' = power pellet (50 pts)
  // ' ' = walkable empty space (corridor / tunnel / ghost house)
  // '-' = ghost house gate
  // '_' = non-walkable exterior void
  // 'P' = Pac-Man spawn
  const MAZE_TEMPLATE = [
    '###################',
    '#........#........#',
    '#o##.###.#.###.##o#',
    '#.................#',
    '#.##.#.#####.#.##.#',
    '#....#...#...#....#',
    '####.### # ###.####',
    '___#.#       #.#___',
    '####.# ##-## #.####',
    '       #   #       ',
    '####.# ##### #.####',
    '___#.#       #.#___',
    '####.# ##### #.####',
    '#........#........#',
    '#.##.###.#.###.##.#',
    '#o.#.....P.....#.o#',
    '##.#.#.#####.#.#.##',
    '#....#...#...#....#',
    '#.######.#.######.#',
    '#.................#',
    '###################',
  ];

  const DIRS = {
    NONE: { x: 0, y: 0, name: 'NONE', angle: 0 },
    UP: { x: 0, y: -1, name: 'UP', angle: -Math.PI / 2 },
    DOWN: { x: 0, y: 1, name: 'DOWN', angle: Math.PI / 2 },
    LEFT: { x: -1, y: 0, name: 'LEFT', angle: Math.PI },
    RIGHT: { x: 1, y: 0, name: 'RIGHT', angle: 0 },
  };

  function createMazeState() {
    const grid = [];
    let totalPellets = 0;
    let pacmanSpawn = { x: 9, y: 15 };

    for (let r = 0; r < ROWS; r++) {
      const row = [];
      const line = MAZE_TEMPLATE[r];
      for (let c = 0; c < COLS; c++) {
        const ch = line[c];
        if (ch === 'P') {
          pacmanSpawn = { x: c, y: r };
          row.push(' ');
        } else {
          if (ch === '.' || ch === 'o') {
            totalPellets++;
          }
          row.push(ch);
        }
      }
      grid.push(row);
    }

    return {
      grid,
      totalPellets,
      remainingPellets: totalPellets,
      pacmanSpawn,
    };
  }

  function getTile(grid, col, row) {
    if (row < 0 || row >= ROWS) return '#';
    if (col < 0 || col >= COLS) {
      return row === TUNNEL_ROW ? ' ' : '#';
    }
    return grid[row][col];
  }

  function isWallTile(ch) {
    return ch === '#' || ch === '_';
  }

  function isWalkableForPacman(grid, col, row) {
    const tile = getTile(grid, col, row);
    return tile !== '#' && tile !== '_' && tile !== '-';
  }

  function isWalkableForGhost(grid, col, row, allowGate) {
    const tile = getTile(grid, col, row);
    if (tile === '#' || tile === '_') return false;
    if (tile === '-' && !allowGate) return false;
    return true;
  }

  global.PacManMaze = {
    COLS,
    ROWS,
    TILE_SIZE,
    TUNNEL_ROW,
    DIRS,
    MAZE_TEMPLATE,
    createMazeState,
    getTile,
    isWallTile,
    isWalkableForPacman,
    isWalkableForGhost,
  };
})(window);
