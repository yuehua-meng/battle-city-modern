namespace BC {
  type Ctx = CanvasRenderingContext2D;
  function polygon(c: Ctx, points: number[], fill: string, edge?: string) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = 0.65;
      c.stroke();
    }
  }
  function rect(c: Ctx, x: number, y: number, w: number, h: number, fill: string) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  }
  function line(c: Ctx, x: number, y: number, xx: number, yy: number, color: string, width = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(xx, yy);
    c.stroke();
  }
  function disc(c: Ctx, x: number, y: number, r: number, fill: string) {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function circle(c: Ctx, x: number, y: number, r: number, stroke: string, width = 1) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
  }
  function glow(c: Ctx, x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function layer(w: number, h: number) {
    const el = document.createElement("canvas");
    el.width = w;
    el.height = h;
    return el;
  }
  export class Renderer {
    private c: Ctx;
    private rc: Ctx;
    private floor = layer(W, H);
    private terrain = layer(W * 2, H * 2);
    private key = "";
    private groundLevel = -1;
    private reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    constructor(
      private canvas: HTMLCanvasElement,
      private radar: HTMLCanvasElement,
    ) {
      this.c = canvas.getContext("2d", { alpha: false })!;
      this.rc = radar.getContext("2d")!;
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      for (const el of [this.canvas, this.radar]) {
        const box = el.getBoundingClientRect(),
          w = Math.max(1, Math.round(box.width * dpr)),
          h = Math.max(1, Math.round(box.height * dpr));
        if (w !== el.width || h !== el.height) {
          el.width = w;
          el.height = h;
        }
      }
    }
    private ground(level: number) {
      const c = this.floor.getContext("2d")!,
        r = seeded(428 + level * 26);
      const data = c.createImageData(W, H),
        tint = [
          [47, 51, 44],
          [43, 54, 57],
          [54, 48, 41],
        ][level];
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const n =
              (r() - 0.5) * 17 + Math.sin(x * 0.021 + Math.sin(y * 0.04)) * 2.5 + Math.sin(y * 0.05) * 1.5,
            i = (y * W + x) * 4;
          for (let k = 0; k < 3; k++) data.data[i + k] = tint[k] + n;
          data.data[i + 3] = 255;
        }
      c.putImageData(data, 0, 0);
      for (let j = 0; j < ROWS; j++)
        for (let i = 0; i < COLS; i++) {
          const x = i * CELL,
            y = j * CELL;
          rect(c, x, y, CELL, CELL, r() > 0.5 ? "#84968009" : "#00000009");
          line(c, x, y, x + 32, y, "#141a1780");
          line(c, x, y, x, y + 32, "#141a1780");
          line(c, x + 1, y + 1, x + 7, y + 1, "#c3cbb42c");
          rect(c, x + 2, y + 2, 1, 1, "#a6af9870");
          if (r() < 0.12) {
            let px = x + r() * 28,
              py = y + r() * 20;
            for (let k = 0; k < 4; k++) {
              const nx = px + r() * 6 - 2,
                ny = py + r() * 6;
              line(c, px, py, nx, ny, "#13181280", 0.8);
              px = nx;
              py = ny;
            }
          }
          if (r() < 0.065) {
            rect(c, x + 6, y + 12, 16, 8, "#161d19");
            for (let k = 0; k < 7; k++) line(c, x + 8 + k * 2, y + 13, x + 7 + k * 2, y + 18, "#545d4d", 0.8);
          }
        }
      // Faded route paint, expansion joints and service-road markings.
      for (const row of [3.5, 9.5])
        for (let x = 12; x < W; x += 27) {
          rect(c, x, row * CELL, 10, 1, "#c6bf8240");
          rect(c, x, row * CELL + 2, 7, 0.6, "#c6bf8225");
        }
      for (let y = 7; y < H; y += 17) {
        rect(c, 10.5 * CELL, y, 1, 6, "#b4b48a33");
        rect(c, 12.5 * CELL, y, 1, 6, "#b4b48a33");
      }
      for (const sx of [1, 11, 21]) {
        const x = center(sx),
          y = 10;
        for (let i = 0; i < 3; i++)
          polygon(
            c,
            [x - 8 + i * 6, y, x - 4 + i * 6, y, x - 7 + i * 6, y + 5, x - 11 + i * 6, y + 5],
            "#d19d535b",
          );
      }
      c.font = "bold 8px Consolas, monospace";
      c.fillStyle = "#d4d5ad59";
      c.fillText("SEC / 0" + (level + 1), 8, H - 7);
    }
    private bricks(c: Ctx, x: number, y: number, mask: number, r: () => number) {
      for (let i = 0; i < 4; i++)
        if (mask & (1 << i)) {
          const bx = x + (i % 2) * 16,
            by = y + Math.floor(i / 2) * 16;
          rect(c, bx + 1.5, by + 2, 16, 16, "#0c100f8c");
          rect(c, bx, by, 16, 16, "#4b3930");
          for (let row = 0; row < 3; row++) {
            const cuts = row % 2 ? [0, 5, 16] : [0, 11, 16];
            for (let j = 0; j < 2; j++) {
              const xx = bx + cuts[j] + 0.55,
                yy = by + row * 5.3 + 0.45,
                w = cuts[j + 1] - cuts[j] - 1,
                h = 4.6,
                v = Math.floor(r() * 24);
              rect(c, xx, yy, w, h, "rgb(" + (133 + v) + "," + (79 + v * 0.66) + "," + (56 + v * 0.5) + ")");
              rect(c, xx, yy, w, 0.8, "#e0a081a3");
              rect(c, xx, yy + 0.7, 0.7, h - 1, "#d1926c96");
              rect(c, xx, yy + h - 1, w, 0.8, "#533b31");
              for (let n = 0; n < 4; n++)
                rect(
                  c,
                  xx + r() * w,
                  yy + 1 + r() * 2.7,
                  0.6 + r(),
                  0.5,
                  r() > 0.5 ? "#f0b79b69" : "#48362b85",
                );
            }
          }
        }
    }
    private steel(c: Ctx, x: number, y: number) {
      const g = c.createLinearGradient(x, y, x + 30, y + 32);
      g.addColorStop(0, "#7c8881");
      g.addColorStop(0.45, "#58645e");
      g.addColorStop(1, "#3f4b47");
      rect(c, x + 1, y + 2, 32, 32, "#10181490");
      rect(c, x, y, 32, 32, "#2d3833");
      c.fillStyle = g;
      c.fillRect(x + 1, y + 1, 30, 29);
      line(c, x + 1, y + 1, x + 30, y + 1, "#b7c1af");
      line(c, x + 1, y + 1, x + 1, y + 30, "#919d8b");
      rect(c, x + 5, y + 5, 22, 20, "#36403c");
      rect(c, x + 6, y + 6, 20, 18, "#515d55");
      for (let i = 0; i < 5; i++) {
        line(c, x + 8, y + 9 + i * 3, x + 24, y + 9 + i * 3, "#28342e", 1.5);
        line(c, x + 8, y + 10 + i * 3, x + 24, y + 10 + i * 3, "#929a876e", 0.8);
      }
      for (const xx of [3, 28])
        for (const yy of [3, 27]) {
          disc(c, x + xx, y + yy, 1.05, "#27302d");
          rect(c, x + xx - 0.5, y + yy - 0.7, 1, 0.55, "#c9cebc");
        }
      for (let i = 0; i < 3; i++)
        polygon(
          c,
          [x + 11 + i * 3, y + 27, x + 13 + i * 3, y + 27, x + 11 + i * 3, y + 30, x + 9 + i * 3, y + 30],
          "#c3a556",
        );
    }
    private leaves(c: Ctx, x: number, y: number, r: () => number) {
      const tones = ["#384a25", "#42552c", "#4d6032", "#556d36", "#627940", "#73884a", "#81904c"];
      for (let i = 0; i < 26; i++) {
        const xx = x + 2 + r() * 28,
          yy = y + 2 + r() * 28,
          sz = 3 + r() * 4;
        disc(c, xx + 1, yy + 2, sz * 0.93, "#151f15ae");
        for (let j = 0; j < 5; j++) {
          const a = j * 1.256 + r() * 0.6,
            vx = Math.cos(a) * sz,
            vy = Math.sin(a) * sz;
          polygon(
            c,
            [
              xx,
              yy,
              xx + vx * 0.5 - vy * 0.32,
              yy + vy * 0.5 + vx * 0.32,
              xx + vx,
              yy + vy,
              xx + vx * 0.5 + vy * 0.26,
              yy + vy * 0.5 - vx * 0.26,
            ],
            tones[Math.floor(r() * tones.length)],
          );
        }
        rect(c, xx - 0.5, yy - 1, 1.6, 0.9, "#9ca25a99");
      }
    }
    private rebuild(g: Engine) {
      const c = this.terrain.getContext("2d")!;
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.clearRect(0, 0, W, H);
      for (let i = 0; i < g.tiles.length; i++) {
        const tile = g.tiles[i],
          x = (i % COLS) * CELL,
          y = Math.floor(i / COLS) * CELL,
          r = seeded(i * 499 + 61);
        switch (tile.kind) {
          case "brick":
            this.bricks(c, x, y, tile.mask, r);
            break;
          case "steel":
            this.steel(c, x, y);
            break;
          case "water":
          case "ice": {
            const ice = tile.kind === "ice";
            rect(c, x, y, 32, 32, ice ? "#648b8d" : "#1e4c4d");
            for (let n = 0; n < 32; n++) {
              const xx = x + r() * 24,
                yy = y + r() * 30,
                w = r() * 8;
              line(
                c,
                xx,
                yy,
                xx + w,
                yy + (ice ? -w * 0.4 : 0),
                ice ? "#c2ebdf65" : n % 2 ? "#8cae8b45" : "#102e36a1",
                0.4 + r(),
              );
            }
            for (let d = 0; d < 4; d++) {
              const n = i + DX[d] + DY[d] * COLS;
              if (g.tiles[n]?.kind === tile.kind && !(d === 3 && x === 0) && !(d === 1 && x === W - 32))
                continue;
              if (d === 0 || d === 2)
                rect(c, x, y + (d === 2 ? 30 : 0), 32, 2, ice ? "#d6efe08a" : "#a0a780a1");
              else rect(c, x + (d === 1 ? 30 : 0), y, 2, 32, ice ? "#d6efe08a" : "#767d5c");
            }
            break;
          }
          case "bush":
            this.leaves(c, x, y, r);
            break;
        }
      }
    }
    private drawBase(g: Engine, t: number) {
      const c = this.c,
        x = center(base.x),
        y = center(base.y);
      c.save();
      c.translate(x, y);
      rect(c, -15, -15, 30, 30, "#171d16");
      rect(c, -13, -13, 26, 26, "#414331");
      rect(c, -11, -11, 22, 22, "#242a20");
      const gold = g.failedBase ? "#746c52" : "#e5c36a";
      glow(c, 0, 0, 23, g.warning > 0 ? "#ff7e4155" : "#efca6425");
      polygon(
        c,
        [-11, -5, -4, -2, 0, -5, 4, -2, 11, -5, 8, 1, 4, 3, 5, 6, 1, 4, 0, 9, -2, 4, -6, 6, -5, 3, -9, 1],
        gold,
      );
      for (const xx of [-12, 12]) for (const yy of [-12, 12]) disc(c, xx, yy, 1, gold);
      if (g.warning > 0) circle(c, 0, 0, 17 + Math.sin(t * 10) * 2, "#f89154", 1.5);
      c.restore();
    }
    private drawTank(t: Tank, time: number, frozen: boolean) {
      const c = this.c,
        player = t.model === "player",
        heavy = t.model === "heavy",
        scout = t.model === "scout";
      const paint =
        t.hit > 0
          ? "#eac6a1"
          : player
            ? "#b9cc66"
            : heavy
              ? t.hp === 1
                ? "#b96e56"
                : "#8e9691"
              : scout
                ? "#9a9e8b"
                : "#bb9770";
      const light = player ? "#e2ea9b" : heavy ? "#b3bcb1" : "#d9c4a2",
        accent = player ? "#def57b" : "#ff8c65";
      c.save();
      c.translate(t.x, t.y);
      disc(c, 2, 3, heavy ? 15 : 13, "#080d09a0");
      if (player) glow(c, 0, 0, 24, "#cff77521");
      c.save();
      c.rotate((t.dir * Math.PI) / 2);
      const width = heavy ? 14 : scout ? 10.8 : 12;
      for (const side of [-1, 1]) {
        const x = side < 0 ? -width : width - 5;
        rect(c, x - 1, -12, 6.3, 26, "#101510");
        rect(c, x, -12, 4.7, 24, "#424a3f");
        for (let i = 0; i < 8; i++) {
          const yy = -11 + ((i * 3 + t.track * 0.38) % 24);
          rect(c, x - 0.3, yy, 5.1, 1.4, "#818677");
          rect(c, x + 0.3, yy, 2, 0.6, "#b0b2a0");
        }
      }
      polygon(c, [-8, -10, -6, -13, 6, -13, 8, -9, 8, 10, 5, 12, -7, 12], paint, "#30392c");
      line(c, -7, -9, -7, 9, light, 1.3);
      rect(c, -6, 5, 12, 5, "#3b4635");
      for (let i = 0; i < 5; i++) rect(c, -5 + i * 2, 6, 1, 3, "#879078");
      rect(c, -8, -11, 3, 2, accent);
      rect(c, 5, -11, 3, 2, accent);
      c.restore();
      c.save();
      c.rotate(t.turret);
      c.translate(0, t.recoil * 2.5);
      rect(c, -2.6, -18, 5.2, 15, "#222b23");
      rect(c, -1.7, -18, 3.4, 13, paint);
      rect(c, -1.7, -18, 1, 13, light);
      rect(c, -2.7, -19, 5.4, 3.6, "#636e5d");
      rect(c, -2, -19, 4, 0.9, accent);
      polygon(c, [-7, -5, -3, -8, 4, -7, 7, -3, 6, 5, 2, 8, -5, 6, -7, 3], paint, "#324132");
      line(c, -6, -4, -3, -7, light, 1.3);
      disc(c, -0.4, 0.3, 4.5, "#56624e");
      disc(c, -0.8, -0.2, 3.4, paint);
      line(c, -3, -1, 1, -1, light, 0.8);
      rect(c, 3, 2, 1.5, 3, accent);
      if (t.recoil > 0.44) {
        glow(c, 0, -21, 15, "#ffdf6ea3");
        polygon(c, [-3, -19, -4, -23, -1, -22, 0, -30, 2, -23, 4, -24, 2, -19], "#fff4ac");
      }
      c.restore();
      if (!player) {
        const n = heavy ? 3 : 2;
        for (let i = 0; i < n; i++)
          rect(c, -n * 2.2 + i * 4.4, -18, 3.4, 1.8, heavy && i >= t.hp ? "#483d35" : accent);
        if (t.carrier && Math.sin(time * 5) > 0.15) circle(c, 0, 0, 16, "#ffc76d8a", 1);
      }
      if (frozen) circle(c, 0, 0, 15, "#aadfff", 1);
      c.restore();
    }
    render(g: Engine, time: number) {
      const c = this.c,
        t = this.reduce ? 0 : time;
      if (this.groundLevel !== g.level) {
        this.ground(g.level);
        this.groundLevel = g.level;
        this.key = "";
      }
      const key = g.tiles.map((v) => v.kind[0] + v.mask).join(",");
      if (key !== this.key) {
        this.rebuild(g);
        this.key = key;
      }
      c.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);
      c.save();
      c.drawImage(this.floor, 0, 0);
      if (g.fx.shake && !this.reduce && g.mode === "playing")
        c.translate((Math.random() - 0.5) * g.fx.shake, (Math.random() - 0.5) * g.fx.shake);
      c.drawImage(this.floor, 0, 0);
      c.drawImage(this.terrain, 0, 0, W, H);
      this.drawBase(g, t);
      for (let i = 0; i < g.tiles.length; i++) {
        if (g.tiles[i].kind === "water") {
          const x = (i % COLS) * CELL,
            y = Math.floor(i / COLS) * CELL;
          for (let j = 0; j < 3; j++) {
            const xx = x + 5 + j * 8 + Math.sin(t * 1.4 + i + j) * 3,
              yy = y + 5 + ((j * 7 + i) % 22);
            line(c, xx, yy, xx + 4, yy, "#a1d3c754", 0.8);
          }
        }
      }
      if (g.fort > 0 && g.fort < 3 && Math.sin(t * 12) > 0)
        for (const [x, y] of fortCells) rect(c, x * CELL, y * CELL, CELL, CELL, "#ffe58449");
      for (const p of g.drops) {
        if (p.ttl < 3 && Math.sin(t * 11) < -0.25) continue;
        const y = p.y + Math.sin(t * 3) * 1.5;
        glow(c, p.x, y, 21, "#ceef6c4d");
        rect(c, p.x - 9, y - 9, 18, 18, "#263422");
        c.strokeStyle = "#e7f478";
        c.lineWidth = 1;
        c.strokeRect(p.x - 9, y - 9, 18, 18);
        c.fillStyle = "#f1ff94";
        c.textAlign = "center";
        c.font = "bold 15px sans-serif";
        c.fillText(symbols[p.kind], p.x, y + 5);
      }
      if (g.lives > 0) this.drawTank(g.player, t, false);
      for (const e of g.enemies) this.drawTank(e, t, g.freeze > 0);
      if (g.shield > 0) {
        const p = g.player;
        circle(c, p.x, p.y, 17 + Math.sin(t * 5) * 1.2, "#9aebd6b0");
        glow(c, p.x, p.y, 20, "#aaffda20");
      }
      // Restore canopy above vehicles while retaining a silhouette underneath.
      for (const e of [g.player, ...g.enemies]) {
        const cx = Math.floor(e.x / CELL),
          cy = Math.floor(e.y / CELL);
        for (let y = Math.max(0, cy - 1); y <= Math.min(ROWS - 1, cy + 1); y++)
          for (let x = Math.max(0, cx - 1); x <= Math.min(COLS - 1, cx + 1); x++) {
            if (g.tiles[y * COLS + x].kind !== "bush") continue;
            c.globalAlpha = 0.79;
            c.drawImage(
              this.terrain,
              x * 64,
              y * 64,
              64,
              64,
              x * 32 + Math.sin(t * 1.7 + x) * 0.35,
              y * 32,
              32,
              32,
            );
            c.globalAlpha = 1;
          }
      }
      if (g.lives > 0 && this.tilesAtPlayer(g) !== "bush") {
        const p = g.player;
        rect(c, p.x - 8, p.y - 25, 16, 8, "#27321fd9");
        c.font = "bold 7px monospace";
        c.textAlign = "center";
        c.fillStyle = "#dbf79c";
        c.fillText("P1", p.x, p.y - 19);
      }
      for (const s of g.shots) {
        const dx = DX[s.dir],
          dy = DY[s.dir],
          color = s.friendly ? "#dfff7c" : "#ffad70";
        const trail = c.createLinearGradient(s.x - 11 * dx, s.y - 11 * dy, s.x, s.y);
        trail.addColorStop(0, "transparent");
        trail.addColorStop(1, color);
        c.strokeStyle = trail;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(s.x - 11 * dx, s.y - 11 * dy);
        c.lineTo(s.x, s.y);
        c.stroke();
        glow(c, s.x, s.y, 6, color + "88");
        disc(c, s.x, s.y, 1.8, "#fffbd6");
      }
      for (const p of g.fx.items) {
        const f = p.life / p.max;
        c.globalAlpha = Math.min(1, f * 1.8);
        switch (p.type) {
          case "ring":
            circle(c, p.x, p.y, Math.max(0.1, (1 - f) * p.size), p.color, 1 + f * 2);
            break;
          case "text":
            c.font = "bold 11px monospace";
            c.textAlign = "center";
            c.fillStyle = p.color;
            if (p.label) c.fillText(typeof p.label === "string" ? p.label : tr(...p.label), p.x, p.y);
            break;
          case "smoke":
            c.globalAlpha = f * 0.38;
            disc(c, p.x, p.y, p.size * (1.6 - f), p.color);
            break;
          case "chip":
            rect(c, p.x, p.y, p.size * f + 1, 2, p.color);
            break;
          case "flame":
            glow(c, p.x, p.y, p.size * (1.8 - f), "#ff6a21d9");
            glow(c, p.x, p.y, p.size * f, "#fff2ae");
            break;
          case "spark":
            line(c, p.x, p.y, p.x - p.vx * 0.035, p.y - p.vy * 0.035, p.color, f * 2);
            disc(c, p.x, p.y, Math.max(0.25, p.size * f * 0.6), p.color);
            break;
        }
      }
      c.globalAlpha = 1;
      c.restore();
      const vignette = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.57);
      vignette.addColorStop(0, "transparent");
      vignette.addColorStop(1, "#070e0a50");
      c.fillStyle = vignette;
      c.fillRect(0, 0, W, H);
      this.drawRadar(g, t);
    }
    private tilesAtPlayer(g: Engine) {
      return g.tiles[Math.floor(g.player.y / CELL) * COLS + Math.floor(g.player.x / CELL)].kind;
    }
    private drawRadar(g: Engine, t: number) {
      const c = this.rc,
        w = 224,
        h = 86;
      c.setTransform(this.radar.width / w, 0, 0, this.radar.height / h, 0, 0);
      rect(c, 0, 0, w, h, "#111c15");
      for (let i = 0; i < g.tiles.length; i++) {
        const tile = g.tiles[i];
        if (tile.kind !== "road")
          rect(
            c,
            ((i % COLS) * w) / COLS,
            (Math.floor(i / COLS) * h) / ROWS,
            w / COLS - 1,
            h / ROWS - 1,
            "#72906822",
          );
      }
      for (let x = 0; x < w; x += 12) line(c, x, 0, x, h, "#77986b25", 0.6);
      for (let y = 0; y < h; y += 12) line(c, 0, y, w, y, "#77986b25", 0.6);
      for (const r of [17, 34, 51, 68]) circle(c, w / 2, h / 2, r, "#9dba773d", 0.6);
      line(c, w / 2, 0, w / 2, h, "#91af7148", 0.6);
      line(c, 0, h / 2, w, h / 2, "#91af7148", 0.6);
      const a = t * 0.68 - 0.9;
      c.beginPath();
      c.moveTo(w / 2, h / 2);
      c.arc(w / 2, h / 2, 125, a - 0.48, a);
      c.closePath();
      c.fillStyle = "#9acb6412";
      c.fill();
      line(c, w / 2, h / 2, w / 2 + Math.cos(a) * 125, h / 2 + Math.sin(a) * 125, "#b0dc8359", 0.8);
      const marker = (p: Point, color: string) => {
        const x = (p.x / W) * w,
          y = clamp((p.y / H) * h, 3, h - 3);
        glow(c, x, y, 5, color + "80");
        rect(c, x - 1.6, y - 1.6, 3.2, 3.2, color);
      };
      g.enemies.forEach((e) => marker(e, "#fa967a"));
      marker(g.player, "#d3f976");
      marker({ x: center(base.x), y: center(base.y) }, "#ebc169");
    }
  }
}
