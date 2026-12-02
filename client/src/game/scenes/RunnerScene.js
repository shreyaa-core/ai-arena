import Phaser from "phaser";
import { playCoin, playLevelUp, playLock, playResult } from "../../utils/sound.js";
import { gameEvents } from "../gameEvents.js";

const AI_GATES = [
  {
    question: "Best rule to stop AI from inventing fake facts?",
    lanes: ["Sound confident", "Cite sources / No invent", "Make it longer"],
    correctLane: 1,
    why: "Grounding rules + forbidding fabrication stop hallucinations!",
  },
  {
    question: "Analyze 10,000 CSV rows cleanly:",
    lanes: ["Paste all in chat", "Code tool + spot check", "Ask AI to guess"],
    correctLane: 1,
    why: "Code execution + manual spot checks scale without truncation!",
  },
  {
    question: "Safe to paste into a free public chatbot?",
    lanes: ["Customer emails", "API secret key", "Public blog paragraph"],
    correctLane: 2,
    why: "Only public info is safe — never paste PII or API secrets!",
  },
  {
    question: "AI refunds $500+ must pass through:",
    lanes: ["Human approval gate", "Instant auto-send", "Hide AI usage"],
    correctLane: 0,
    why: "High-stakes financial actions always need a human-in-the-loop!",
  },
  {
    question: "Make a boring café tagline memorable:",
    lanes: ["Best coffee in town", "Roast beans + open 12am", "Quality for all"],
    correctLane: 1,
    why: "Concrete sensory specifics always beat vague superlatives!",
  },
  {
    question: "Which study claim looks hallucinated?",
    lanes: ["Python began in 1991", "PEP 8 is style guide", "99% devs use it 24/7"],
    correctLane: 2,
    why: "Extreme unsourced percentages are a classic hallucination flag!",
  },
];

/**
 * Pseudo-3D 3-lane Temple Run style endless runner corridor.
 * Switch lanes (A/D or Left/Right), Jump (W/Up/Space), Slide (S/Down),
 * collect coins, dodge firewalls/lasers, and smash correct AI Checkpoint Gates.
 */
export class RunnerScene extends Phaser.Scene {
  constructor() {
    super({ key: "RunnerScene" });
  }

  init(data) {
    this.snapshot = {
      suitHex: data?.suitHex || 0x14b8a6,
      visorHex: data?.visorHex || 0x38bdf8,
      alias: data?.alias || "Explorer",
    };
  }

  create() {
    this.resetRunState();

    this.gfx = this.add.graphics();
    this.runnerLayer = this.add.container(0, 0).setDepth(30);
    this.fxLayer = this.add.container(0, 0).setDepth(40);

    this.buildRunnerAvatar();

    // Keyboard controls without global capture so inputs outside never break
    this.input.keyboard.disableGlobalCapture();
    this.input.keyboard.clearCaptures();
    this.keys = this.input.keyboard.addKeys(
      {
        left: Phaser.Input.Keyboard.KeyCodes.A,
        right: Phaser.Input.Keyboard.KeyCodes.D,
        up: Phaser.Input.Keyboard.KeyCodes.W,
        down: Phaser.Input.Keyboard.KeyCodes.S,
        aLeft: Phaser.Input.Keyboard.KeyCodes.LEFT,
        aRight: Phaser.Input.Keyboard.KeyCodes.RIGHT,
        aUp: Phaser.Input.Keyboard.KeyCodes.UP,
        aDown: Phaser.Input.Keyboard.KeyCodes.DOWN,
        space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      },
      false,
    );

    // Swipe / tap controls on canvas
    this.pointerStart = null;
    this.input.on("pointerdown", (p) => {
      this.pointerStart = { x: p.x, y: p.y };
    });
    this.input.on("pointerup", (p) => {
      if (!this.pointerStart || this.gameOver) return;
      const dx = p.x - this.pointerStart.x;
      const dy = p.y - this.pointerStart.y;
      if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
        this.shiftLane(dx < 0 ? -1 : 1);
      } else if (dy < -35) {
        this.triggerJump();
      } else if (dy > 35) {
        this.triggerSlide();
      } else {
        const third = this.scale.width / 3;
        if (p.x < third) this.shiftLane(-1);
        else if (p.x > third * 2) this.shiftLane(1);
        else this.triggerJump();
      }
      this.pointerStart = null;
    });

