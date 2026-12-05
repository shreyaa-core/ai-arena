import Phaser from "phaser";

/**
 * PUBG / Free Fire inspired Tactical Drop-Zone Lobby backdrop.
 * Features tactical radar sweep circles, Blue Safe Zone grid, drifting airdrop crate,
 * military compound skyline silhouettes, and floating flare embers.
 */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: "TitleScene" });
    this.embers = [];
    this.rings = [];
    this.crateOffset = 0;
  }

  create() {
    const { width, height } = this.scale;
    this.embers = [];
    this.rings = [];

    // Night Drop-Zone Tactical Sky Gradient
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x060a10, 0x0b1017, 0x111a26, 0x172130, 1);
    bg.fillRect(0, 0, width, height);

    // Tactical satellite grid lines
    const grid = this.add.graphics();
    grid.lineStyle(1, 0x1e293b, 0.5);
    for (let x = 0; x < width; x += 64) {
      grid.lineBetween(x, 0, x, height);
    }
    for (let y = 0; y < height; y += 64) {
      grid.lineBetween(0, y, width, y);
    }

    // Military base / watchtower silhouettes
    const base = this.add.graphics();
    base.fillStyle(0x0f172a, 0.96);
    base.fillRect(0, height * 0.8, width, height * 0.22);
    base.fillRect(width * 0.08, height * 0.56, 68, height * 0.25);
    base.fillRect(width * 0.84, height * 0.52, 78, height * 0.29);
    base.lineStyle(2, 0x38bdf8, 0.35);
    base.lineBetween(0, height * 0.8, width, height * 0.8);

    // Radar Safe-Zone Target Rings centered behind hero stack
    const cx = width * 0.5;
    const cy = height * 0.36;
    for (let i = 1; i <= 3; i++) {
      const ring = this.add.circle(cx, cy, 85 + i * 58);
      ring.setStrokeStyle(1.5, i === 2 ? 0x38bdf8 : 0xf59e0b, 0.26);
      ring.phase = i * 1.1;
      this.rings.push(ring);
    }

    // Floating Supply Airdrop Crate on Left Flank
    this.crateGfx = this.add.graphics({ x: Math.max(95, width * 0.16), y: height * 0.3 });
    this.crateGfx.lineStyle(1.5, 0xcbd5e1, 0.75);
    this.crateGfx.lineBetween(-16, 0, -28, -34);
    this.crateGfx.lineBetween(16, 0, 28, -34);
    this.crateGfx.fillStyle(0xf59e0b, 0.85);
    this.crateGfx.fillEllipse(0, -38, 66, 20);
    this.crateGfx.fillStyle(0xb91c1c, 1);
    this.crateGfx.fillRoundedRect(-18, 0, 36, 30, 4);
    this.crateGfx.lineStyle(2, 0xfbbf24, 0.9);
    this.crateGfx.strokeRoundedRect(-18, 0, 36, 30, 4);

    // Drifting battle sparks & flare embers
    for (let i = 0; i < 65; i++) {
      const x = Phaser.Math.Between(0, width);
      const y = Phaser.Math.Between(30, height * 0.9);
      const r = Phaser.Math.FloatBetween(1.2, 2.8);
      const col = i % 3 === 0 ? 0x38bdf8 : i % 2 === 0 ? 0xf59e0b : 0x22c55e;
      const e = this.add.circle(x, y, r, col, Phaser.Math.FloatBetween(0.3, 0.82));
      e.vx = Phaser.Math.FloatBetween(-12, 12);
      e.vy = Phaser.Math.FloatBetween(14, 34);
      this.embers.push(e);
    }
  }

  update(_time, delta) {
    const { width, height } = this.scale;
    const dt = delta / 1000;

    this.crateOffset += dt * 1.6;
    if (this.crateGfx) {
      this.crateGfx.y = height * 0.3 + Math.sin(this.crateOffset) * 14;
    }

    for (const e of this.embers) {
      e.x += e.vx * dt;
      e.y -= e.vy * dt;
      if (e.y < 24) {
        e.y = height * 0.88;
        e.x = Phaser.Math.Between(0, width);
      }
    }
    for (const r of this.rings) {
      r.phase += dt * 1.25;
      r.setScale(1 + Math.sin(r.phase) * 0.04);
    }
  }
}
