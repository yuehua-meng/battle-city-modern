namespace BC {
  export const sectors: Bilingual[] = [
    ["边境前哨", "Frontier Outpost"],
    ["冻土走廊", "Frozen Corridor"],
    ["熔铁防线", "Ironworks Defense Line"],
  ];
  export const base = { x: 11, y: 13 };
  export const fortCells = [
    [10, 12],
    [11, 12],
    [12, 12],
    [10, 13],
    [12, 13],
  ];
  type Patch = [Terrain, number, number, number, number];
  const designs: Patch[][] = [
    [
      ["bush", 0, 1, 3, 3],
      ["brick", 4, 1, 2, 3],
      ["steel", 8, 1, 2, 1],
      ["brick", 13, 1, 1, 3],
      ["brick", 16, 1, 3, 1],
      ["bush", 20, 2, 3, 3],
      ["brick", 1, 5, 3, 1],
      ["steel", 6, 4, 2, 2],
      ["bush", 9, 3, 2, 2],
      ["brick", 15, 4, 2, 2],
      ["steel", 19, 5, 2, 1],
      ["water", 0, 8, 3, 2],
      ["water", 2, 7, 3, 2],
      ["water", 4, 7, 2, 1],
      ["brick", 7, 7, 2, 2],
      ["steel", 12, 6, 2, 1],
      ["bush", 14, 8, 3, 2],
      ["brick", 18, 7, 1, 3],
      ["brick", 20, 8, 3, 1],
      ["steel", 2, 11, 2, 1],
      ["bush", 4, 11, 2, 3],
      ["brick", 6, 10, 2, 1],
      ["brick", 14, 11, 3, 1],
      ["steel", 19, 11, 2, 2],
      ["bush", 21, 12, 2, 2],
    ],
    [
      ["ice", 0, 2, 7, 2],
      ["ice", 8, 4, 7, 2],
      ["ice", 16, 8, 7, 2],
      ["water", 4, 5, 2, 5],
      ["water", 17, 2, 2, 4],
      ["steel", 2, 1, 2, 1],
      ["brick", 7, 1, 1, 3],
      ["bush", 12, 1, 3, 2],
      ["brick", 20, 2, 2, 2],
      ["brick", 1, 6, 2, 2],
      ["brick", 8, 7, 3, 1],
      ["steel", 13, 7, 2, 2],
      ["bush", 19, 6, 3, 1],
      ["ice", 5, 11, 4, 2],
      ["bush", 0, 10, 3, 3],
      ["brick", 7, 9, 1, 2],
      ["brick", 11, 10, 2, 1],
      ["steel", 16, 11, 2, 2],
      ["brick", 20, 11, 2, 1],
    ],
    [
      ["steel", 2, 1, 2, 2],
      ["brick", 5, 2, 4, 1],
      ["steel", 14, 1, 1, 3],
      ["brick", 17, 2, 4, 1],
      ["bush", 0, 4, 3, 2],
      ["brick", 4, 4, 1, 4],
      ["steel", 7, 5, 2, 1],
      ["water", 10, 3, 2, 3],
      ["brick", 15, 5, 3, 1],
      ["steel", 20, 4, 2, 3],
      ["brick", 1, 8, 2, 2],
      ["water", 6, 8, 2, 3],
      ["brick", 9, 8, 4, 1],
      ["bush", 14, 7, 2, 3],
      ["brick", 18, 8, 3, 2],
      ["steel", 2, 11, 3, 1],
      ["bush", 8, 11, 2, 1],
      ["brick", 13, 11, 3, 1],
      ["steel", 18, 11, 1, 2],
      ["bush", 21, 11, 2, 3],
    ],
  ];
  export function makeMap(level: number): Tile[] {
    const tiles: Tile[] = Array.from({ length: ROWS * COLS }, () => ({ kind: "road", mask: 0 }));
    const put = (x: number, y: number, kind: Terrain) => (tiles[y * COLS + x] = { kind, mask: 15 });
    for (const [type, x, y, w, h] of designs[level])
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(i, j, type);
    fortCells.forEach(([x, y]) => put(x, y, "brick"));
    put(base.x, base.y, "base");
    return tiles;
  }
  export function solidAt(tiles: Tile[], x: number, y: number, tanks: boolean): boolean {
    if (x < 0 || y < 0 || x >= W || y >= H) return true;
    const tile = tiles[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)];
    if (tile.kind === "brick") return !!(tile.mask & quadrant(x, y));
    return tile.kind === "steel" || tile.kind === "base" || (tanks && tile.kind === "water");
  }
  export function quadrant(x: number, y: number) {
    return 1 << ((x % CELL >= CELL / 2 ? 1 : 0) + (y % CELL >= CELL / 2 ? 2 : 0));
  }
}