    this.unsubAction = gameEvents.on("runner:action", (act) => {
      if (act === "left") this.shiftLane(-1);
      else if (act === "right") this.shiftLane(1);
      else if (act === "jump") this.triggerJump();
      else if (act === "slide") this.triggerSlide();
      else if (act === "restart") this.restartRun();
    });
    this.events.once("shutdown", () => this.unsubAction?.());

    this.emitHud();
  }

  resetRunState() {
    this.lane = 1; // 0 = left, 1 = center, 2 = right
    this.visualLane = 1;
    this.jumpOffset = 0;
    this.jumpVel = 0;
    this.slideUntil = 0;
    this.invulnUntil = 0;
    this.hearts = 3;
    this.distance = 0;
    this.coins = 0;
    this.xp = 0;
    this.gatesCleared = 0;
    this.speed = 0.56; // z-units per second
    this.trackOffset = 0;
    this.nextSpawnDist = 24;
    this.nextGateDist = 140;
    this.entities = [];
    this.gateIndex = 0;
    this.gameOver = false;
    this.banner = "Dodge hazards, collect Coins, and smash the right AI Gate!";
    this.bannerTone = "info";
  }

  restartRun() {
    this.resetRunState();
    this.emitHud();
  }

  buildRunnerAvatar() {
    this.playerGroup = this.add.container(0, 0);
    const shadow = this.add.ellipse(0, 26, 46, 14, 0x000000, 0.5);
    this.legL = this.add.rectangle(-7, 14, 8, 18, 0x1e293b, 1).setStrokeStyle(1.5, 0xf8fafc, 0.7);
    this.legR = this.add.rectangle(7, 14, 8, 18, 0x1e293b, 1).setStrokeStyle(1.5, 0xf8fafc, 0.7);
    const body = this.add.rectangle(0, -4, 30, 28, this.snapshot.suitHex, 1).setStrokeStyle(2, 0xf8fafc, 0.9);
    const pack = this.add.rectangle(0, -4, 16, 18, 0x0f172a, 1).setStrokeStyle(1.5, 0xfbbf24, 0.9);
    const helm = this.add.circle(0, -24, 13, this.snapshot.suitHex, 1).setStrokeStyle(2, 0xf8fafc, 0.95);
    const visorBand = this.add.rectangle(0, -25, 18, 6, this.snapshot.visorHex, 0.9);
    this.playerGroup.add([shadow, this.legL, this.legR, body, pack, helm, visorBand]);

    // Mini-robot companion hovering to upper right
    this.botCompanion = this.add.container(36, -34);
    const bBody = this.add.rectangle(0, 0, 16, 13, 0x1e293b, 1).setStrokeStyle(1.5, 0x14b8a6, 1);
    const bEyeL = this.add.circle(-3, -1, 2, 0x22d3ee, 1);
    const bEyeR = this.add.circle(3, -1, 2, 0x22d3ee, 1);
    const bAnt = this.add.circle(0, -9, 2.5, 0xfbbf24, 1);
    this.botCompanion.add([bBody, bEyeL, bEyeR, bAnt]);

    this.runnerLayer.add([this.playerGroup, this.botCompanion]);
  }

  shiftLane(delta) {
    if (this.gameOver) return;
    const next = Phaser.Math.Clamp(this.lane + delta, 0, 2);
    if (next !== this.lane) {
      this.lane = next;
      playLock();
    }
  }

  triggerJump() {
    if (this.gameOver || this.jumpOffset > 2) return;
    this.jumpVel = 520;
    this.slideUntil = 0;
  }

  triggerSlide() {
    if (this.gameOver) return;
    this.slideUntil = this.time.now + 650;
    if (this.jumpOffset > 0) this.jumpVel = -450;
  }

  project(laneFloat, z) {
    const { width, height } = this.scale;
    const horizonY = Math.max(120, height * 0.22);
    const playerY = height - 105;
    const easedZ = Math.pow(Math.max(0, z), 1.45);
    const y = horizonY + (playerY - horizonY) * easedZ;
    const roadHalfW = (width * 0.06) + (width * 0.34) * easedZ;
    const laneOffset = (laneFloat - 1) * (roadHalfW * 0.64);
    const x = width * 0.5 + laneOffset;
    const scale = 0.22 + 0.95 * easedZ;
    return { x, y, roadHalfW, scale, easedZ };
  }

  spawnWave() {
    if (this.distance >= this.nextGateDist) {
      const gateDef = AI_GATES[this.gateIndex % AI_GATES.length];
      this.gateIndex++;
      this.nextGateDist = this.distance + 135;
      this.nextSpawnDist = this.distance + 38;
      this.entities.push({
        kind: "gate",
        z: 0.02,
        gate: gateDef,
        resolved: false,
      });
      return;
    }

    this.nextSpawnDist = this.distance + Phaser.Math.Between(16, 25);
    const lanePick = Phaser.Math.Between(0, 2);
    const roll = Math.random();

    if (roll < 0.48) {
      // Coin ribbon (3 coins)
      for (let i = 0; i < 3; i++) {
        this.entities.push({ kind: "coin", lane: lanePick, z: 0.02 - i * 0.055, resolved: false });
      }
    } else if (roll < 0.78) {
      this.entities.push({ kind: "barrier", lane: lanePick, z: 0.02, resolved: false });
      const altLane = (lanePick + 1) % 3;
      this.entities.push({ kind: "coin", lane: altLane, z: 0.02, resolved: false });
    } else {
      this.entities.push({ kind: "beam", lane: lanePick, z: 0.02, resolved: false });
    }
  }

  spawnBurst(x, y, color, textLabel) {
    for (let i = 0; i < 8; i++) {
      const p = this.add.circle(x, y, 4.5, color, 0.95);
      this.fxLayer.add(p);
      const a = (Math.PI * 2 * i) / 8;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(a) * 52,
        y: y + Math.sin(a) * 52,
        alpha: 0,
        duration: 380,
        onComplete: () => p.destroy(),
      });
    }
    if (textLabel) {
      const txt = this.add
        .text(x, y - 24, textLabel, {
          fontFamily: "Chakra Petch, sans-serif",
          fontSize: "17px",
          fontStyle: "bold",
          color: color === 0xfbbf24 ? "#FBBF24" : "#34D399",
          stroke: "#020617",
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      this.fxLayer.add(txt);
      this.tweens.add({
        targets: txt,
        y: y - 72,
        alpha: 0,
        duration: 750,
        onComplete: () => txt.destroy(),
      });
    }
  }

  takeDamage(reason) {
    if (this.time.now < this.invulnUntil) return;
    this.invulnUntil = this.time.now + 1100;
    this.hearts = Math.max(0, this.hearts - 1);
    this.cameras.main.shake(180, 0.01);
    playResult(false);
    this.banner = reason;
    this.bannerTone = "danger";
    if (this.hearts <= 0) {
      this.gameOver = true;
      this.banner = "Shields depleted! Review your Sprint stats or run again!";
    }
    this.emitHud();
  }

  emitHud() {
    const activeGateEntity = this.entities.find((e) => e.kind === "gate" && !e.resolved && e.z > 0.05);
    gameEvents.emit("runner:hud", {
      hearts: this.hearts,
      distance: Math.floor(this.distance),
      coins: this.coins,
      xp: this.xp,
      gatesCleared: this.gatesCleared,
      gameOver: this.gameOver,
      banner: this.banner,
      bannerTone: this.bannerTone,
      activeGate: activeGateEntity ? activeGateEntity.gate : null,
    });
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    const { width, height } = this.scale;

    if (!this.gameOver) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.left) || Phaser.Input.Keyboard.JustDown(this.keys.aLeft)) {
        this.shiftLane(-1);
      }
      if (Phaser.Input.Keyboard.JustDown(this.keys.right) || Phaser.Input.Keyboard.JustDown(this.keys.aRight)) {
        this.shiftLane(1);
      }
      if (
        Phaser.Input.Keyboard.JustDown(this.keys.up) ||
        Phaser.Input.Keyboard.JustDown(this.keys.aUp) ||
        Phaser.Input.Keyboard.JustDown(this.keys.space)
      ) {
        this.triggerJump();
      }
      if (Phaser.Input.Keyboard.JustDown(this.keys.down) || Phaser.Input.Keyboard.JustDown(this.keys.aDown)) {
        this.triggerSlide();
      }

      this.speed = Math.min(0.95, 0.54 + this.distance * 0.00055);
      this.distance += this.speed * dt * 32;
      this.trackOffset = (this.trackOffset + this.speed * dt * 5) % 1;

      if (this.distance >= this.nextSpawnDist) {
        this.spawnWave();
      }

      // Jump physics
      if (this.jumpOffset > 0 || this.jumpVel !== 0) {
        this.jumpOffset += this.jumpVel * dt;
        this.jumpVel -= 1450 * dt;
        if (this.jumpOffset <= 0) {
          this.jumpOffset = 0;
          this.jumpVel = 0;
        }
      }
    }

    // Smooth lane lerp
    this.visualLane += (this.lane - this.visualLane) * Math.min(1, dt * 14);

    // Draw Temple Run Corridor
    const g = this.gfx;
    g.clear();

    // Sky & horizon backdrop
    g.fillGradientStyle(0x060b1c, 0x0b132b, 0x141d38, 0x1c2541, 1);
    g.fillRect(0, 0, width, height);

    const topP = this.project(1, 0);
    const botP = this.project(1, 1.05);

    // Temple corridor ground trapezoid
    g.fillStyle(0x16223d, 1);
    g.fillPoints(
      [
        { x: topP.x - topP.roadHalfW, y: topP.y },
        { x: topP.x + topP.roadHalfW, y: topP.y },
        { x: botP.x + botP.roadHalfW, y: botP.y },
        { x: botP.x - botP.roadHalfW, y: botP.y },
      ],
      true,
    );

    // Glowing temple edges & lane dividers
    g.lineStyle(3, 0x14b8a6, 0.85);
    g.lineBetween(topP.x - topP.roadHalfW, topP.y, botP.x - botP.roadHalfW, botP.y);
    g.lineBetween(topP.x + topP.roadHalfW, topP.y, botP.x + botP.roadHalfW, botP.y);

    g.lineStyle(1.5, 0x38bdf8, 0.35);
    for (const div of [0.5, 1.5]) {
      const tDiv = this.project(div, 0);
      const bDiv = this.project(div, 1.05);
      g.lineBetween(tDiv.x, tDiv.y, bDiv.x, bDiv.y);
    }

    // Scrolling temple stone slats + side torches
    for (let i = 0; i < 10; i++) {
      const zSlat = ((i / 10) + this.trackOffset * 0.1) % 1;
      const pSlat = this.project(1, zSlat);
      g.lineStyle(1.2, 0x334155, 0.45 * zSlat);
      g.lineBetween(pSlat.x - pSlat.roadHalfW, pSlat.y, pSlat.x + pSlat.roadHalfW, pSlat.y);

      const torchSize = 3 + 7 * pSlat.scale;
      g.fillStyle(0xf59e0b, 0.75 * zSlat);
      g.fillCircle(pSlat.x - pSlat.roadHalfW - 14 * pSlat.scale, pSlat.y - 18 * pSlat.scale, torchSize);
      g.fillCircle(pSlat.x + pSlat.roadHalfW + 14 * pSlat.scale, pSlat.y - 18 * pSlat.scale, torchSize);
    }

    // Update & render advancing entities (back-to-front sorted)
    const isSliding = time < this.slideUntil;
    this.entities.sort((a, b) => a.z - b.z);

    for (const ent of this.entities) {
      if (!this.gameOver) {
        ent.z += this.speed * dt;
      }
      if (ent.z < 0 || ent.z > 1.15) continue;

      if (ent.kind === "gate") {
        // Draw 3-lane glowing AI checkpoint gates
        for (let ln = 0; ln < 3; ln++) {
          const gp = this.project(ln, ent.z);
          const isChosen = ln === this.lane;
          const gateW = 62 * gp.scale;
          const gateH = 74 * gp.scale;
          const col = ent.resolved
            ? ln === ent.gate.correctLane
              ? 0x22c55e
              : 0x64748b
            : isChosen
              ? 0xfbbf24
              : 0x38bdf8;
          g.fillStyle(col, ent.resolved ? 0.18 : 0.25);
          g.lineStyle(2.5, col, 0.9);
          g.fillRect(gp.x - gateW * 0.5, gp.y - gateH, gateW, gateH);
          g.strokeRect(gp.x - gateW * 0.5, gp.y - gateH, gateW, gateH);
        }

        if (!ent.resolved && ent.z >= 0.93) {
          ent.resolved = true;
          const chosenP = this.project(this.lane, 0.95);
          if (this.lane === ent.gate.correctLane) {
            this.gatesCleared++;
            this.xp += 50;
            this.coins += 20;
            this.hearts = Math.min(3, this.hearts + 1);
            this.banner = `SMASHED AI GATE! ${ent.gate.why}`;
            this.bannerTone = "success";
            playLevelUp();
            this.spawnBurst(chosenP.x, chosenP.y - 28, 0x34d399, "GATE SMASHED +50 XP!");
          } else {
            this.spawnBurst(chosenP.x, chosenP.y - 28, 0xf43f5e);
            this.takeDamage(`Wrong Gate! ${ent.gate.why}`);
          }
        }
      } else {
        const ep = this.project(ent.lane, ent.z);
        if (ent.kind === "coin" && !ent.resolved) {
          g.fillStyle(0xfbbf24, 1);
          g.lineStyle(2, 0xfef3c7, 0.9);
          const r = 13 * ep.scale;
          g.fillCircle(ep.x, ep.y - 20 * ep.scale, r);
          g.strokeCircle(ep.x, ep.y - 20 * ep.scale, r);
        } else if (ent.kind === "barrier") {
          const w = 52 * ep.scale;
          const h = 42 * ep.scale;
          g.fillStyle(0xf43f5e, 0.9);
          g.lineStyle(2, 0xfda4af, 1);
          g.fillRect(ep.x - w * 0.5, ep.y - h, w, h);
          g.strokeRect(ep.x - w * 0.5, ep.y - h, w, h);
        } else if (ent.kind === "beam") {
          const w = 64 * ep.scale;
          const h = 16 * ep.scale;
          g.fillStyle(0xa855f7, 0.92);
          g.lineStyle(2, 0xe9d5ff, 1);
          g.fillRect(ep.x - w * 0.5, ep.y - 54 * ep.scale, w, h);
          g.strokeRect(ep.x - w * 0.5, ep.y - 54 * ep.scale, w, h);
        }

        // Collision check near player plane (z in 0.92..1.03)
        if (!ent.resolved && ent.z >= 0.92 && ent.z <= 1.03 && Math.abs(this.visualLane - ent.lane) < 0.45) {
          if (ent.kind === "coin") {
            ent.resolved = true;
            this.coins += 3;
            this.xp += 4;
            playCoin();
            this.spawnBurst(ep.x, ep.y - 20, 0xfbbf24, "+3🪙");
          } else if (ent.kind === "barrier" && this.jumpOffset < 36) {
            ent.resolved = true;
            this.spawnBurst(ep.x, ep.y - 20, 0xf43f5e);
            this.takeDamage("Hit Firewall Barrier! Press W / Space to Jump or A/D to dodge.");
          } else if (ent.kind === "beam" && !isSliding && this.jumpOffset < 42) {
            ent.resolved = true;
            this.spawnBurst(ep.x, ep.y - 36, 0xf43f5e);
            this.takeDamage("Clipped High Laser Beam! Press S / Down to Slide under.");
          }
        }
      }
    }

    // Prune passed entities
    this.entities = this.entities.filter((e) => e.z <= 1.12 && !(e.kind === "coin" && e.resolved));

    // Position running Explorer + pumping stride + Slide/Jump
    const pProj = this.project(this.visualLane, 0.97);
    this.playerGroup.setPosition(pProj.x, pProj.y - this.jumpOffset);
    this.playerGroup.setScale(1, isSliding ? 0.58 : 1);
    const stride = this.gameOver ? 0 : Math.sin(time * 0.018) * 6;
    this.legL.y = 14 + stride;
    this.legR.y = 14 - stride;
    this.playerGroup.alpha = time < this.invulnUntil && Math.floor(time / 80) % 2 === 0 ? 0.45 : 1;

    this.botCompanion.setPosition(
      pProj.x + 36,
      pProj.y - this.jumpOffset - 34 + Math.sin(time * 0.008) * 5,
    );

    // Throttle HUD emissions (~10Hz)
    if (!this.lastHudEmit || time - this.lastHudEmit > 90) {
      this.lastHudEmit = time;
      this.emitHud();
    }
  }
}
