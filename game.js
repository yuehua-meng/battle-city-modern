"use strict";
var BC;
(function (BC) {
    BC.CELL = 32, BC.COLS = 23, BC.ROWS = 14, BC.W = BC.COLS * BC.CELL, BC.H = BC.ROWS * BC.CELL;
    BC.DX = [0, 1, 0, -1], BC.DY = [-1, 0, 1, 0];
    BC.supplyNames = {
        shovel: ["基地加固", "Base fortified"],
        bomb: ["全域爆破", "Field cleared"],
        freeze: ["敌军冻结", "Enemies frozen"],
        star: ["火力升级", "Firepower up"],
        shield: ["护盾启动", "Shield active"],
    };
    BC.symbols = {
        shovel: "▧",
        bomb: "✹",
        freeze: "❄",
        star: "★",
        shield: "◇",
    };
    BC.center = (n) => n * BC.CELL + BC.CELL / 2;
    BC.clamp = (n, a, b) => Math.min(b, Math.max(a, n));
    function seeded(seed) {
        return () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        };
    }
    BC.seeded = seeded;
})(BC || (BC = {}));
var BC;
(function (BC) {
    BC.language = "zh-CN";
    const preferenceKey = "armor-arcade.language";
    function restoreLanguage() {
        try {
            BC.language = localStorage.getItem(preferenceKey) === "en" ? "en" : "zh-CN";
        }
        catch {
            BC.language = "zh-CN";
        }
    }
    BC.restoreLanguage = restoreLanguage;
    function chooseLanguage(next) {
        BC.language = next;
        try {
            localStorage.setItem(preferenceKey, next);
        }
        catch {
            // The selection still works for this visit when storage is unavailable.
        }
    }
    BC.chooseLanguage = chooseLanguage;
    function tr(chinese, english) {
        return BC.language === "en" ? english : chinese;
    }
    BC.tr = tr;
    // Keep the original Chinese markup as the default and fallback copy.
    function bindStaticTranslations(root) {
        const updates = [];
        const nodes = root.querySelectorAll("[data-en], [data-en-label], [data-en-title]");
        for (const node of Array.from(nodes)) {
            if (node.dataset.en !== undefined) {
                const chinese = node.textContent || "";
                const english = node.dataset.en;
                updates.push(() => { node.textContent = tr(chinese, english); });
            }
            for (const [dataKey, attribute] of [["enLabel", "aria-label"], ["enTitle", "title"]]) {
                const english = node.dataset[dataKey];
                if (english === undefined)
                    continue;
                const chinese = node.getAttribute(attribute) || "";
                updates.push(() => node.setAttribute(attribute, tr(chinese, english)));
            }
        }
        return () => {
            root.documentElement.lang = BC.language;
            updates.forEach(update => update());
        };
    }
    BC.bindStaticTranslations = bindStaticTranslations;
})(BC || (BC = {}));
var BC;
(function (BC) {
    class Synth {
        constructor() {
            this.ctx = null;
            this.master = null;
            this.noise = null;
            this.muted = false;
        }
        unlock() {
            try {
                if (!this.ctx) {
                    this.ctx = new AudioContext();
                    this.master = this.ctx.createGain();
                    this.master.gain.value = this.muted ? 0 : 0.24;
                    this.master.connect(this.ctx.destination);
                    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.6, this.ctx.sampleRate);
                    const data = this.noise.getChannelData(0);
                    for (let i = 0; i < data.length; i++)
                        data[i] = Math.random() * 2 - 1;
                }
                if (this.ctx.state === "suspended")
                    void this.ctx.resume().catch(() => { });
            }
            catch {
                /* The game also runs on devices without audio output. */
            }
        }
        toggle() {
            this.muted = !this.muted;
            if (this.ctx && this.master)
                this.master.gain.setTargetAtTime(this.muted ? 0 : 0.24, this.ctx.currentTime, 0.01);
        }
        play(id) {
            const ctx = this.ctx, master = this.master;
            if (!ctx || !master || this.muted || ctx.state !== "running")
                return;
            const tone = (start, end, seconds, type, volume, delay = 0) => {
                const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
                o.type = type;
                o.frequency.setValueAtTime(start, t);
                o.frequency.exponentialRampToValueAtTime(end, t + seconds);
                g.gain.setValueAtTime(0.001, t);
                g.gain.exponentialRampToValueAtTime(volume, t + 0.006);
                g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
                o.connect(g);
                g.connect(master);
                o.start(t);
                o.stop(t + seconds + 0.01);
                o.onended = () => {
                    o.disconnect();
                    g.disconnect();
                };
            };
            const hiss = (seconds, hz, volume) => {
                const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
                s.buffer = this.noise;
                f.frequency.value = hz;
                g.gain.setValueAtTime(volume, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
                s.connect(f);
                f.connect(g);
                g.connect(master);
                s.start();
                s.stop(t + seconds);
                s.onended = () => {
                    s.disconnect();
                    f.disconnect();
                    g.disconnect();
                };
            };
            switch (id) {
                case "fire":
                    tone(180, 39, 0.16, "sawtooth", 0.48);
                    hiss(0.1, 1800, 0.44);
                    break;
                case "enemyFire":
                    tone(105, 43, 0.08, "triangle", 0.24);
                    break;
                case "brick":
                    hiss(0.13, 1150, 0.58);
                    break;
                case "steel":
                    tone(1460, 510, 0.19, "triangle", 0.48);
                    hiss(0.05, 4500, 0.35);
                    break;
                case "blast":
                    tone(115, 25, 0.43, "sine", 0.85);
                    hiss(0.5, 1250, 0.95);
                    break;
                case "power":
                case "win":
                case "lose": {
                    const notes = id === "lose" ? [294, 233, 147, 73] : id === "win" ? [392, 494, 587, 784] : [523, 659, 880];
                    notes.forEach((n, i) => tone(n, n * 0.99, 0.22, "triangle", 0.58, i * 0.095));
                    break;
                }
                case "alert":
                    tone(460, 265, 0.22, "square", 0.15);
                    break;
            }
        }
    }
    BC.Synth = Synth;
})(BC || (BC = {}));
var BC;
(function (BC) {
    BC.sectors = [
        ["边境前哨", "Frontier Outpost"],
        ["冻土走廊", "Frozen Corridor"],
        ["熔铁防线", "Ironworks Defense Line"],
    ];
    BC.base = { x: 11, y: 13 };
    BC.fortCells = [
        [10, 12],
        [11, 12],
        [12, 12],
        [10, 13],
        [12, 13],
    ];
    const designs = [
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
    function makeMap(level) {
        const tiles = Array.from({ length: BC.ROWS * BC.COLS }, () => ({ kind: "road", mask: 0 }));
        const put = (x, y, kind) => (tiles[y * BC.COLS + x] = { kind, mask: 15 });
        for (const [type, x, y, w, h] of designs[level])
            for (let j = y; j < y + h; j++)
                for (let i = x; i < x + w; i++)
                    put(i, j, type);
        BC.fortCells.forEach(([x, y]) => put(x, y, "brick"));
        put(BC.base.x, BC.base.y, "base");
        return tiles;
    }
    BC.makeMap = makeMap;
    function solidAt(tiles, x, y, tanks) {
        if (x < 0 || y < 0 || x >= BC.W || y >= BC.H)
            return true;
        const tile = tiles[Math.floor(y / BC.CELL) * BC.COLS + Math.floor(x / BC.CELL)];
        if (tile.kind === "brick")
            return !!(tile.mask & quadrant(x, y));
        return tile.kind === "steel" || tile.kind === "base" || (tanks && tile.kind === "water");
    }
    BC.solidAt = solidAt;
    function quadrant(x, y) {
        return 1 << ((x % BC.CELL >= BC.CELL / 2 ? 1 : 0) + (y % BC.CELL >= BC.CELL / 2 ? 2 : 0));
    }
    BC.quadrant = quadrant;
})(BC || (BC = {}));
var BC;
(function (BC) {
    class Effects {
        constructor() {
            this.items = [];
            this.shake = 0;
        }
        burst(x, y, color, count, speed, type = "spark") {
            for (let i = 0; i < count; i++) {
                const a = Math.random() * Math.PI * 2, v = (0.25 + Math.random() * 0.75) * speed;
                const life = (type === "smoke" ? 0.65 : 0.28) + Math.random() * 0.38;
                this.items.push({
                    x,
                    y,
                    vx: Math.cos(a) * v,
                    vy: Math.sin(a) * v,
                    life,
                    max: life,
                    size: 2 + Math.random() * (type === "smoke" ? 6 : 2),
                    color,
                    type,
                });
            }
            if (this.items.length > 560)
                this.items.splice(0, this.items.length - 560);
        }
        ring(x, y, size, color, life = 0.45) {
            this.items.push({ x, y, vx: 0, vy: 0, life, max: life, size, color, type: "ring" });
        }
        explosion(x, y) {
            this.burst(x, y, "#54584e", 11, 32, "smoke");
            this.ring(x, y, 42, "#ffbb6a");
            for (let i = 0; i < 5; i++) {
                const angle = i * Math.PI * 0.4, life = 0.2 + i * 0.025;
                this.items.push({
                    x: x + Math.cos(angle) * 4,
                    y: y + Math.sin(angle) * 4,
                    vx: Math.cos(angle) * 14,
                    vy: Math.sin(angle) * 14,
                    life,
                    max: life,
                    size: 13 + i,
                    color: "#ff973c",
                    type: "flame",
                });
            }
            this.burst(x, y, "#ff702e", 18, 87);
            this.burst(x, y, "#ffe79a", 12, 115);
            this.shake = Math.max(this.shake, 3.5);
        }
        text(x, y, label, color = "#dcff78") {
            this.items.push({ x, y, vx: 0, vy: -18, life: 1, max: 1, size: 12, color, type: "text", label });
        }
        step(dt) {
            this.shake = Math.max(0, this.shake - 12 * dt);
            for (const p of this.items) {
                p.life -= dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.vx *= 1 - dt * 2;
                if (p.type !== "text")
                    p.vy *= 1 - dt * 2;
            }
            this.items = this.items.filter((p) => p.life > 0);
        }
    }
    BC.Effects = Effects;
})(BC || (BC = {}));
var BC;
(function (BC) {
    BC.BASE_MAX_HP = 100;
    const BASE_HIT_DAMAGE = 2;
    BC.PLAYER_MAX_HP = 5;
    const specs = {
        player: [88, BC.PLAYER_MAX_HP],
        basic: [40, 1],
        scout: [67, 1],
        heavy: [29, 3],
    };
    function tank(model, x, y, dir) {
        return {
            model,
            x: BC.center(x),
            y: BC.center(y),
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
    class Engine {
        constructor(audio) {
            this.audio = audio;
            this.level = 0;
            this.mode = "ready";
            this.tiles = [];
            this.player = tank("player", 9, 13, 0);
            this.enemies = [];
            this.shots = [];
            this.drops = [];
            this.fx = new BC.Effects();
            this.score = 0;
            this.lives = 3;
            this.baseHp = BC.BASE_MAX_HP;
            this.power = 1;
            this.shield = 0;
            this.freeze = 0;
            this.fort = 0;
            this.warning = 0;
            this.total = 12;
            this.spawned = 0;
            this.spawnTimer = 0;
            this.nextDrop = 10;
            this.dropIndex = 0;
            this.transition = 0;
            this.elapsed = 0;
            this.failedBase = false;
            this.fortBackup = [];
            this.vx = 0;
            this.vy = 0;
            this.dust = 0;
            this.spawnPoint = 0;
            this.load(0);
        }
        get remaining() {
            return this.total - this.spawned + this.enemies.length;
        }
        load(level, carry = false) {
            this.level = BC.clamp(Math.floor(level), 0, 2);
            this.tiles = BC.makeMap(this.level);
            this.baseHp = BC.BASE_MAX_HP;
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
            this.fx = new BC.Effects();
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
                this.enemies.push(tank(["basic", "heavy", "scout"][i], x, 0, 2));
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
            if (this.mode === "playing")
                this.mode = "paused";
            else if (this.mode === "paused")
                this.mode = "playing";
        }
        free(t, x, y, units = true) {
            const r = 10.5;
            const halfCell = BC.CELL / 2;
            for (let row = Math.floor((y - r) / halfCell); row <= Math.floor((y + r) / halfCell); row++) {
                for (let col = Math.floor((x - r) / halfCell); col <= Math.floor((x + r) / halfCell); col++) {
                    if (BC.solidAt(this.tiles, (col + 0.5) * halfCell, (row + 0.5) * halfCell, true))
                        return false;
                }
            }
            if (!units)
                return true;
            return ![this.player, ...this.enemies].some((o) => o !== t && Math.abs(o.x - x) < 21 && Math.abs(o.y - y) < 21);
        }
        drivePlayer(input, dt) {
            const p = this.player, d = input.dir;
            const ice = this.tiles[Math.floor(p.y / BC.CELL) * BC.COLS + Math.floor(p.x / BC.CELL)].kind === "ice";
            if (d !== null)
                p.dir = d;
            const factor = ice ? 1 - Math.exp(-dt * (d === null ? 2.8 : 5.8)) : 1;
            this.vx += ((d === null ? 0 : BC.DX[d] * p.speed) - this.vx) * factor;
            this.vy += ((d === null ? 0 : BC.DY[d] * p.speed) - this.vy) * factor;
            const ox = p.x, oy = p.y;
            for (const [dx, dy] of [
                [this.vx * dt, 0],
                [0, this.vy * dt],
            ]) {
                if (Math.abs(dx) + Math.abs(dy) < 0.001)
                    continue;
                if (this.free(p, p.x + dx, p.y + dy)) {
                    p.x += dx;
                    p.y += dy;
                    continue;
                }
                // Align the perpendicular axis only when the adjacent lane actually opens.
                const horizontal = dx !== 0, offset = horizontal ? BC.center(Math.floor(p.y / BC.CELL)) - p.y : BC.center(Math.floor(p.x / BC.CELL)) - p.x;
                if (Math.abs(offset) > 0.1 && Math.abs(offset) <= 12) {
                    const align = Math.sign(offset) * Math.min(Math.abs(offset), p.speed * dt);
                    const ax = horizontal ? 0 : align, ay = horizontal ? align : 0;
                    if (this.free(p, p.x + dx + (horizontal ? 0 : offset), p.y + dy + (horizontal ? offset : 0)) &&
                        this.free(p, p.x + ax, p.y + ay)) {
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
                this.fx.burst(p.x - BC.DX[p.dir] * 8, p.y - BC.DY[p.dir] * 8, "#9c9b73", 2, 10, "smoke");
            }
            if (input.fire && p.fire <= 0)
                this.shoot(p);
        }
        shoot(t) {
            const friendly = t === this.player, d = t.dir;
            const x = t.x + BC.DX[d] * 10, y = t.y + BC.DY[d] * 10;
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
            this.fx.burst(x + BC.DX[d] * 5, y + BC.DY[d] * 5, friendly ? "#eaff8e" : "#ffb466", 5, 38);
            this.audio.play(friendly ? "fire" : "enemyFire");
        }
        spawn() {
            if (this.spawned >= this.total || this.enemies.length >= 4 + this.level)
                return;
            for (let i = 0; i < 3; i++) {
                const x = [1, 11, 21][this.spawnPoint++ % 3], model = ["basic", "scout", "basic", "heavy"][this.spawned % 4];
                const t = tank(model, x, 0, 2);
                if (!this.free(t, t.x, t.y))
                    continue;
                t.carrier = this.spawned % 4 === 1;
                this.enemies.push(t);
                this.spawned++;
                this.fx.ring(t.x, t.y, 20, "#ef9468");
                break;
            }
        }
        // Search open lanes from the current cell. The best reachable cell can also
        // be a firing position along an intact wall protecting the destination.
        route(t, target) {
            const sx = Math.floor(t.x / BC.CELL), sy = Math.floor(t.y / BC.CELL), tx = Math.floor(target.x / BC.CELL), ty = Math.floor(target.y / BC.CELL);
            const start = sy * BC.COLS + sx, first = new Int16Array(BC.COLS * BC.ROWS).fill(-1), queue = [start];
            first[start] = start;
            const order = Math.floor(Math.random() * 4);
            let best = start, dist = Math.abs(tx - sx) + Math.abs(ty - sy);
            for (let k = 0; k < queue.length; k++) {
                const cur = queue[k], cx = cur % BC.COLS, cy = Math.floor(cur / BC.COLS);
                const delta = Math.abs(cx - tx) + Math.abs(cy - ty);
                if (delta < dist) {
                    dist = delta;
                    best = cur;
                    if (!dist)
                        break;
                }
                for (let j = 0; j < 4; j++) {
                    const d = (j + order) % 4, x = cx + BC.DX[d], y = cy + BC.DY[d], idx = y * BC.COLS + x;
                    if (x < 0 ||
                        x >= BC.COLS ||
                        y < 0 ||
                        y >= BC.ROWS ||
                        first[idx] !== -1 ||
                        !this.free(t, BC.center(x), BC.center(y), false))
                        continue;
                    if (cur === start &&
                        this.enemies.some((e) => e !== t && Math.abs(e.x - BC.center(x)) < 22 && Math.abs(e.y - BC.center(y)) < 22))
                        continue;
                    first[idx] = cur === start ? idx : first[cur];
                    queue.push(idx);
                }
            }
            if (best === start)
                return null;
            const n = first[best];
            return { x: BC.center(n % BC.COLS), y: BC.center(Math.floor(n / BC.COLS)) };
        }
        think(t, dt) {
            const home = { x: BC.center(BC.base.x), y: BC.center(BC.base.y) };
            const target = t.model === "scout" || Math.hypot(this.player.x - t.x, this.player.y - t.y) < 115
                ? this.player
                : home;
            t.aiTime -= dt;
            if (!t.goal && t.aiTime <= 0) {
                t.goal = this.route(t, target);
                t.aiTime = 0.18;
            }
            const towards = (x, y) => Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0;
            if (t.goal) {
                const dx = t.goal.x - t.x, dy = t.goal.y - t.y;
                if (Math.abs(dx) + Math.abs(dy) < 0.01)
                    t.goal = null;
                else {
                    const d = towards(dx, dy), step = Math.min(t.speed * dt, Math.max(Math.abs(dx), Math.abs(dy)));
                    const nx = t.x + BC.DX[d] * step, ny = t.y + BC.DY[d] * step;
                    t.dir = d;
                    if (this.free(t, nx, ny)) {
                        t.x = nx;
                        t.y = ny;
                        t.track += step;
                        t.blocked = 0;
                    }
                    else if ((t.blocked += dt) > 0.35) {
                        // Return to the lane center before choosing around another unit.
                        const cx = BC.center(Math.floor(t.x / BC.CELL)), cy = BC.center(Math.floor(t.y / BC.CELL));
                        t.goal = Math.hypot(cx - t.x, cy - t.y) > 1 ? { x: cx, y: cy } : null;
                        t.blocked = 0;
                    }
                }
            }
            else {
                t.dir = towards(target.x - t.x, target.y - t.y);
            }
            if (t.fire <= 0) {
                const dx = target.x - t.x, dy = target.y - t.y;
                if (Math.abs(dx) < 10 || Math.abs(dy) < 10)
                    t.dir = towards(dx, dy);
                this.shoot(t);
            }
        }
        destroy(t, drop = true) {
            const i = this.enemies.indexOf(t);
            if (i < 0)
                return;
            this.enemies.splice(i, 1);
            const points = t.model === "heavy" ? 300 : t.model === "scout" ? 150 : 100;
            this.score += points;
            this.fx.explosion(t.x, t.y);
            this.fx.text(t.x, t.y - 13, "+" + points);
            this.audio.play("blast");
            if (t.carrier && drop)
                this.supply();
        }
        supply() {
            // Flood-fill from the player so a timed pickup is always reachable.
            const start = Math.floor(this.player.y / BC.CELL) * BC.COLS + Math.floor(this.player.x / BC.CELL), q = [start], seen = new Set(q);
            for (let i = 0; i < q.length; i++) {
                const x = q[i] % BC.COLS, y = Math.floor(q[i] / BC.COLS);
                for (let d = 0; d < 4; d++) {
                    const nx = x + BC.DX[d], ny = y + BC.DY[d], n = ny * BC.COLS + nx;
                    if (nx < 0 ||
                        nx >= BC.COLS ||
                        ny < 0 ||
                        ny >= BC.ROWS ||
                        seen.has(n) ||
                        !this.free(this.player, BC.center(nx), BC.center(ny), false))
                        continue;
                    seen.add(n);
                    q.push(n);
                }
            }
            let candidates = q.filter((n) => Math.floor(n / BC.COLS) > 3 &&
                this.tiles[n].kind === "road" &&
                !this.drops.some((p) => Math.floor(p.y / BC.CELL) * BC.COLS + Math.floor(p.x / BC.CELL) === n));
            if (!candidates.length)
                candidates = [start];
            const n = candidates[Math.floor(Math.random() * candidates.length)];
            const kind = ["star", "shovel", "freeze", "bomb", "shield"][this.dropIndex++ % 5];
            this.drops.push({ x: BC.center(n % BC.COLS), y: BC.center(Math.floor(n / BC.COLS)), kind, ttl: 20 });
        }
        collect(kind) {
            this.audio.play("power");
            this.fx.text(this.player.x, this.player.y - 13, BC.supplyNames[kind]);
            switch (kind) {
                case "bomb":
                    this.fx.ring(this.player.x, this.player.y, BC.W, "#fff394", 1);
                    for (const t of [...this.enemies])
                        this.destroy(t, false);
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
                    if (this.fort <= 0)
                        this.fortBackup = BC.fortCells.map(([x, y]) => ({ ...this.tiles[y * BC.COLS + x] }));
                    this.fort = 12;
                    BC.fortCells.forEach(([x, y]) => (this.tiles[y * BC.COLS + x] = { kind: "steel", mask: 15 }));
                    this.clearFortOccupants();
                    break;
            }
        }
        clearFortOccupants() {
            for (const t of [this.player, ...this.enemies]) {
                if (this.free(t, t.x, t.y, false))
                    continue;
                let closest = null, dist = Infinity;
                for (let n = 0; n < this.tiles.length; n++) {
                    const x = BC.center(n % BC.COLS), y = BC.center(Math.floor(n / BC.COLS)), d = Math.hypot(t.x - x, t.y - y);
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
        hitPlayer() {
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
                    const x = BC.center(n % BC.COLS), y = BC.center(Math.floor(n / BC.COLS));
                    if (this.free(this.player, x, y)) {
                        this.player.x = x;
                        this.player.y = y;
                        break;
                    }
                }
            }
        }
        end(baseHit) {
            this.failedBase = baseHit;
            this.mode = "lost";
            this.audio.play("lose");
        }
        trace(s, dt) {
            const distance = s.speed * dt, steps = Math.ceil(distance / 3);
            for (let i = 0; i < steps; i++) {
                s.x += (BC.DX[s.dir] * distance) / steps;
                s.y += (BC.DY[s.dir] * distance) / steps;
                if (s.x < 0 || s.x >= BC.W || s.y < 0 || s.y >= BC.H)
                    return false;
                const ix = Math.floor(s.x / BC.CELL), iy = Math.floor(s.y / BC.CELL), tile = this.tiles[iy * BC.COLS + ix];
                if (!s.friendly && iy >= 11 && Math.abs(ix - BC.base.x) <= 2 && this.warning <= 0) {
                    this.warning = 2;
                    this.audio.play("alert");
                }
                if (tile.kind === "base") {
                    if (!s.friendly) {
                        this.baseHp = Math.max(0, this.baseHp - BASE_HIT_DAMAGE);
                        if (this.baseHp === 0) {
                            this.fx.explosion(s.x, s.y);
                            this.end(true);
                        }
                        else {
                            this.fx.burst(s.x, s.y, "#ffc775", 8, 65);
                            this.fx.text(BC.center(BC.base.x), BC.center(BC.base.y) - 12, "−" + BASE_HIT_DAMAGE, "#ffc775");
                            this.audio.play("steel");
                        }
                    }
                    return false;
                }
                if (BC.solidAt(this.tiles, s.x, s.y, false)) {
                    if (tile.kind === "brick") {
                        tile.mask &= ~BC.quadrant(s.x, s.y);
                        if (!tile.mask)
                            tile.kind = "road";
                        this.fx.burst(s.x, s.y, "#cf8560", 12, 60, "chip");
                        this.audio.play("brick");
                    }
                    else {
                        if (s.piercing) {
                            tile.kind = "road";
                            this.fx.burst(s.x, s.y, "#a8b7ad", 14, 70, "chip");
                        }
                        this.fx.burst(s.x, s.y, "#fff2a4", 10, 110);
                        this.audio.play("steel");
                    }
                    return false;
                }
                const hit = (t) => Math.abs(s.x - t.x) < 12 && Math.abs(s.y - t.y) < 12;
                if (s.friendly) {
                    const t = this.enemies.find(hit);
                    if (t) {
                        t.hp--;
                        t.hit = 0.22;
                        if (t.hp <= 0)
                            this.destroy(t);
                        else {
                            this.fx.text(t.x, t.y - 12, "−1", "#ffbf83");
                            this.audio.play("steel");
                        }
                        return false;
                    }
                }
                else if (hit(this.player)) {
                    this.hitPlayer();
                    return false;
                }
            }
            return true;
        }
        step(dt, input) {
            if (this.mode === "cleared") {
                if ((this.transition -= dt) <= 0)
                    this.advance();
                return;
            }
            if (this.mode !== "playing")
                return;
            this.elapsed += dt;
            this.fx.step(dt);
            this.shield = Math.max(0, this.shield - dt);
            this.freeze = Math.max(0, this.freeze - dt);
            this.warning = Math.max(0, this.warning - dt);
            if (this.fort > 0 && (this.fort -= dt) <= 0) {
                this.fort = 0;
                BC.fortCells.forEach(([x, y], i) => (this.tiles[y * BC.COLS + x] = this.fortBackup[i]));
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
                for (const t of this.enemies)
                    this.think(t, dt);
            }
            const live = [];
            for (const s of this.shots) {
                if (this.trace(s, dt))
                    live.push(s);
                if (this.mode !== "playing")
                    break;
            }
            this.shots = live;
            if (this.mode !== "playing")
                return;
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
    BC.Engine = Engine;
})(BC || (BC = {}));
var BC;
(function (BC) {
    function polygon(c, points, fill, edge) {
        c.beginPath();
        c.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2)
            c.lineTo(points[i], points[i + 1]);
        c.closePath();
        c.fillStyle = fill;
        c.fill();
        if (edge) {
            c.strokeStyle = edge;
            c.lineWidth = 0.65;
            c.stroke();
        }
    }
    function rect(c, x, y, w, h, fill) {
        c.fillStyle = fill;
        c.fillRect(x, y, w, h);
    }
    function line(c, x, y, xx, yy, color, width = 1) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(xx, yy);
        c.stroke();
    }
    function disc(c, x, y, r, fill) {
        c.fillStyle = fill;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
    }
    function circle(c, x, y, r, stroke, width = 1) {
        c.lineWidth = width;
        c.strokeStyle = stroke;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.stroke();
    }
    function glow(c, x, y, r, color) {
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, "transparent");
        c.fillStyle = g;
        c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    function layer(w, h) {
        const el = document.createElement("canvas");
        el.width = w;
        el.height = h;
        return el;
    }
    class Renderer {
        constructor(canvas, radar) {
            this.canvas = canvas;
            this.radar = radar;
            this.floor = layer(BC.W, BC.H);
            this.terrain = layer(BC.W * 2, BC.H * 2);
            this.key = "";
            this.groundLevel = -1;
            this.reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
            this.c = canvas.getContext("2d", { alpha: false });
            this.rc = radar.getContext("2d");
        }
        resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 3);
            for (const el of [this.canvas, this.radar]) {
                const box = el.getBoundingClientRect(), w = Math.max(1, Math.round(box.width * dpr)), h = Math.max(1, Math.round(box.height * dpr));
                if (w !== el.width || h !== el.height) {
                    el.width = w;
                    el.height = h;
                }
            }
        }
        ground(level) {
            const c = this.floor.getContext("2d"), r = BC.seeded(428 + level * 26);
            const data = c.createImageData(BC.W, BC.H), tint = [
                [47, 51, 44],
                [43, 54, 57],
                [54, 48, 41],
            ][level];
            for (let y = 0; y < BC.H; y++)
                for (let x = 0; x < BC.W; x++) {
                    const n = (r() - 0.5) * 17 + Math.sin(x * 0.021 + Math.sin(y * 0.04)) * 2.5 + Math.sin(y * 0.05) * 1.5, i = (y * BC.W + x) * 4;
                    for (let k = 0; k < 3; k++)
                        data.data[i + k] = tint[k] + n;
                    data.data[i + 3] = 255;
                }
            c.putImageData(data, 0, 0);
            for (let j = 0; j < BC.ROWS; j++)
                for (let i = 0; i < BC.COLS; i++) {
                    const x = i * BC.CELL, y = j * BC.CELL;
                    rect(c, x, y, BC.CELL, BC.CELL, r() > 0.5 ? "#84968009" : "#00000009");
                    line(c, x, y, x + 32, y, "#141a1780");
                    line(c, x, y, x, y + 32, "#141a1780");
                    line(c, x + 1, y + 1, x + 7, y + 1, "#c3cbb42c");
                    rect(c, x + 2, y + 2, 1, 1, "#a6af9870");
                    if (r() < 0.12) {
                        let px = x + r() * 28, py = y + r() * 20;
                        for (let k = 0; k < 4; k++) {
                            const nx = px + r() * 6 - 2, ny = py + r() * 6;
                            line(c, px, py, nx, ny, "#13181280", 0.8);
                            px = nx;
                            py = ny;
                        }
                    }
                    if (r() < 0.065) {
                        rect(c, x + 6, y + 12, 16, 8, "#161d19");
                        for (let k = 0; k < 7; k++)
                            line(c, x + 8 + k * 2, y + 13, x + 7 + k * 2, y + 18, "#545d4d", 0.8);
                    }
                }
            // Faded route paint, expansion joints and service-road markings.
            for (const row of [3.5, 9.5])
                for (let x = 12; x < BC.W; x += 27) {
                    rect(c, x, row * BC.CELL, 10, 1, "#c6bf8240");
                    rect(c, x, row * BC.CELL + 2, 7, 0.6, "#c6bf8225");
                }
            for (let y = 7; y < BC.H; y += 17) {
                rect(c, 10.5 * BC.CELL, y, 1, 6, "#b4b48a33");
                rect(c, 12.5 * BC.CELL, y, 1, 6, "#b4b48a33");
            }
            for (const sx of [1, 11, 21]) {
                const x = BC.center(sx), y = 10;
                for (let i = 0; i < 3; i++)
                    polygon(c, [x - 8 + i * 6, y, x - 4 + i * 6, y, x - 7 + i * 6, y + 5, x - 11 + i * 6, y + 5], "#d19d535b");
            }
            c.font = "bold 8px Consolas, monospace";
            c.fillStyle = "#d4d5ad59";
            c.fillText("SEC / 0" + (level + 1), 8, BC.H - 7);
        }
        bricks(c, x, y, mask, r) {
            for (let i = 0; i < 4; i++)
                if (mask & (1 << i)) {
                    const bx = x + (i % 2) * 16, by = y + Math.floor(i / 2) * 16;
                    rect(c, bx + 1.5, by + 2, 16, 16, "#0c100f8c");
                    rect(c, bx, by, 16, 16, "#4b3930");
                    for (let row = 0; row < 3; row++) {
                        const cuts = row % 2 ? [0, 5, 16] : [0, 11, 16];
                        for (let j = 0; j < 2; j++) {
                            const xx = bx + cuts[j] + 0.55, yy = by + row * 5.3 + 0.45, w = cuts[j + 1] - cuts[j] - 1, h = 4.6, v = Math.floor(r() * 24);
                            rect(c, xx, yy, w, h, "rgb(" + (133 + v) + "," + (79 + v * 0.66) + "," + (56 + v * 0.5) + ")");
                            rect(c, xx, yy, w, 0.8, "#e0a081a3");
                            rect(c, xx, yy + 0.7, 0.7, h - 1, "#d1926c96");
                            rect(c, xx, yy + h - 1, w, 0.8, "#533b31");
                            for (let n = 0; n < 4; n++)
                                rect(c, xx + r() * w, yy + 1 + r() * 2.7, 0.6 + r(), 0.5, r() > 0.5 ? "#f0b79b69" : "#48362b85");
                        }
                    }
                }
        }
        steel(c, x, y) {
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
                polygon(c, [x + 11 + i * 3, y + 27, x + 13 + i * 3, y + 27, x + 11 + i * 3, y + 30, x + 9 + i * 3, y + 30], "#c3a556");
        }
        leaves(c, x, y, r) {
            const tones = ["#384a25", "#42552c", "#4d6032", "#556d36", "#627940", "#73884a", "#81904c"];
            for (let i = 0; i < 26; i++) {
                const xx = x + 2 + r() * 28, yy = y + 2 + r() * 28, sz = 3 + r() * 4;
                disc(c, xx + 1, yy + 2, sz * 0.93, "#151f15ae");
                for (let j = 0; j < 5; j++) {
                    const a = j * 1.256 + r() * 0.6, vx = Math.cos(a) * sz, vy = Math.sin(a) * sz;
                    polygon(c, [
                        xx,
                        yy,
                        xx + vx * 0.5 - vy * 0.32,
                        yy + vy * 0.5 + vx * 0.32,
                        xx + vx,
                        yy + vy,
                        xx + vx * 0.5 + vy * 0.26,
                        yy + vy * 0.5 - vx * 0.26,
                    ], tones[Math.floor(r() * tones.length)]);
                }
                rect(c, xx - 0.5, yy - 1, 1.6, 0.9, "#9ca25a99");
            }
        }
        rebuild(g) {
            const c = this.terrain.getContext("2d");
            c.setTransform(2, 0, 0, 2, 0, 0);
            c.clearRect(0, 0, BC.W, BC.H);
            for (let i = 0; i < g.tiles.length; i++) {
                const tile = g.tiles[i], x = (i % BC.COLS) * BC.CELL, y = Math.floor(i / BC.COLS) * BC.CELL, r = BC.seeded(i * 499 + 61);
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
                            const xx = x + r() * 24, yy = y + r() * 30, w = r() * 8;
                            line(c, xx, yy, xx + w, yy + (ice ? -w * 0.4 : 0), ice ? "#c2ebdf65" : n % 2 ? "#8cae8b45" : "#102e36a1", 0.4 + r());
                        }
                        for (let d = 0; d < 4; d++) {
                            const n = i + BC.DX[d] + BC.DY[d] * BC.COLS;
                            if (g.tiles[n]?.kind === tile.kind && !(d === 3 && x === 0) && !(d === 1 && x === BC.W - 32))
                                continue;
                            if (d === 0 || d === 2)
                                rect(c, x, y + (d === 2 ? 30 : 0), 32, 2, ice ? "#d6efe08a" : "#a0a780a1");
                            else
                                rect(c, x + (d === 1 ? 30 : 0), y, 2, 32, ice ? "#d6efe08a" : "#767d5c");
                        }
                        break;
                    }
                    case "bush":
                        this.leaves(c, x, y, r);
                        break;
                }
            }
        }
        drawBase(g, t) {
            const c = this.c, x = BC.center(BC.base.x), y = BC.center(BC.base.y);
            c.save();
            c.translate(x, y);
            rect(c, -15, -15, 30, 30, "#171d16");
            rect(c, -13, -13, 26, 26, "#414331");
            rect(c, -11, -11, 22, 22, "#242a20");
            const gold = g.failedBase ? "#746c52" : "#e5c36a";
            glow(c, 0, 0, 23, g.warning > 0 ? "#ff7e4155" : "#efca6425");
            polygon(c, [-11, -5, -4, -2, 0, -5, 4, -2, 11, -5, 8, 1, 4, 3, 5, 6, 1, 4, 0, 9, -2, 4, -6, 6, -5, 3, -9, 1], gold);
            for (const xx of [-12, 12])
                for (const yy of [-12, 12])
                    disc(c, xx, yy, 1, gold);
            if (g.warning > 0)
                circle(c, 0, 0, 17 + Math.sin(t * 10) * 2, "#f89154", 1.5);
            c.restore();
        }
        drawTank(t, time, frozen) {
            const c = this.c, player = t.model === "player", heavy = t.model === "heavy", scout = t.model === "scout";
            const paint = t.hit > 0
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
            const light = player ? "#e2ea9b" : heavy ? "#b3bcb1" : "#d9c4a2", accent = player ? "#def57b" : "#ff8c65";
            c.save();
            c.translate(t.x, t.y);
            disc(c, 2, 3, heavy ? 15 : 13, "#080d09a0");
            if (player)
                glow(c, 0, 0, 24, "#cff77521");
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
            for (let i = 0; i < 5; i++)
                rect(c, -5 + i * 2, 6, 1, 3, "#879078");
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
                if (t.carrier && Math.sin(time * 5) > 0.15)
                    circle(c, 0, 0, 16, "#ffc76d8a", 1);
            }
            if (frozen)
                circle(c, 0, 0, 15, "#aadfff", 1);
            c.restore();
        }
        render(g, time) {
            const c = this.c, t = this.reduce ? 0 : time;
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
            c.setTransform(this.canvas.width / BC.W, 0, 0, this.canvas.height / BC.H, 0, 0);
            c.save();
            c.drawImage(this.floor, 0, 0);
            if (g.fx.shake && !this.reduce && g.mode === "playing")
                c.translate((Math.random() - 0.5) * g.fx.shake, (Math.random() - 0.5) * g.fx.shake);
            c.drawImage(this.floor, 0, 0);
            c.drawImage(this.terrain, 0, 0, BC.W, BC.H);
            this.drawBase(g, t);
            for (let i = 0; i < g.tiles.length; i++) {
                if (g.tiles[i].kind === "water") {
                    const x = (i % BC.COLS) * BC.CELL, y = Math.floor(i / BC.COLS) * BC.CELL;
                    for (let j = 0; j < 3; j++) {
                        const xx = x + 5 + j * 8 + Math.sin(t * 1.4 + i + j) * 3, yy = y + 5 + ((j * 7 + i) % 22);
                        line(c, xx, yy, xx + 4, yy, "#a1d3c754", 0.8);
                    }
                }
            }
            if (g.fort > 0 && g.fort < 3 && Math.sin(t * 12) > 0)
                for (const [x, y] of BC.fortCells)
                    rect(c, x * BC.CELL, y * BC.CELL, BC.CELL, BC.CELL, "#ffe58449");
            for (const p of g.drops) {
                if (p.ttl < 3 && Math.sin(t * 11) < -0.25)
                    continue;
                const y = p.y + Math.sin(t * 3) * 1.5;
                glow(c, p.x, y, 21, "#ceef6c4d");
                rect(c, p.x - 9, y - 9, 18, 18, "#263422");
                c.strokeStyle = "#e7f478";
                c.lineWidth = 1;
                c.strokeRect(p.x - 9, y - 9, 18, 18);
                c.fillStyle = "#f1ff94";
                c.textAlign = "center";
                c.font = "bold 15px sans-serif";
                c.fillText(BC.symbols[p.kind], p.x, y + 5);
            }
            if (g.lives > 0)
                this.drawTank(g.player, t, false);
            for (const e of g.enemies)
                this.drawTank(e, t, g.freeze > 0);
            if (g.shield > 0) {
                const p = g.player;
                circle(c, p.x, p.y, 17 + Math.sin(t * 5) * 1.2, "#9aebd6b0");
                glow(c, p.x, p.y, 20, "#aaffda20");
            }
            // Restore canopy above vehicles while retaining a silhouette underneath.
            for (const e of [g.player, ...g.enemies]) {
                const cx = Math.floor(e.x / BC.CELL), cy = Math.floor(e.y / BC.CELL);
                for (let y = Math.max(0, cy - 1); y <= Math.min(BC.ROWS - 1, cy + 1); y++)
                    for (let x = Math.max(0, cx - 1); x <= Math.min(BC.COLS - 1, cx + 1); x++) {
                        if (g.tiles[y * BC.COLS + x].kind !== "bush")
                            continue;
                        c.globalAlpha = 0.79;
                        c.drawImage(this.terrain, x * 64, y * 64, 64, 64, x * 32 + Math.sin(t * 1.7 + x) * 0.35, y * 32, 32, 32);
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
                const dx = BC.DX[s.dir], dy = BC.DY[s.dir], color = s.friendly ? "#dfff7c" : "#ffad70";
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
                        if (p.label)
                            c.fillText(typeof p.label === "string" ? p.label : BC.tr(...p.label), p.x, p.y);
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
            const vignette = c.createRadialGradient(BC.W / 2, BC.H / 2, BC.H * 0.3, BC.W / 2, BC.H / 2, BC.W * 0.57);
            vignette.addColorStop(0, "transparent");
            vignette.addColorStop(1, "#070e0a50");
            c.fillStyle = vignette;
            c.fillRect(0, 0, BC.W, BC.H);
            this.drawRadar(g, t);
        }
        tilesAtPlayer(g) {
            return g.tiles[Math.floor(g.player.y / BC.CELL) * BC.COLS + Math.floor(g.player.x / BC.CELL)].kind;
        }
        drawRadar(g, t) {
            const c = this.rc, w = 224, h = 86;
            c.setTransform(this.radar.width / w, 0, 0, this.radar.height / h, 0, 0);
            rect(c, 0, 0, w, h, "#111c15");
            for (let i = 0; i < g.tiles.length; i++) {
                const tile = g.tiles[i];
                if (tile.kind !== "road")
                    rect(c, ((i % BC.COLS) * w) / BC.COLS, (Math.floor(i / BC.COLS) * h) / BC.ROWS, w / BC.COLS - 1, h / BC.ROWS - 1, "#72906822");
            }
            for (let x = 0; x < w; x += 12)
                line(c, x, 0, x, h, "#77986b25", 0.6);
            for (let y = 0; y < h; y += 12)
                line(c, 0, y, w, y, "#77986b25", 0.6);
            for (const r of [17, 34, 51, 68])
                circle(c, w / 2, h / 2, r, "#9dba773d", 0.6);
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
            const marker = (p, color) => {
                const x = (p.x / BC.W) * w, y = BC.clamp((p.y / BC.H) * h, 3, h - 3);
                glow(c, x, y, 5, color + "80");
                rect(c, x - 1.6, y - 1.6, 3.2, 3.2, color);
            };
            g.enemies.forEach((e) => marker(e, "#fa967a"));
            marker(g.player, "#d3f976");
            marker({ x: BC.center(BC.base.x), y: BC.center(BC.base.y) }, "#ebc169");
        }
    }
    BC.Renderer = Renderer;
})(BC || (BC = {}));
var BC;
(function (BC) {
    const paths = {
        tank: '<path fill="currentColor" stroke="none" d="M2 13h3l2-5h6l3 3h6v2h-7l2 2H3zm0 3h18l-2 4H5z"/><path stroke="#23301c" d="M6 18h9"/>',
        brand: '<path fill="currentColor" stroke="none" d="M0 14h4l3-6h7l3 3h8v3h-9l2 1H1zm1 2h21l-4 5H5z"/><path d="M8 6h6" />',
        unit: '<path fill="currentColor" stroke="none" d="M10 1h4v6h3v3h2V7h3v15h-4v-2H6v2H2V7h3v3h2V7h3z"/><path d="M9 12h6v5H9z" stroke="#242c23" stroke-width="1.5"/>',
        heart: '<path fill="currentColor" stroke="none" d="M12 21 3 12C-3 4 7-1 12 6c5-7 15-2 9 6z"/>',
        focus: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><path d="M12 7v10m-5-5h10"/>',
        layers: '<path d="m3 9 9-5 9 5-9 5zm0 5 9 5 9-5"/>',
        chevron: '<path d="m6 9 6 6 6-6"/>',
        pulse: '<path d="M2 13h5l3-8 4 15 3-8h5"/>',
        radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/>',
        target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
        trophy: '<path d="M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v3a4 4 0 0 0 5 4m9-7h4v3a4 4 0 0 1-5 4m-4 2v5m-4 2h8"/>',
        play: '<path fill="currentColor" stroke="none" d="m5 3 15 9-15 9z"/>',
        pause: '<path stroke-width="3.2" d="M8 5v14m8-14v14"/>',
        sound: '<path d="M3 9h4l5-4v14l-5-4H3zm12-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
        silent: '<path d="M3 9h4l5-4v14l-5-4H3zm13 0 6 6m0-6-6 6"/>',
        restart: '<path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/>',
        keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M7 16h10"/>',
    };
    function icon(name) {
        return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
            paths[name] +
            "</svg>");
    }
    document.addEventListener("DOMContentLoaded", initialize);
    function initialize() {
        document
            .querySelectorAll("[data-icon]")
            .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
        function el(id) {
            return document.getElementById(id);
        }
        function readBest() {
            try {
                const n = Number(localStorage.getItem("armor-arcade.best"));
                return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
            }
            catch {
                return 0;
            }
        }
        const audio = new BC.Synth(), game = new BC.Engine(audio), view = new BC.Renderer(el("battle"), el("radar"));
        const sector = el("sector"), manual = el("manual"), overlay = el("overlay");
        const pauseButton = el("pause"), muteButton = el("mute");
        const languageButton = el("language");
        const translatePage = BC.bindStaticTranslations(document);
        function refreshLanguage() {
            translatePage();
            languageButton.textContent = BC.tr("English", "中文");
            languageButton.lang = BC.tr("en", "zh-CN");
            Array.from(sector.options).forEach((option, index) => {
                option.textContent = String(index + 1).padStart(2, "0") + "　" + BC.tr(...BC.sectors[index]);
            });
            syncMute();
            sync(true);
        }
        languageButton.onclick = () => {
            BC.chooseLanguage(BC.language === "en" ? "zh-CN" : "en");
            refreshLanguage();
        };
        const keys = new Map(), held = new Set();
        let touchDir = null, touchFire = false, stickPointer = null, firePointer = null;
        const directions = {
            ArrowUp: 0,
            KeyW: 0,
            ArrowRight: 1,
            KeyD: 1,
            ArrowDown: 2,
            KeyS: 2,
            ArrowLeft: 3,
            KeyA: 3,
        };
        let best = readBest(), hudKey = "", screenKey = "", last = performance.now(), acc = 0, sceneTime = 0, resumeGuide = false, lastDpr = devicePixelRatio;
        function clearInput() {
            keys.clear();
            held.clear();
            touchDir = null;
            touchFire = false;
            stickPointer = firePointer = null;
            el("stick").firstElementChild.removeAttribute("style");
        }
        function clockReset() {
            acc = 0;
            last = performance.now();
            clearInput();
        }
        function start() {
            audio.unlock();
            game.start();
            clockReset();
            sync();
        }
        function restart() {
            audio.unlock();
            game.load(game.level);
            start();
        }
        function togglePause() {
            if (manual.open)
                return;
            audio.unlock();
            game.pause();
            clockReset();
            sync();
        }
        function toggleMute() {
            audio.unlock();
            audio.toggle();
            syncMute();
        }
        function syncMute() {
            muteButton.innerHTML = "<i>" + icon(audio.muted ? "silent" : "sound") + "</i>";
            muteButton.setAttribute("aria-pressed", String(audio.muted));
            const label = audio.muted ? BC.tr("开启声音", "Unmute") : BC.tr("静音", "Mute");
            muteButton.setAttribute("aria-label", label);
            muteButton.title = label + " (M)";
        }
        function act() {
            if (manual.open)
                return;
            audio.unlock();
            switch (game.mode) {
                case "ready":
                    start();
                    break;
                case "paused":
                    togglePause();
                    break;
                case "lost":
                    restart();
                    break;
                case "won":
                    game.load(0);
                    start();
                    break;
                case "cleared":
                    game.advance();
                    clockReset();
                    sync();
                    break;
            }
        }
        function sync(refreshText = false) {
            if (game.score > best) {
                best = game.score;
                try {
                    localStorage.setItem("armor-arcade.best", String(best));
                }
                catch { }
            }
            const shield = Math.ceil(game.shield), key = [game.score, best, game.lives, game.player.hp, game.baseHp, game.power, game.remaining, game.total, shield, game.level].join("/");
            if (refreshText || key !== hudKey) {
                const score = (v) => String(v).padStart(6, "0");
                el("score").textContent = score(game.score);
                el("best").textContent = score(best);
                el("enemyCount").textContent = String(game.remaining).padStart(2, "0");
                el("enemies").innerHTML = Array.from({ length: game.total }, (_, i) => '<span class="' + (i < game.remaining ? "" : "dead") + '">' + icon("unit") + "</span>").join("");
                el("lives").innerHTML = Array.from({ length: 3 }, (_, i) => '<span class="' + (i < game.lives ? "" : "dead") + '">' + icon("heart") + "</span>").join("");
                el("lives").setAttribute("aria-label", BC.tr(game.lives + " 条生命", "Lives: " + game.lives));
                el("baseHealth").textContent = Math.round(100 * game.baseHp / BC.BASE_MAX_HP) + "%";
                el("armorHealth").textContent = game.player.hp + "/" + BC.PLAYER_MAX_HP;
                el("power").textContent = "LV." + game.power;
                el("bars").innerHTML = [1, 2, 3]
                    .map((i) => '<i class="' + (i <= game.power ? "lit" : "") + '"></i>')
                    .join("");
                el("shield").textContent = shield ? BC.tr("生效", "Active") + " · " + shield + "s" : BC.tr("待机", "Standby");
                sector.value = String(game.level);
                el("zoneCode").textContent = "SEC-0" + (game.level + 1);
                el("zoneName").textContent = BC.tr(...BC.sectors[game.level]);
                hudKey = key;
            }
            const screen = [game.mode, game.level, game.failedBase].join("/");
            if (screen === screenKey && !refreshText)
                return;
            if (screen !== screenKey)
                clearInput();
            screenKey = screen;
            overlay.hidden = game.mode === "playing";
            pauseButton.disabled = !(game.mode === "playing" || game.mode === "paused");
            pauseButton.innerHTML = "<i>" + icon(game.mode === "paused" ? "play" : "pause") + "</i>";
            pauseButton.setAttribute("aria-label", game.mode === "paused" ? BC.tr("继续游戏", "Resume") : BC.tr("暂停", "Pause"));
            pauseButton.title = BC.tr("暂停 / 继续 (P)", "Pause / resume (P)");
            if (overlay.hidden)
                return;
            const screens = {
                ready: ["MISSION STANDBY", BC.tr("准备部署", "Ready to deploy"), BC.tr("守住核心基地，歼灭所有敌方坦克。", "Defend the base and destroy all enemy tanks."), BC.tr("开始行动", "Start mission")],
                paused: ["MISSION PAUSED", BC.tr("行动暂停", "Paused"), BC.tr("战场已暂停，准备好后即可继续。", "Resume when you’re ready."), BC.tr("继续行动", "Resume mission")],
                cleared: [
                    "SECTOR CLEARED",
                    BC.tr("战区肃清", "Sector secured"),
                    BC.tr("即将进入下一战区", "Next sector") + " · " + (BC.sectors[game.level + 1] ? BC.tr(...BC.sectors[game.level + 1]) : ""),
                    BC.tr("立即进入", "Advance now"),
                ],
                lost: [
                    "MISSION FAILED",
                    BC.tr("任务失败", "Defeat"),
                    (game.failedBase ? BC.tr("核心基地已被摧毁。", "Your base was destroyed.") : BC.tr("玩家坦克已耗尽。", "You have no tanks left.")) + BC.tr(" 得分 ", " Score: ") + game.score,
                    BC.tr("重新部署", "Redeploy"),
                ],
                won: ["MISSION COMPLETE", BC.tr("全线告捷", "Victory"), BC.tr("三个战区均已肃清。最终得分 ", "All three sectors secured. Final score: ") + game.score, BC.tr("再次出击", "Play again")],
            };
            const info = screens[game.mode];
            ["overline", "overlayTitle", "overlayText", "actionText"].forEach((id, i) => (el(id).textContent = info[i]));
        }
        function openGuide() {
            if (manual.open)
                return;
            resumeGuide = game.mode === "playing";
            if (resumeGuide)
                game.pause();
            clockReset();
            sync();
            manual.showModal();
        }
        el("gameTab").onclick = () => {
            if (manual.open)
                manual.close();
            el("field").scrollIntoView({ block: "nearest" });
        };
        el("guideTab").onclick = openGuide;
        el("closeGuide").onclick = () => manual.close();
        manual.addEventListener("click", (e) => {
            if (e.target === manual) {
                const b = manual.getBoundingClientRect();
                if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
                    manual.close();
            }
        });
        manual.addEventListener("close", () => {
            if (resumeGuide && game.mode === "paused" && !document.hidden)
                game.pause();
            resumeGuide = false;
            clockReset();
            sync();
        });
        el("action").onclick = act;
        pauseButton.onclick = togglePause;
        muteButton.onclick = toggleMute;
        el("restart").onclick = restart;
        sector.onchange = () => {
            game.load(Number(sector.value));
            clockReset();
            sync();
            sector.blur();
        };
        window.addEventListener("keydown", (e) => {
            if (manual.open || e.altKey || e.ctrlKey || e.metaKey || e.target === sector)
                return;
            if (e.code === "Enter" && e.target instanceof HTMLButtonElement)
                return;
            if (e.code === "Space" && game.mode !== "playing" && e.target instanceof HTMLButtonElement)
                return;
            if (!(e.code in directions) && !["Space", "KeyP", "Escape", "KeyR", "KeyM", "Enter"].includes(e.code))
                return;
            e.preventDefault();
            if (e.repeat)
                return;
            if (e.code === "KeyP" || e.code === "Escape")
                togglePause();
            else if (e.code === "KeyR")
                restart();
            else if (e.code === "KeyM")
                toggleMute();
            else if (e.code === "Enter")
                act();
            else if (game.mode === "playing") {
                held.add(e.code);
                if (e.code in directions)
                    keys.set(e.code, directions[e.code]);
            }
        });
        window.addEventListener("keyup", (e) => {
            keys.delete(e.code);
            held.delete(e.code);
        });
        const stick = el("stick"), fire = el("fire");
        function aim(e) {
            const b = stick.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, len = Math.hypot(x, y), n = Math.max(1, len / 19);
            touchDir = len < 6 ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0;
            stick.firstElementChild.style.transform = "translate(" + x / n + "px," + y / n + "px)";
        }
        stick.onpointerdown = (e) => {
            if (stickPointer !== null)
                return;
            stickPointer = e.pointerId;
            stick.setPointerCapture(e.pointerId);
            aim(e);
        };
        stick.onpointermove = (e) => {
            if (e.pointerId === stickPointer)
                aim(e);
        };
        stick.onlostpointercapture = () => {
            stickPointer = null;
            touchDir = null;
            stick.firstElementChild.removeAttribute("style");
        };
        fire.onpointerdown = (e) => {
            if (firePointer !== null)
                return;
            firePointer = e.pointerId;
            fire.setPointerCapture(e.pointerId);
            touchFire = true;
        };
        fire.onlostpointercapture = () => {
            firePointer = null;
            touchFire = false;
        };
        function away() {
            if (game.mode === "playing")
                game.pause();
            clockReset();
            sync();
        }
        window.addEventListener("blur", away);
        document.addEventListener("visibilitychange", () => {
            if (document.hidden)
                away();
            else
                clockReset();
        });
        new ResizeObserver(() => view.resize()).observe(el("field"));
        window.addEventListener("resize", () => view.resize());
        function frame(now) {
            if (lastDpr !== devicePixelRatio) {
                lastDpr = devicePixelRatio;
                view.resize();
            }
            const delta = BC.clamp((now - last) / 1000, 0, 0.1);
            last = now;
            if (!document.hidden && !manual.open) {
                if (game.mode === "playing" || game.mode === "ready")
                    sceneTime += delta;
                if (game.mode === "playing" || game.mode === "cleared") {
                    acc += delta;
                    const dir = Array.from(keys.values()).pop() ?? null, controls = { dir: touchDir ?? dir, fire: touchFire || held.has("Space") };
                    while (acc >= 1 / 60) {
                        game.step(1 / 60, controls);
                        acc -= 1 / 60;
                    }
                }
                else {
                    acc = 0;
                    if (game.mode === "lost" || game.mode === "won")
                        game.fx.step(delta);
                }
            }
            sync();
            view.render(game, sceneTime);
            requestAnimationFrame(frame);
        }
        view.resize();
        BC.restoreLanguage();
        refreshLanguage();
        view.render(game, 0);
        requestAnimationFrame(frame);
    }
})(BC || (BC = {}));
