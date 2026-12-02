import Phaser from "phaser";
import { worldById } from "../../data/worlds.js";
import { gameEvents } from "../gameEvents.js";

/**
 * Interactive 2D/2.5D playable territory map with animated explorer rig,
 * dash boost, roaming Glitch Bots to zap, live energy conduits, Boss Guardian,
 * companion drone NOVA, and celebratory shockwave FX.
 */
export class TerritoryScene extends Phaser.Scene {
  constructor() {
    super({ key: "TerritoryScene" });
    this.worldConfig = worldById("prompt-academy");
    this.snapshot = {
      completedIds: [],
      completedTutorials: [],
      restoredWorlds: [],
      suitHex: 0x14b8a6,
      visorHex: 0x38bdf8,
      alias: "Explorer",
    };
    this.interactables = [];
    this.bots = [];
    this.moveTarget = null;
    this.playerSpeed = 245;
    this.dashCooldownUntil = 0;
    this.dashUntil = 0;
    this.nextTrailAt = 0;
  }

  init(data) {
    if (data?.worldId) this.worldConfig = worldById(data.worldId);
    if (data) this.snapshot = { ...this.snapshot, ...data };
  }

  create() {
    const worldWidth = 1280;
    const worldHeight = 620;
    const cfg = this.worldConfig;
    const isRestored = (this.snapshot.restoredWorlds || []).includes(cfg.id);

    this.physics.world.setBounds(40, 60, worldWidth - 80, worldHeight - 100);
    this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);

    // Multi-layered stylized floor & grid ambiance
    const bg = this.add.graphics();
    bg.fillGradientStyle(cfg.skyTop, cfg.skyTop, cfg.skyBottom, cfg.floorColor, 1);
    bg.fillRect(0, 0, worldWidth, worldHeight);

    const floor = this.add.graphics();
    floor.fillStyle(cfg.floorColor, 0.94);
    floor.fillRoundedRect(36, 56, worldWidth - 72, worldHeight - 96, 18);
    floor.lineStyle(2.5, isRestored ? 0xfbbf24 : cfg.accentNum, isRestored ? 0.65 : 0.4);
    floor.strokeRoundedRect(36, 56, worldWidth - 72, worldHeight - 96, 18);

    floor.lineStyle(1, cfg.tileAccent, 0.45);
    for (let gx = 80; gx < worldWidth - 60; gx += 64) {
      floor.lineBetween(gx, 64, gx, worldHeight - 48);
    }
    for (let gy = 90; gy < worldHeight - 50; gy += 64) {
      floor.lineBetween(44, gy, worldWidth - 44, gy);
    }

    // Power Conduits connecting every station to the Boss Reactor Core
    const bossStation = cfg.stations.find((s) => s.kind === "boss") || cfg.stations[cfg.stations.length - 1];
    const conduitGfx = this.add.graphics();
    for (const st of cfg.stations) {
      if (st.id === bossStation.id) continue;
      const done =
        (this.snapshot.completedIds || []).includes(st.id) ||
        (this.snapshot.completedTutorials || []).includes(st.id);
      conduitGfx.lineStyle(done ? 4 : 2, done ? 0x22c55e : 0x475569, done ? 0.75 : 0.35);
      conduitGfx.lineBetween(st.x, st.y, bossStation.x, bossStation.y);

      if (done) {
        const pulseDot = this.add.circle(st.x, st.y, 4.5, 0x22c55e, 0.95);
        this.tweens.add({
          targets: pulseDot,
          x: bossStation.x,
          y: bossStation.y,
          duration: 1800,
          repeat: -1,
          ease: "Sine.easeInOut",
        });
      }
    }

    // Ambient atmospheric dust motes
    for (let i = 0; i < 28; i++) {
      const px = Phaser.Math.Between(60, worldWidth - 60);
      const py = Phaser.Math.Between(80, worldHeight - 60);
      const dot = this.add.circle(px, py, Phaser.Math.Between(2, 4), isRestored ? 0xfbbf24 : cfg.accentNum, 0.32);
      this.tweens.add({
        targets: dot,
        y: py - Phaser.Math.Between(12, 30),
        alpha: { from: 0.15, to: 0.65 },
        duration: Phaser.Math.Between(2000, 4000),
        yoyo: true,
        repeat: -1,
      });
    }

    this.interactables = [];
    this.bots = [];

