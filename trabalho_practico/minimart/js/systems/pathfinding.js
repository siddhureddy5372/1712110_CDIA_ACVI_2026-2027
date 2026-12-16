const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function findPath(map, start, goal) {
  const sx = Math.round(start.x);
  const sy = Math.round(start.y);
  const gx = Math.round(goal.x);
  const gy = Math.round(goal.y);
  if (!map.isWalkable(sx, sy) || !map.isWalkable(gx, gy)) return null;
  if (sx === gx && sy === gy) return [];

  const key = (x, y) => y * map.width + x;
  const queue = [[sx, sy]];
  const prev = new Map([[key(sx, sy), null]]);

  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      const nextKey = key(nx, ny);
      if (prev.has(nextKey) || !map.isWalkable(nx, ny)) continue;
      prev.set(nextKey, [x, y]);
      if (nx === gx && ny === gy) {
        const path = [];
        let cx = nx;
        let cy = ny;
        while (cx !== sx || cy !== sy) {
          path.push({ x: cx, y: cy });
          const parent = prev.get(key(cx, cy));
          cx = parent[0];
          cy = parent[1];
        }
        path.reverse();
        return path;
      }
      queue.push([nx, ny]);
    }
  }

  return null;
}

export function standTiles(map, fixture) {
  const seen = new Set();
  const tiles = [];
  for (const tile of fixture.tiles) {
    for (const [dx, dy] of DIRS) {
      const x = tile.x + dx;
      const y = tile.y + dy;
      const id = `${x},${y}`;
      if (seen.has(id) || !map.isWalkable(x, y)) continue;
      seen.add(id);
      tiles.push({ x, y });
    }
  }
  return tiles;
}

export function closestTile(tiles, from) {
  let best = null;
  let bestDistance = Infinity;
  for (const tile of tiles) {
    const distance = Math.abs(tile.x - from.x) + Math.abs(tile.y - from.y);
    if (distance < bestDistance) {
      best = tile;
      bestDistance = distance;
    }
  }
  return best;
}
