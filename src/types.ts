namespace BC {
  export const CELL = 32,
    COLS = 23,
    ROWS = 14,
    W = COLS * CELL,
    H = ROWS * CELL;
  export const DX = [0, 1, 0, -1],
    DY = [-1, 0, 1, 0];
  export type Dir = 0 | 1 | 2 | 3;
  export type Mode = "ready" | "playing" | "paused" | "cleared" | "won" | "lost";
  export type Terrain = "road" | "brick" | "steel" | "bush" | "water" | "ice" | "base";
  export type Model = "player" | "basic" | "scout" | "heavy";
  export type Supply = "shovel" | "bomb" | "freeze" | "star" | "shield";
  export type Sound = "fire" | "enemyFire" | "brick" | "steel" | "blast" | "power" | "alert" | "win" | "lose";
  export interface Point {
    x: number;
    y: number;
  }
  export interface Tile {
    kind: Terrain;
    mask: number;
  }
  export interface Tank extends Point {
    model: Model;
    dir: Dir;
    turret: number;
    speed: number;
    hp: number;
    fire: number;
    recoil: number;
    hit: number;
    track: number;
    carrier: boolean;
    goal: Point | null;
    blocked: number;
    aiTime: number;
  }
  export interface Bullet extends Point {
    dir: Dir;
    friendly: boolean;
    speed: number;
    piercing: boolean;
  }
  export interface Pickup extends Point {
    kind: Supply;
    ttl: number;
  }
  export interface Controls {
    dir: Dir | null;
    fire: boolean;
  }
  export const supplyNames: Record<Supply, Bilingual> = {
    shovel: ["基地加固", "Base fortified"],
    bomb: ["全域爆破", "Field cleared"],
    freeze: ["敌军冻结", "Enemies frozen"],
    star: ["火力升级", "Firepower up"],
    shield: ["护盾启动", "Shield active"],
  };
  export const symbols: Record<Supply, string> = {
    shovel: "▧",
    bomb: "✹",
    freeze: "❄",
    star: "★",
    shield: "◇",
  };
  export const center = (n: number) => n * CELL + CELL / 2;
  export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
  export function seeded(seed: number): () => number {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
}
