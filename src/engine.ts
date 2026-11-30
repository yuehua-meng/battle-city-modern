namespace BC {
  export const BASE_MAX_HP = 100;
  const BASE_HIT_DAMAGE = 2;
  export const PLAYER_MAX_HP = 5;
  const specs: Record<Model, [number, number]> = {
    player: [88, PLAYER_MAX_HP],
    basic: [40, 1],
    scout: [67, 1],
    heavy: [29, 3],
  };
  function tank(model: Model, x: number, y: number, dir: Dir): Tank {
    return {
      model,
      x: center(x),
      y: center(y),
      dir,
      turret: (dir * Math.PI) / 2,
      speed: specs[model][0],
      hp: specs[model][1],
      fire: 1,
      recoil: 0,
      hit: 0,
      track: 0,
      carrier: false,
      goal: null,
      blocked: 0,
      aiTime: 0,
    };
  }
  export class Engine {
    level = 0;
    mode: Mode = "ready";
    tiles: Tile[] = [];
    player = tank("player", 9, 13, 0);
    enemies: Tank[] = [];
    shots: Bullet[] = [];
    drops: Pickup[] = [];
    fx = new Effects();
    score = 0;
    lives = 3;
    baseHp = BASE_MAX_HP;
    power = 1;
    shield = 0;
    freeze = 0;
    fort = 0;
    warning = 0;
    total = 12;
    spawned = 0;
    spawnTimer = 0;
    nextDrop = 10;
    dropIndex = 0;
    transition = 0;
    elapsed = 0;
    failedBase = false;
    private fortBackup: Tile[] = [];
    private vx = 0;
    private vy = 0;
    private dust = 0;
    private spawnPoint = 0;
    constructor(public audio: Synth) {
      this.load(0);
    }
    get remaining() {
      return this.total - this.spawned + this.enemies.length;
    }
    load(level: number, carry = false) {
      this.level = clamp(Math.floor(level), 0, 2);
      this.tiles = makeMap(this.level);
      this.baseHp = BASE_MAX_HP;
      this.mode = "ready";
      if (!carry) {
        this.score = 0;
        this.lives = 3;
        this.power = 1;
      }
      this.player = tank("player", 9, 13, 0);
      this.player.fire = 0;
      this.total = 12 + this.level * 2;
      this.spawned = 0;
      this.enemies = [];
      this.shots = [];
      this.drops = [];
      this.fx = new Effects();
      this.shield =
        this.freeze =
        this.fort =
        this.warning =
        this.transition =
        this.vx =
        this.vy =
        this.dust =
        this.elapsed =
          0;
      this.nextDrop = 10;
      this.dropIndex = this.level;
      this.failedBase = false;
      this.spawnPoint = 0;
      // Staged units occupy the areas shown on the deployment screen.
      for (const [i, x] of [2, 11, 20].entries())
        this.enemies.push(tank((["basic", "heavy", "scout"] as Model[])[i], x, 0, 2));
      this.spawned = this.enemies.length;
      this.enemies[1].carrier = true;
      this.spawnTimer = 2;
    }
    start() {
      if (this.mode === "ready") {
        this.mode = "playing";
        this.shield = 3;
        this.audio.play("power");
      }
    }
    advance() {
      if (this.mode === "cleared") {
        this.load(this.level + 1, true);
        this.start();
      }
    }
    pause() {
      if (this.mode === "playing") this.mode = "paused";
      else if (this.mode === "paused") this.mode = "playing";
    }
    private free(t: Tank, x: number, y: number, units = true) {
      const r = 10.5;
      const halfCell = CELL / 2;
      for (let row = Math.floor((y - r) / halfCell); row <= Math.floor((y + r) / halfCell); row++) {
        for (let col = Math.floor((x - r) / halfCell); col <= Math.floor((x + r) / halfCell); col++) {
          if (solidAt(this.tiles, (col + 0.5) * halfCell, (row + 0.5) * halfCell, true)) return false;
        }
      }
      if (!units) return true;
      return ![this.player, ...this.enemies].some(
        (o) => o !== t && Math.abs(o.x - x) < 21 && Math.abs(o.y - y) < 21,
      );
    }
    private drivePlayer(input: Controls, dt: number) {
      const p = this.player,
        d = input.dir;
      const ice = this.tiles[Math.floor(p.y / CELL) * COLS + Math.floor(p.x / CELL)].kind === "ice";
      if (d !== null) p.dir = d;
      const factor = ice ? 1 - Math.exp(-dt * (d === null ? 2.8 : 5.8)) : 1;
      this.vx += ((d === null ? 0 : DX[d] * p.speed) - this.vx) * factor;
      this.vy += ((d === null ? 0 : DY[d] * p.speed) - this.vy) * factor;
      const ox = p.x,
        oy = p.y;
      for (const [dx, dy] of [
        [this.vx * dt, 0],
        [0, this.vy * dt],
      ]) {
        if (Math.abs(dx) + Math.abs(dy) < 0.001) continue;
        if (this.free(p, p.x + dx, p.y + dy)) {
          p.x += dx;
          p.y += dy;
          continue;
        }
        // Align the perpendicular axis only when the adjacent lane actually opens.
        const horizontal = dx !== 0,
          offset = horizontal ? center(Math.floor(p.y / CELL)) - p.y : center(Math.floor(p.x / CELL)) - p.x;
        if (Math.abs(offset) > 0.1 && Math.abs(offset) <= 12) {
          const align = Math.sign(offset) * Math.min(Math.abs(offset), p.speed * dt);
          const ax = horizontal ? 0 : align,
            ay = horizontal ? align : 0;
          if (
            this.free(p, p.x + dx + (horizontal ? 0 : offset), p.y + dy + (horizontal ? offset : 0)) &&
            this.free(p, p.x + ax, p.y + ay)
          ) {
            p.x += ax;
            p.y += ay;
          }
        }
      }
      const distance = Math.hypot(p.x - ox, p.y - oy);
      p.track += distance;
      this.dust += distance;
      if (this.dust > 8) {
        this.dust = 0;
        this.fx.burst(p.x - DX[p.dir] * 8, p.y - DY[p.dir] * 8, "#9c9b73", 2, 10, "smoke");
      }
      if (input.fire && p.fire <= 0) this.shoot(p);
    }
    private shoot(t: Tank) {
      const friendly = t === this.player,
        d = t.dir;
      const x = t.x + DX[d] * 10,
        y = t.y + DY[d] * 10;
      this.shots.push({
        x,
        y,
        dir: d,
        friendly,
        speed: friendly ? 220 + this.power * 34 : 148 + this.level * 8,
        piercing: friendly && this.power === 3,
      });
      t.turret = (d * Math.PI) / 2;
      t.recoil = 1;
      t.fire = friendly
        ? [0, 0.38, 0.27, 0.18][this.power]
        : (t.model === "heavy" ? 1.25 : 1.65) + Math.random() * 0.7;
      this.fx.burst(x + DX[d] * 5, y + DY[d] * 5, friendly ? "#eaff8e" : "#ffb466", 5, 38);
      this.audio.play(friendly ? "fire" : "enemyFire");
    }
    private spawn() {
      if (this.spawned >= this.total || this.enemies.length >= 4 + this.level) return;
      for (let i = 0; i < 3; i++) {
        const x = [1, 11, 21][this.spawnPoint++ % 3],
          model: Model = (["basic", "scout", "basic", "heavy"] as Model[])[this.spawned % 4];
        const t = tank(model, x, 0, 2);
        if (!this.free(t, t.x, t.y)) continue;
        t.carrier = this.spawned % 4 === 1;
        this.enemies.push(t);
        this.spawned++;
        this.fx.ring(t.x, t.y, 20, "#ef9468");
        break;
      }
    }
    // Search open lanes from the current cell. The best reachable cell can also
    // be a firing position along an intact wall protecting the destination.
    private route(t: Tank, target: Point): Point | null {
      const sx = Math.floor(t.x / CELL),
        sy = Math.floor(t.y / CELL),
        tx = Math.floor(target.x / CELL),
        ty = Math.floor(target.y / CELL);
      const start = sy * COLS + sx,
        first = new Int16Array(COLS * ROWS).fill(-1),
        queue = [start];
      first[start] = start;
      const order = Math.floor(Math.random() * 4);
      let best = start,
        dist = Math.abs(tx - sx) + Math.abs(ty - sy);
      for (let k = 0; k < queue.length; k++) {
        const cur = queue[k],
          cx = cur % COLS,
          cy = Math.floor(cur / COLS);
        const delta = Math.abs(cx - tx) + Math.abs(cy - ty);
        if (delta < dist) {
          dist = delta;
          best = cur;
          if (!dist) break;
        }
        for (let j = 0; j < 4; j++) {
          const d = (j + order) % 4,
            x = cx + DX[d],
            y = cy + DY[d],
            idx = y * COLS + x;
          if (
            x < 0 ||
            x >= COLS ||
            y < 0 ||
            y >= ROWS ||
            first[idx] !== -1 ||
            !this.free(t, center(x), center(y), false)
          )
            continue;
          if (
            cur === start &&
            this.enemies.some(
              (e) => e !== t && Math.abs(e.x - center(x)) < 22 && Math.abs(e.y - center(y)) < 22,
            )
          )
            continue;
          first[idx] = cur === start ? idx : first[cur];
          queue.push(idx);
        }
      }
      if (best === start) return null;
      const n = first[best];
      return { x: center(n % COLS), y: center(Math.floor(n / COLS)) };
    }
    private think(t: Tank, dt: number) {
      const home = { x: center(base.x), y: center(base.y) };
      const target =
        t.model === "scout" || Math.hypot(this.player.x - t.x, this.player.y - t.y) < 115
          ? this.player
          : home;
      t.aiTime -= dt;
      if (!t.goal && t.aiTime <= 0) {
        t.goal = this.route(t, target);
        t.aiTime = 0.18;
      }
      const towards = (x: number, y: number): Dir =>
        Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0;
      if (t.goal) {
        const dx = t.goal.x - t.x,
          dy = t.goal.y - t.y;
        if (Math.abs(dx) + Math.abs(dy) < 0.01) t.goal = null;
        else {
          const d = towards(dx, dy),
            step = Math.min(t.speed * dt, Math.max(Math.abs(dx), Math.abs(dy)));
          const nx = t.x + DX[d] * step,
            ny = t.y + DY[d] * step;
          t.dir = d;
          if (this.free(t, nx, ny)) {
            t.x = nx;
            t.y = ny;
            t.track += step;
            t.blocked = 0;
          } else if ((t.blocked += dt) > 0.35) {
            // Return to the lane center before choosing around another unit.
            const cx = center(Math.floor(t.x / CELL)),
              cy = center(Math.floor(t.y / CELL));
            t.goal = Math.hypot(cx - t.x, cy - t.y) > 1 ? { x: cx, y: cy } : null;
            t.blocked = 0;
          }
        }
      } else {
        t.dir = towards(target.x - t.x, target.y - t.y);
      }
      if (t.fire <= 0) {
        const dx = target.x - t.x,
          dy = target.y - t.y;
        if (Math.abs(dx) < 10 || Math.abs(dy) < 10) t.dir = towards(dx, dy);
        this.shoot(t);
      }
    }
    private destroy(t: Tank, drop = true) {
      const i = this.enemies.indexOf(t);
      if (i < 0) return;
      this.enemies.splice(i, 1);
      const points = t.model === "heavy" ? 300 : t.model === "scout" ? 150 : 100;
      this.score += points;
      this.fx.explosion(t.x, t.y);
      this.fx.text(t.x, t.y - 13, "+" + points);
      this.audio.play("blast");
      if (t.carrier && drop) this.supply();
    }
    private supply() {
      // Flood-fill from the player so a timed pickup is always reachable.
      const start = Math.floor(this.player.y / CELL) * COLS + Math.floor(this.player.x / CELL),
        q = [start],
        seen = new Set(q);
      for (let i = 0; i < q.length; i++) {
        const x = q[i] % COLS,
          y = Math.floor(q[i] / COLS);
        for (let d = 0; d < 4; d++) {
          const nx = x + DX[d],
            ny = y + DY[d],
            n = ny * COLS + nx;
          if (
            nx < 0 ||
            nx >= COLS ||
            ny < 0 ||
            ny >= ROWS ||
            seen.has(n) ||
            !this.free(this.player, center(nx), center(ny), false)
          )
            continue;
          seen.add(n);
          q.push(n);
        }
      }
      let candidates = q.filter(
        (n) =>
          Math.floor(n / COLS) > 3 &&
          this.tiles[n].kind === "road" &&
          !this.drops.some((p) => Math.floor(p.y / CELL) * COLS + Math.floor(p.x / CELL) === n),
      );
      if (!candidates.length) candidates = [start];
      const n = candidates[Math.floor(Math.random() * candidates.length)];
      const kind = (["star", "shovel", "freeze", "bomb", "shield"] as Supply[])[this.dropIndex++ % 5];
      this.drops.push({ x: center(n % COLS), y: center(Math.floor(n / COLS)), kind, ttl: 20 });
    }
    private collect(kind: Supply) {
      this.audio.play("power");
      this.fx.text(this.player.x, this.player.y - 13, supplyNames[kind]);
      switch (kind) {
        case "bomb":
          this.fx.ring(this.player.x, this.player.y, W, "#fff394", 1);
          for (const t of [...this.enemies]) this.destroy(t, false);
          this.fx.shake = 5;
          break;
        case "freeze":
          this.freeze = 6;
          break;
        case "shield":
          this.shield = 8;
          break;
        case "star":
          this.power = Math.min(3, this.power + 1);
          break;
        case "shovel":
          if (this.fort <= 0) this.fortBackup = fortCells.map(([x, y]) => ({ ...this.tiles[y * COLS + x] }));
          this.fort = 12;
          fortCells.forEach(([x, y]) => (this.tiles[y * COLS + x] = { kind: "steel", mask: 15 }));
          this.clearFortOccupants();
          break;
      }
    }
    private clearFortOccupants() {
      for (const t of [this.player, ...this.enemies]) {
        if (this.free(t, t.x, t.y, false)) continue;
        let closest: Point | null = null,
          dist = Infinity;
        for (let n = 0; n < this.tiles.length; n++) {
          const x = center(n % COLS),
            y = center(Math.floor(n / COLS)),
            d = Math.hypot(t.x - x, t.y - y);
          if (d < dist && this.free(t, x, y)) {
            closest = { x, y };
            dist = d;
          }
        }
        if (closest) {
          Object.assign(t, closest);
          t.goal = null;
        }
      }
    }
    private hitPlayer() {
      if (this.shield > 0) {
        this.fx.ring(this.player.x, this.player.y, 20, "#b8faff");
        return;
      }
      this.player.hp--;
      if (this.player.hp > 0) {
        this.player.hit = 0.22;
        this.fx.text(this.player.x, this.player.y - 15, ["装甲 −1", "Armor −1"], "#ffbf83");
        this.audio.play("steel");
        return;
      }
      this.fx.explosion(this.player.x, this.player.y);
      this.audio.play("blast");
      this.lives--;
      if (this.lives <= 0) {
        this.end(false);
        return;
      }
      this.player = tank("player", 9, 13, 0);
      this.vx = this.vy = 0;
      this.player.fire = 0.25;
      this.shield = 3;
      this.clearFortOccupants();
      if (!this.free(this.player, this.player.x, this.player.y)) {
        for (let n = this.tiles.length - 1; n >= 0; n--) {
          const x = center(n % COLS),
            y = center(Math.floor(n / COLS));
          if (this.free(this.player, x, y)) {
            this.player.x = x;
            this.player.y = y;
            break;
          }
        }
      }
    }
    private end(baseHit: boolean) {
      this.failedBase = baseHit;
      this.mode = "lost";
      this.audio.play("lose");
    }
    private trace(s: Bullet, dt: number) {
      const distance = s.speed * dt,
        steps = Math.ceil(distance / 3);
      for (let i = 0; i < steps; i++) {
        s.x += (DX[s.dir] * distance) / steps;
        s.y += (DY[s.dir] * distance) / steps;
        if (s.x < 0 || s.x >= W || s.y < 0 || s.y >= H) return false;
        const ix = Math.floor(s.x / CELL),
          iy = Math.floor(s.y / CELL),
          tile = this.tiles[iy * COLS + ix];
        if (!s.friendly && iy >= 11 && Math.abs(ix - base.x) <= 2 && this.warning <= 0) {
          this.warning = 2;
          this.audio.play("alert");
        }
        if (tile.kind === "base") {
          if (!s.friendly) {
            this.baseHp = Math.max(0, this.baseHp - BASE_HIT_DAMAGE);
            if (this.baseHp === 0) {
              this.fx.explosion(s.x, s.y);
              this.end(true);
            } else {
              this.fx.burst(s.x, s.y, "#ffc775", 8, 65);
              this.fx.text(center(base.x), center(base.y) - 12, "−" + BASE_HIT_DAMAGE, "#ffc775");
              this.audio.play("steel");
            }
          }
          return false;
        }
        if (solidAt(this.tiles, s.x, s.y, false)) {
          if (tile.kind === "brick") {
            tile.mask &= ~quadrant(s.x, s.y);
            if (!tile.mask) tile.kind = "road";
            this.fx.burst(s.x, s.y, "#cf8560", 12, 60, "chip");
            this.audio.play("brick");
          } else {
            if (s.piercing) {
              tile.kind = "road";
              this.fx.burst(s.x, s.y, "#a8b7ad", 14, 70, "chip");
            }
            this.fx.burst(s.x, s.y, "#fff2a4", 10, 110);
            this.audio.play("steel");
          }
          return false;
        }
        const hit = (t: Tank) => Math.abs(s.x - t.x) < 12 && Math.abs(s.y - t.y) < 12;
        if (s.friendly) {
          const t = this.enemies.find(hit);
          if (t) {
            t.hp--;
            t.hit = 0.22;
            if (t.hp <= 0) this.destroy(t);
            else {
              this.fx.text(t.x, t.y - 12, "−1", "#ffbf83");
              this.audio.play("steel");
            }
            return false;
          }
        } else if (hit(this.player)) {
          this.hitPlayer();
          return false;
        }
      }
      return true;
    }
    step(dt: number, input: Controls) {
      if (this.mode === "cleared") {
        if ((this.transition -= dt) <= 0) this.advance();
        return;
      }
      if (this.mode !== "playing") return;
      this.elapsed += dt;
      this.fx.step(dt);
      this.shield = Math.max(0, this.shield - dt);
      this.freeze = Math.max(0, this.freeze - dt);
      this.warning = Math.max(0, this.warning - dt);
      if (this.fort > 0 && (this.fort -= dt) <= 0) {
        this.fort = 0;
        fortCells.forEach(([x, y], i) => (this.tiles[y * COLS + x] = this.fortBackup[i]));
        this.clearFortOccupants();
      }
      for (const t of [this.player, ...this.enemies]) {
        t.fire -= dt;
        t.recoil = Math.max(0, t.recoil - 7 * dt);
        t.hit = Math.max(0, t.hit - dt);
        const diff = (t.dir * Math.PI) / 2 - t.turret;
        t.turret += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 19);
      }
      this.drivePlayer(input, dt);
      if (this.freeze <= 0) {
        if ((this.spawnTimer -= dt) <= 0) {
          this.spawn();
          this.spawnTimer = 2.1;
        }
        for (const t of this.enemies) this.think(t, dt);
      }
      const live: Bullet[] = [];
      for (const s of this.shots) {
        if (this.trace(s, dt)) live.push(s);
        if (this.mode !== "playing") break;
      }
      this.shots = live;
      if (this.mode !== "playing") return;
      if ((this.nextDrop -= dt) <= 0) {
        this.supply();
        this.nextDrop = 14;
      }
      this.drops = this.drops.filter((p) => {
        if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < 20) {
          this.collect(p.kind);
          return false;
        }
        return (p.ttl -= dt) > 0;
      });
      if (this.remaining === 0) {
        this.mode = this.level === 2 ? "won" : "cleared";
        this.transition = 2.6;
        this.audio.play("win");
      }
    }
  }
}
