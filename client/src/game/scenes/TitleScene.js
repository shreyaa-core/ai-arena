import Phaser from "phaser";

/**
 * Atmospheric ancient jungle temple entrance backdrop rendered behind the Title Screen.
 * Features carved stone pillars, hanging emerald vines, flickering torch flames,
 * drifting firefly embers, and a rotating golden Sun-Idol medallion.
 */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: "TitleScene" });
    this.embers = [];
    this.flames = [];
    this.rings = [];
  }

  create() {
    const { width, height } = this.scale;
    this.embers = [];
    this.flames = [];
    this.rings = [];

    // Twilight jungle-to-obsidian gradient sky
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x0b1610, 0x0f1c14, 0x1e140c, 0x2a1b10, 1);
    bg.fillRect(0, 0, width, height);

    // Distant jungle mountain silhouettes & temple floor terrace
    const ruins = this.add.graphics();
    ruins.fillStyle(0x142419, 0.85);
    ruins.fillTriangle(0, height, width * 0.18, height * 0.45, width * 0.38, height);
    ruins.fillTriangle(width * 0.62, height, width * 0.84, height * 0.42, width, height);

    ruins.fillStyle(0x23170e, 0.96);
    ruins.fillRect(0, height * 0.78, width, height * 0.24);
    ruins.lineStyle(3, 0xd97706, 0.45);
    ruins.lineBetween(0, height * 0.78, width, height * 0.78);

    // Towering Left & Right Carved Temple Pillars framing the screen
    const leftX = Math.max(36, width * 0.12);
    const rightX = Math.min(width - 36, width * 0.88);
    const pillarGfx = this.add.graphics();
    for (const px of [leftX, rightX]) {
      pillarGfx.fillStyle(0x2c1e14, 1);
      pillarGfx.lineStyle(2.5, 0x92400e, 0.85);
      pillarGfx.fillRect(px - 36, 0, 72, height * 0.82);
      pillarGfx.strokeRect(px - 36, 0, 72, height * 0.82);

      // Carved stone blocks & moss strips
      pillarGfx.lineStyle(1.5, 0x170f09, 0.8);
      for (let y = 60; y < height * 0.78; y += 64) {
        pillarGfx.lineBetween(px - 34, y, px + 34, y);
      }
      pillarGfx.fillStyle(0x15803d, 0.55);
      pillarGfx.fillRect(px - 36, 18, 18, 120);
      pillarGfx.fillRect(px + 18, 90, 14, 140);
    }

    // Top Temple Lintel Beam & hanging vines
    pillarGfx.fillStyle(0x241911, 0.96);
    pillarGfx.fillRect(0, 0, width, 44);
    pillarGfx.lineStyle(2, 0xd97706, 0.6);
    pillarGfx.lineBetween(0, 44, width, 44);
    for (let vx = leftX + 60; vx < rightX - 40; vx += 95) {
      const vineLen = Phaser.Math.Between(30, 85);
      pillarGfx.lineStyle(3, 0x16a34a, 0.65);
      pillarGfx.lineBetween(vx, 42, vx + 8, 42 + vineLen);
    }

    // Flickering Wall Torches on Pillars
    for (const px of [leftX + 42, rightX - 42]) {
      const ty = height * 0.42;
      const glow = this.add.circle(px, ty, 52, 0xf59e0b, 0.16);
      const outerFlame = this.add.triangle(px, ty, -11, 14, 11, 14, 0, -22, 0xea580c, 0.92);
      const innerFlame = this.add.triangle(px, ty + 2, -6, 12, 6, 12, 0, -13, 0xfef08a, 0.95);
      this.flames.push({ glow, outerFlame, innerFlame, phase: Math.random() * 6 });
    }

    // Golden Sun-Idol Medallion centered behind the Title Emblem
    const cx = width * 0.5;
    const cy = height * 0.34;
    const idol = this.add.graphics({ x: cx, y: cy });
    idol.fillStyle(0x2c1e14, 0.9);
    idol.lineStyle(3, 0xf59e0b, 0.85);
    idol.fillCircle(0, 0, 74);
    idol.strokeCircle(0, 0, 74);
    idol.lineStyle(2, 0xfde68a, 0.45);
    idol.strokeCircle(0, 0, 56);
    idol.fillStyle(0x10b981, 0.85);
    idol.fillCircle(0, 0, 16);
    this.idol = idol;

    for (let i = 1; i <= 2; i++) {
      const ring = this.add.circle(cx, cy, 88 + i * 28);
      ring.setStrokeStyle(1.5, i === 1 ? 0xf59e0b : 0x10b981, 0.25);
      ring.phase = i * 1.3;
      this.rings.push(ring);
    }

    // Drifting golden fireflies & torch sparks
    for (let i = 0; i < 65; i++) {
      const x = Phaser.Math.Between(0, width);
      const y = Phaser.Math.Between(40, height * 0.88);
      const r = Phaser.Math.FloatBetween(1.2, 2.8);
      const col = i % 3 === 0 ? 0x34d399 : i % 2 === 0 ? 0xfbbf24 : 0xf97316;
      const e = this.add.circle(x, y, r, col, Phaser.Math.FloatBetween(0.3, 0.85));
      e.vx = Phaser.Math.FloatBetween(-10, 10);
      e.vy = Phaser.Math.FloatBetween(12, 30);
      this.embers.push(e);
    }
  }

  update(time, delta) {
    const { width, height } = this.scale;
    const dt = delta / 1000;

    for (const e of this.embers) {
      e.x += e.vx * dt;
      e.y -= e.vy * dt;
      if (e.y < 30) {
        e.y = height * 0.86;
        e.x = Phaser.Math.Between(0, width);
      }
    }
    for (const f of this.flames) {
      const s = 1 + Math.sin(time * 0.015 + f.phase) * 0.14;
      f.outerFlame.setScale(1, s);
      f.innerFlame.setScale(1, s * 1.08);
      f.glow.setScale(0.95 + Math.sin(time * 0.01 + f.phase) * 0.08);
    }
    for (const r of this.rings) {
      r.phase += dt * 1.2;
      r.setScale(1 + Math.sin(r.phase) * 0.03);
    }
  }
}