    // Territory NPC mentor station (stylized hovering figure + ring)
    const npcX = 140;
    const npcY = 300;
    const npcContainer = this.add.container(npcX, npcY);
    const npcAura = this.add.circle(0, 0, 32, cfg.accentNum, 0.2);
    const npcCape = this.add.triangle(0, 6, -15, 16, 15, 16, 0, -14, 0x1e293b, 1).setStrokeStyle(2, 0xfbbf24, 0.9);
    const npcHead = this.add.circle(0, -12, 10, 0xfbbf24, 1);
    const npcIcon = this.add.text(0, 8, "NPC", { fontFamily: "Chakra Petch, sans-serif", fontSize: "11px", fontStyle: "bold", color: "#FBBF24" }).setOrigin(0.5);
    const npcLabel = this.add.text(0, 34, cfg.npc.name, { fontFamily: "Chakra Petch, sans-serif", fontSize: "14px", color: "#F1F5F9" }).setOrigin(0.5);
    npcContainer.add([npcAura, npcCape, npcHead, npcIcon, npcLabel]);
    npcContainer.setSize(68, 68).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: [npcCape, npcHead], y: "-=4", duration: 1300, yoyo: true, repeat: -1 });
    this.registerInteractable({
      id: `npc-${cfg.id}`,
      kind: "npc",
      label: `Talk to ${cfg.npc.name}`,
      x: npcX,
      y: npcY,
      container: npcContainer,
      payload: cfg.npc,
    });

    // Interactive terminals & Boss Guardian Sentinel
    for (const st of cfg.stations) {
      const done =
        (this.snapshot.completedIds || []).includes(st.id) ||
        (this.snapshot.completedTutorials || []).includes(st.id);

      const c = this.add.container(st.x, st.y);
      const isBoss = st.kind === "boss";
      const glow = this.add.circle(0, 0, isBoss ? 48 : 30, done ? 0x22c55e : st.color, done ? 0.3 : 0.18);

      if (isBoss) {
        const outerShield = this.add.circle(0, 0, 36).setStrokeStyle(2.5, done ? 0x22c55e : 0xf43f5e, 0.85);
        const pad = this.add.polygon(0, 0, [0, -28, 28, 0, 0, 28, -28, 0], 0x0f172a, 0.96);
        pad.setStrokeStyle(3, done ? 0x22c55e : 0xf59e0b, 1);
        this.tweens.add({ targets: outerShield, angle: 360, duration: 5000, repeat: -1 });
        c.add([glow, outerShield, pad]);
      } else {
        const turretBase = this.add.rectangle(0, 4, 42, 32, 0x0f172a, 0.95).setStrokeStyle(2.5, done ? 0x22c55e : st.color, 1);
        const antenna = this.add.rectangle(0, -18, 6, 12, done ? 0x22c55e : st.color, 0.9);
        c.add([glow, turretBase, antenna]);
      }

      const glyph = isBoss ? (done ? "★" : "⚔") : st.kind === "tutorial" ? "?" : done ? "✓" : "⚡";
      const txt = this.add.text(0, isBoss ? 0 : 4, glyph, {
        fontFamily: "Chakra Petch, sans-serif",
        fontSize: isBoss ? "22px" : "16px",
        color: done ? "#22C55E" : "#F8FAFC",
      }).setOrigin(0.5);

      const nameTag = this.add
        .text(0, isBoss ? 44 : 36, st.label, {
          fontFamily: "Chakra Petch, sans-serif",
          fontSize: "14px",
          backgroundColor: "#0B132B",
          padding: { x: 8, y: 3 },
          color: done ? "#86EFAC" : "#F1F5F9",
        })
        .setOrigin(0.5);

      c.add([txt, nameTag]);
      c.setSize(76, 76).setInteractive({ useHandCursor: true });

      this.tweens.add({
        targets: glow,
        scale: { from: 0.92, to: 1.15 },
        duration: 1500,
        yoyo: true,
        repeat: -1,
      });

      this.registerInteractable({
        id: st.id,
        kind: st.kind,
        label: st.label,
        x: st.x,
        y: st.y,
        container: c,
        payload: st,
      });
    }

    // Roaming Glitch Bots in un-restored territories that players can zap ([F] or Click)
    if (!isRestored) {
      const botCoords = [
        { x: 350, y: 180 },
        { x: 640, y: 320 },
        { x: 920, y: 220 },
      ];
      botCoords.forEach((pt, idx) => {
        const bot = this.add.container(pt.x, pt.y);
        const shell = this.add.polygon(0, 0, [0, -14, 15, 6, -15, 6], 0xf43f5e, 0.9).setStrokeStyle(2, 0xfda4af, 1);
        const eye = this.add.circle(0, -1, 4, 0xfef08a, 1);
        const tag = this.add.text(0, 18, "Zap Glitch (+5🪙)", {
          fontFamily: "Share Tech Mono, monospace",
          fontSize: "11px",
          color: "#FDA4AF",
        }).setOrigin(0.5);
        bot.add([shell, eye, tag]);
        bot.setSize(42, 42).setInteractive({ useHandCursor: true });
        bot.alive = true;
        bot.origin = { ...pt };

        this.tweens.add({
          targets: bot,
          x: pt.x + (idx % 2 === 0 ? 55 : -55),
          y: pt.y + (idx === 1 ? -35 : 35),
          duration: 2400 + idx * 400,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
        });

        bot.on("pointerdown", () => this.zapBot(bot));
        this.bots.push(bot);
      });
    }

    // Collectible shard if not yet picked up
    const shardKey = `collectible:${cfg.id}`;
    if (cfg.collectible && !(this.snapshot.completedTutorials || []).includes(shardKey)) {
      const col = this.add.container(cfg.collectible.x, cfg.collectible.y);
      const gem = this.add.polygon(0, 0, [0, -16, 13, 0, 0, 16, -13, 0], 0xfbbf24, 0.95);
      gem.setStrokeStyle(2, 0xfef3c7, 1);
      const lbl = this.add.text(0, 26, cfg.collectible.label, { fontFamily: "Chakra Petch, sans-serif", fontSize: "13px", color: "#FBBF24" }).setOrigin(0.5);
      col.add([gem, lbl]).setSize(52, 52).setInteractive({ useHandCursor: true });
      this.tweens.add({ targets: gem, angle: 360, duration: 4200, repeat: -1 });
      this.registerInteractable({
        id: shardKey,
        kind: "collectible",
        label: `Collect ${cfg.collectible.label}`,
        x: cfg.collectible.x,
        y: cfg.collectible.y,
        container: col,
        payload: { worldId: cfg.id, label: cfg.collectible.label },
      });
    }

    // Side-quest / Extra Game Mode portal
    if (cfg.sideQuest) {
      const sq = this.add.container(cfg.sideQuest.x, cfg.sideQuest.y);
      const ring = this.add.circle(0, 0, 24, 0xa78bfa, 0.24).setStrokeStyle(2.5, 0xa78bfa, 0.95);
      const ico = this.add.text(0, 0, "◈", { fontFamily: "Chakra Petch, sans-serif", fontSize: "18px", color: "#C4B5FD" }).setOrigin(0.5);
      const tag = this.add.text(0, 32, cfg.sideQuest.label, { fontFamily: "Chakra Petch, sans-serif", fontSize: "14px", color: "#DDD6FE", backgroundColor: "#0B132B", padding: { x: 7, y: 3 } }).setOrigin(0.5);
      sq.add([ring, ico, tag]).setSize(64, 64).setInteractive({ useHandCursor: true });
      this.tweens.add({ targets: ring, scale: { from: 0.9, to: 1.15 }, duration: 1200, yoyo: true, repeat: -1 });
      this.registerInteractable({
        id: `mode-${cfg.sideQuest.mode}`,
        kind: "mode",
        label: cfg.sideQuest.label,
        x: cfg.sideQuest.x,
        y: cfg.sideQuest.y,
        container: sq,
        payload: { mode: cfg.sideQuest.mode },
      });
    }

    // Articulated Explorer Avatar + Physics
    this.player = this.add.container(190, 360);
    const shadow = this.add.ellipse(0, 20, 32, 10, 0x000000, 0.45);
    const jetpack = this.add.rectangle(-12, 2, 10, 16, 0x334155, 1).setStrokeStyle(1.5, 0xfbbf24, 0.9);
    const suit = this.add.roundedRectangle ? null : this.add.rectangle(0, 3, 24, 22, this.snapshot.suitHex || 0x14b8a6, 1).setStrokeStyle(2, 0xf8fafc, 0.9);
    const helmet = this.add.circle(0, -10, 12, this.snapshot.suitHex || 0x14b8a6, 1).setStrokeStyle(2, 0xf8fafc, 0.95);
    const visor = this.add.rectangle(4, -11, 13, 7, this.snapshot.visorHex || 0x38bdf8, 1);
    const pName = this.add
      .text(0, -34, this.snapshot.alias || "Explorer", {
        fontFamily: "Chakra Petch, sans-serif",
        fontSize: "14px",
        color: "#F8FAFC",
        backgroundColor: "#0B132B",
        padding: { x: 7, y: 2 },
      })
      .setOrigin(0.5);
    this.player.add([shadow, jetpack, suit, helmet, visor, pName].filter(Boolean));
    this.player.setSize(34, 38);
    this.physics.add.existing(this.player);
    this.player.body.setCollideWorldBounds(true);

    // Hovering Mini-Robot Companion (NOVA-Bit) trailing the explorer
    this.novaOrb = this.add.container(155, 330);
    const botThrust = this.add.triangle(0, 14, -5, 8, 5, 8, 0, 17, 0xf59e0b, 0.85);
    const botLeftArm = this.add.rectangle(-12, 3, 6, 4, 0x38bdf8, 1);
    const botRightArm = this.add.rectangle(12, 3, 6, 4, 0x38bdf8, 1);
    const botBody = this.add.rectangle(0, 4, 18, 12, 0x1c2541, 1).setStrokeStyle(1.5, 0x14b8a6, 0.95);
    const botHead = this.add.rectangle(0, -7, 20, 13, 0x1e293b, 1).setStrokeStyle(1.5, 0xf8fafc, 0.9);
    const botVisor = this.add.rectangle(0, -7, 15, 7, 0x0b132b, 1);
    const botEyeL = this.add.circle(-4, -7, 2, 0x22d3ee, 1);
    const botEyeR = this.add.circle(4, -7, 2, 0x22d3ee, 1);
    const botAntLine = this.add.rectangle(0, -16, 2, 6, 0x94a3b8, 1);
    const botAntTip = this.add.circle(0, -19, 2.5, 0xfbbf24, 1);
    this.novaOrb.add([botThrust, botLeftArm, botRightArm, botBody, botHead, botVisor, botEyeL, botEyeR, botAntLine, botAntTip]);

    // Contextual world interaction prompt
    this.promptHint = this.add
      .text(190, 310, "", {
        fontFamily: "Chakra Petch, sans-serif",
        fontSize: "15px",
        fontStyle: "bold",
        color: "#06211E",
        backgroundColor: "#14B8A6",
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setVisible(false);

    // Keyboard & Click-to-move controls (global capture disabled so inputs always type)
    this.input.keyboard.disableGlobalCapture();
    this.input.keyboard.clearCaptures();
    this.cursors = this.input.keyboard.addKeys(
      {
        up: Phaser.Input.Keyboard.KeyCodes.UP,
        down: Phaser.Input.Keyboard.KeyCodes.DOWN,
        left: Phaser.Input.Keyboard.KeyCodes.LEFT,
        right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      },
      false,
    );
    this.wasd = this.input.keyboard.addKeys("W,A,S,D", false);
    this.keyE = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E, false);
    this.keyF = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F, false);
    this.keyShift = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT, false);

    this.input.on("pointerdown", (pointer, currentlyOver) => {
      if (currentlyOver && currentlyOver.length > 0) return;
      this.moveTarget = { x: pointer.worldX, y: pointer.worldY };
    });

    // Listen for Mission Cleared events to trigger celebration bursts in-world
    this.unsubClear = gameEvents.on("mission:cleared", (info) => {
      this.spawnCelebrationBurst(info?.xpEarned || 0, info?.isBoss);
    });
    this.events.once("shutdown", () => this.unsubClear?.());

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.fadeIn(350, 11, 19, 43);
  }

  zapBot(bot) {
    if (!bot?.alive) return;
    bot.alive = false;

    // Draw NOVA laser zap beam from NOVA orb -> Glitch Bot
    const beam = this.add.line(0, 0, this.novaOrb.x, this.novaOrb.y, bot.x, bot.y, 0x22d3ee, 1).setOrigin(0).setLineWidth(3);
    this.tweens.add({ targets: beam, alpha: 0, duration: 220, onComplete: () => beam.destroy() });

    const popup = this.add
      .text(bot.x, bot.y - 10, "+5 Coins!", {
        fontFamily: "Chakra Petch, sans-serif",
        fontSize: "15px",
        fontStyle: "bold",
        color: "#FBBF24",
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: popup, y: bot.y - 48, alpha: 0, duration: 750, onComplete: () => popup.destroy() });

    for (let i = 0; i < 8; i++) {
      const spark = this.add.circle(bot.x, bot.y, 3.5, i % 2 === 0 ? 0xfbbf24 : 0x22d3ee);
      const ang = (Math.PI * 2 * i) / 8;
      this.tweens.add({
        targets: spark,
        x: bot.x + Math.cos(ang) * 44,
        y: bot.y + Math.sin(ang) * 44,
        alpha: 0,
        duration: 420,
        onComplete: () => spark.destroy(),
      });
    }

    bot.destroy();
    gameEvents.emit("bot:zapped", { coins: 5 });
  }

  spawnCelebrationBurst(xpEarned = 0, isBoss = false) {
    if (!this.player) return;
    const ring = this.add.circle(this.player.x, this.player.y, 18).setStrokeStyle(3, isBoss ? 0xfbbf24 : 0x14b8a6, 0.95);
    this.tweens.add({
      targets: ring,
      scale: isBoss ? 8 : 5,
      alpha: 0,
      duration: 680,
      onComplete: () => ring.destroy(),
    });
    const label = this.add
      .text(this.player.x, this.player.y - 36, isBoss ? "SECTOR RESTORED ★" : `+${xpEarned} XP!`, {
        fontFamily: "Chakra Petch, sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
        color: "#FBBF24",
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: label,
      y: this.player.y - 84,
      alpha: 0,
      duration: 1100,
      onComplete: () => label.destroy(),
    });
  }

  registerInteractable(entry) {
    entry.container.on("pointerdown", () => {
      this.moveTarget = { x: entry.x, y: entry.y + 30 };
      gameEvents.emit("station:activate", entry);
    });
    this.interactables.push(entry);
  }

  update(time, _delta) {
    if (!this.player?.body) return;

    const activeEl = typeof document !== "undefined" ? document.activeElement : null;
    const isTyping =
      activeEl &&
      (activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.tagName === "SELECT" ||
        activeEl.isContentEditable);

    if (isTyping || !this.input.keyboard.enabled) {
      this.moveTarget = null;
      this.player.body.setVelocity(0, 0);
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.keyShift) && time > this.dashCooldownUntil) {
      this.dashUntil = time + 220;
      this.dashCooldownUntil = time + 1100;
    }

    const activeSpeed = time < this.dashUntil ? this.playerSpeed * 2.1 : this.playerSpeed;

    let vx = 0;
    let vy = 0;
    if (this.cursors.left.isDown || this.wasd.A.isDown) vx = -1;
    else if (this.cursors.right.isDown || this.wasd.D.isDown) vx = 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) vy = -1;
    else if (this.cursors.down.isDown || this.wasd.S.isDown) vy = 1;

    if (vx !== 0 || vy !== 0) {
      this.moveTarget = null;
      const vec = new Phaser.Math.Vector2(vx, vy).normalize().scale(activeSpeed);
      this.player.body.setVelocity(vec.x, vec.y);
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.player.x;
      const dy = this.moveTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        this.moveTarget = null;
        this.player.body.setVelocity(0, 0);
      } else {
        this.player.body.setVelocity((dx / dist) * activeSpeed, (dy / dist) * activeSpeed);
      }
    } else {
      this.player.body.setVelocity(0, 0);
    }

    // Jetpack trail while moving
    if ((Math.abs(this.player.body.velocity.x) > 10 || Math.abs(this.player.body.velocity.y) > 10) && time > this.nextTrailAt) {
      this.nextTrailAt = time + 65;
      const puff = this.add.circle(this.player.x - 10, this.player.y + 10, 4, time < this.dashUntil ? 0xfbbf24 : 0x14b8a6, 0.55);
      this.tweens.add({ targets: puff, scale: 0.2, alpha: 0, duration: 280, onComplete: () => puff.destroy() });
    }

    // NOVA smooth follow
    const targetNx = this.player.x - 28;
    const targetNy = this.player.y - 26 + Math.sin(time / 380) * 5;
    this.novaOrb.x += (targetNx - this.novaOrb.x) * 0.12;
    this.novaOrb.y += (targetNy - this.novaOrb.y) * 0.12;

    // [F] key zaps closest Glitch Bot within 120px
    if (Phaser.Input.Keyboard.JustDown(this.keyF)) {
      const targetBot = this.bots.find(
        (b) => b.alive && Phaser.Math.Distance.Between(this.player.x, this.player.y, b.x, b.y) < 130,
      );
      if (targetBot) this.zapBot(targetBot);
    }

    // Proximity prompt for nearby station
    let nearest = null;
    let bestDist = 78;
    for (const item of this.interactables) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = item;
      }
    }

    if (nearest) {
      this.promptHint.setText(`[E] ${nearest.label}`);
      this.promptHint.setPosition(nearest.x, nearest.y - 48);
      this.promptHint.setVisible(true);
      if (Phaser.Input.Keyboard.JustDown(this.keyE)) {
        gameEvents.emit("station:activate", nearest);
      }
    } else {
      this.promptHint.setVisible(false);
    }
  }
}
