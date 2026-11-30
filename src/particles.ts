namespace BC {
  interface Particle extends Point {
    vx: number;
    vy: number;
    life: number;
    max: number;
    size: number;
    color: string;
    type: "spark" | "smoke" | "ring" | "chip" | "text" | "flame";
    label?: string | Bilingual;
  }
  export class Effects {
    items: Particle[] = [];
    shake = 0;
    burst(
      x: number,
      y: number,
      color: string,
      count: number,
      speed: number,
      type: Particle["type"] = "spark",
    ) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2,
          v = (0.25 + Math.random() * 0.75) * speed;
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
      if (this.items.length > 560) this.items.splice(0, this.items.length - 560);
    }
    ring(x: number, y: number, size: number, color: string, life = 0.45) {
      this.items.push({ x, y, vx: 0, vy: 0, life, max: life, size, color, type: "ring" });
    }
    explosion(x: number, y: number) {
      this.burst(x, y, "#54584e", 11, 32, "smoke");
      this.ring(x, y, 42, "#ffbb6a");
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 0.4,
          life = 0.2 + i * 0.025;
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
    text(x: number, y: number, label: string | Bilingual, color = "#dcff78") {
      this.items.push({ x, y, vx: 0, vy: -18, life: 1, max: 1, size: 12, color, type: "text", label });
    }
    step(dt: number) {
      this.shake = Math.max(0, this.shake - 12 * dt);
      for (const p of this.items) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - dt * 2;
        if (p.type !== "text") p.vy *= 1 - dt * 2;
      }
      this.items = this.items.filter((p) => p.life > 0);
    }
  }
}
