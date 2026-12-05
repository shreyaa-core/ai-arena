import Phaser from "phaser";
import { playClick, playCoin, playLevelUp, playLock, playResult } from "../../utils/sound.js";
import { gameEvents } from "../gameEvents.js";

const WEAPONS = {
  pistol: { id: "pistol", name: "P1911 Tactical", damage: 22, fireMs: 320, speed: 680, spread: 0.04, pellets: 1, color: 0xfbbf24 },
  m416: { id: "m416", name: "M416 Carbine", damage: 28, fireMs: 145, speed: 820, spread: 0.05, pellets: 1, color: 0x38bdf8 },
  spas12: { id: "spas12", name: "SPAS-12 Plasma", damage: 22, fireMs: 520, speed: 640, spread: 0.22, pellets: 3, color: 0x34d399 },
  awm: { id: "awm", name: "AWM Rail Sniper", damage: 75, fireMs: 650, speed: 1120, spread: 0.01, pellets: 1, color: 0xf43f5e },
};

const BOT_CALLSIGNS = [
  "Ghost_AI", "Viper_X", "Kestrel-9", "ReaperBot", "Falcon_Ops",
  "CobraByte", "NovaRogue", "ZeroLatency", "ShadowToken", "ApexNode",
  "TitanVector", "BlitzShard", "CacheHunter", "VectorWolf", "Boss_Kronos",
];

/**
 * PUBG / Free Fire inspired Tactical Battle Royale Phaser 3 Arena.
 * Players parachute onto a 1600x1200 island, fight 15 enemy AI fighters while staying
 * inside the shrinking Blue Safe Zone, and MUST clear dynamic AI Efficiency questions
 * before executing every tactical task (Supply Drop, Medkit Heal, Airstrike, Finisher).
 */
export class BattleScene extends Phaser.Scene {
  constructor() {
    super({ key: "BattleScene" });
    this.snapshot = { alias: "GhostPilot", suitHex: 0x22c55e, visorHex: 0x38bdf8 };
    this.arenaW = 1600;
    this.arenaH = 1200;
    this.keys = null;
  }

  init(data) {
    if (data) this.snapshot = { ...this.snapshot, ...data };
  }

  create() {
    this.cameras.main.setBounds(0, 0, this.arenaW, this.arenaH);

    // Prevent Phaser from hijacking keyboard typing inside HUD modals
    if (this.input?.keyboard) {
      this.input.keyboard.disableGlobalCapture?.();
      this.input.keyboard.clearCaptures?.();
    }

    this.drawBattlefieldTerrain();

    // Dynamic graphics layers
    this.zoneGfx = this.add.graphics().setDepth(2);
    this.crateGfx = this.add.graphics().setDepth(4);
    this.entityGfx = this.add.graphics().setDepth(6);
    this.fxGfx = this.add.graphics().setDepth(8);

    // Floating camera tracker point
    this.camTarget = this.add.circle(800, 600, 2, 0x000000, 0);
    this.cameras.main.startFollow(this.camTarget, true, 0.14, 0.14);

    // Keyboard bindings (without capture steal)
    this.keys = this.input.keyboard.addKeys(
      {
        w: Phaser.Input.Keyboard.KeyCodes.W,
        a: Phaser.Input.Keyboard.KeyCodes.A,
        s: Phaser.Input.Keyboard.KeyCodes.S,
        d: Phaser.Input.Keyboard.KeyCodes.D,
        up: Phaser.Input.Keyboard.KeyCodes.UP,
        down: Phaser.Input.Keyboard.KeyCodes.DOWN,
        left: Phaser.Input.Keyboard.KeyCodes.LEFT,
        right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
        shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
        space: Phaser.Input.Keyboard.KeyCodes.SPACE,
        e: Phaser.Input.Keyboard.KeyCodes.E,
        f: Phaser.Input.Keyboard.KeyCodes.F,
        g: Phaser.Input.Keyboard.KeyCodes.G,
        h: Phaser.Input.Keyboard.KeyCodes.H,
        q: Phaser.Input.Keyboard.KeyCodes.Q,
      },
      false,
    );

    this.pointerDown = false;
    this.input.on("pointerdown", (ptr) => {
      if (this.taskPaused || this.matchOver) return;
      if (ptr.leftButtonDown()) this.pointerDown = true;
    });
    this.input.on("pointerup", () => {
      this.pointerDown = false;
    });

    this.unsubAction = gameEvents.on("battle:action", (act) => {
      if (act === "restart") {
        this.resetMatch();
      } else if (act === "task:loot_drop" || act === "task:weapon_upgrade") {
        this.requestTaskGate(act.replace("task:", ""));
      } else if (act === "task:medkit_heal") {
        this.requestTaskGate("medkit_heal");
      } else if (act === "task:airstrike") {
        this.requestTaskGate("airstrike");
      } else if (act === "task:finisher") {
        this.requestTaskGate("finisher");
      } else if (act === "fire_grenade") {
        this.throwGrenade();
      }
    });

    this.unsubGateResult = gameEvents.on("battle:task_result", (res) => {
      this.resolveTaskGate(res);
    });

    this.events.once("shutdown", () => {
      this.unsubAction?.();
      this.unsubGateResult?.();
    });

    this.resetMatch();
  }

  drawBattlefieldTerrain() {
    const bg = this.add.graphics().setDepth(0);
    // Tactical Erangel/Bermuda night-forest ground
    bg.fillStyle(0x131d19, 1);
    bg.fillRect(0, 0, this.arenaW, this.arenaH);

    // Tactical grid sectors
    bg.lineStyle(1, 0x1e2e27, 0.7);
    for (let x = 0; x <= this.arenaW; x += 100) {
      bg.lineBetween(x, 0, x, this.arenaH);
    }
    for (let y = 0; y <= this.arenaH; y += 100) {
      bg.lineBetween(0, y, this.arenaW, y);
    }

    // Asphalt crossroads & central hot-drop helipad
    bg.fillStyle(0x1e2530, 0.9);
    bg.fillRect(0, 560, this.arenaW, 80);
    bg.fillRect(760, 0, 80, this.arenaH);

    bg.lineStyle(3, 0xf59e0b, 0.25);
    bg.strokeCircle(800, 600, 125);
    bg.strokeCircle(800, 600, 62);
    this.add
      .text(800, 600, "H", {
        fontFamily: "Chakra Petch, sans-serif",
        fontSize: "48px",
        fontStyle: "bold",
        color: "#f59e0b44",
      })
      .setOrigin(0.5)
      .setDepth(1);

    // Compound tactical cover obstacles (buildings / bunkers / crates)
    this.obstacles = [
      { x: 420, y: 310, w: 120, h: 70, color: 0x293241, trim: 0x475569 },
      { x: 1080, y: 290, w: 130, h: 75, color: 0x293241, trim: 0x475569 },
      { x: 380, y: 820, w: 140, h: 68, color: 0x293241, trim: 0x475569 },
      { x: 1120, y: 830, w: 125, h: 72, color: 0x293241, trim: 0x475569 },
      { x: 640, y: 450, w: 68, h: 28, color: 0x3b2f22, trim: 0x92400e },
      { x: 910, y: 710, w: 72, h: 28, color: 0x3b2f22, trim: 0x92400e },
      { x: 650, y: 740, w: 30, h: 72, color: 0x3b2f22, trim: 0x92400e },
      { x: 930, y: 430, w: 30, h: 72, color: 0x3b2f22, trim: 0x92400e },
    ];

    for (const ob of this.obstacles) {
      bg.fillStyle(ob.color, 1);
      bg.fillRoundedRect(ob.x, ob.y, ob.w, ob.h, 6);
      bg.lineStyle(2, ob.trim, 0.85);
      bg.strokeRoundedRect(ob.x, ob.y, ob.w, ob.h, 6);
    }

    // Forest cover rings
    const trees = [
      [210, 190], [260, 480], [180, 960], [540, 160], [1020, 150],
      [1380, 220], [1420, 690], [1340, 1020], [560, 1050], [990, 1010],
    ];
    for (const [tx, ty] of trees) {
      bg.fillStyle(0x14532d, 0.85);
      bg.fillCircle(tx, ty, 28);
      bg.lineStyle(2, 0x22c55e, 0.35);
      bg.strokeCircle(tx, ty, 28);
    }
  }

  resetMatch() {
    this.player = {
      x: 800,
      y: 620,
      vx: 0,
      vy: 0,
      aimAngle: -Math.PI / 2,
      hp: 100,
      maxHp: 100,
      armor: 35,
      maxArmor: 100,
      weapon: WEAPONS.pistol,
      ammo: 42,
      medkits: 2,
      grenades: 2,
      kills: 0,
      xp: 0,
      coins: 0,
      tasksCleared: 0,
      critUntil: 0,
      dashUntil: 0,
      dashCooldownUntil: 0,
    };

    // Parachute landing drop animation (1.25s)
    this.dropAltitude = 140;
    this.taskPaused = false;
    this.pendingTask = null;
    this.matchOver = false;
    this.booyah = false;
    this.lastShotAt = 0;
    this.nextZoneDamageAt = 0;
    this.zoneCenter = { x: 800, y: 600 };
    this.zoneRadius = 860;
    this.zoneMinRadius = 210;
    this.bullets = [];
    this.explosions = [];
    this.floatingTexts = [];
    this.killFeed = ["Parachuting into AI Battlezone — loot crates & outlast 15 bots!"];

    // Spawn 4 glowing Supply Airdrop Crates & Upgrade Stations
    this.crates = [
      { id: "c1", x: 520, y: 480, kind: "loot_drop", label: "M416 Supply Drop", used: false },
      { id: "c2", x: 1090, y: 470, kind: "weapon_upgrade", label: "AWM Sniper Terminal", used: false },
      { id: "c3", x: 520, y: 780, kind: "medkit_heal", label: "Field Nano-Med Station", used: false },
      { id: "c4", x: 1080, y: 790, kind: "airstrike", label: "Orbital Airstrike Uplink", used: false },
    ];

    // Spawn 15 Enemy AI Combatants around the map perimeter & compounds
    this.bots = BOT_CALLSIGNS.map((name, idx) => {
      const ang = (idx / BOT_CALLSIGNS.length) * Math.PI * 2;
      const dist = 340 + (idx % 3) * 155;
      const isBoss = idx === BOT_CALLSIGNS.length - 1;
      return {
        id: `bot-${idx}`,
        name,
        x: Phaser.Math.Clamp(800 + Math.cos(ang) * dist, 90, this.arenaW - 90),
        y: Phaser.Math.Clamp(600 + Math.sin(ang) * dist, 90, this.arenaH - 90),
        hp: isBoss ? 140 : 65 + (idx % 3) * 15,
        maxHp: isBoss ? 140 : 65 + (idx % 3) * 15,
        speed: isBoss ? 128 : 95 + (idx % 4) * 10,
        isBoss,
        nextFireAt: 1200 + idx * 140,
        wanderAngle: ang + Math.PI,
        nextTurnAt: 0,
        alive: true,
      };
    });

    this.banner = "Touchdown! Eliminate 15 rivals. Answer AI Efficiency gates before every tactical task!";
    this.bannerTone = "info";
    this.nextHudEmit = 0;
    this.emitHudSnapshot(true);
  }

  collidesObstacle(x, y, r = 16) {
    for (const ob of this.obstacles) {
      if (x + r > ob.x && x - r < ob.x + ob.w && y + r > ob.y && y - r < ob.y + ob.h) {
        return true;
      }
    }
    return false;
  }

  nearestInteractiveCrate() {
    let best = null;
    let bestD = 92;
    for (const c of this.crates) {
      if (c.used) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, c.x, c.y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  requestTaskGate(taskType, crateRef = null) {
    if (this.taskPaused || this.matchOver || this.dropAltitude > 5) return;

    if (taskType === "medkit_heal" && this.player.medkits <= 0 && !crateRef) {
      this.banner = "Out of Medkits! Loot a Supply Crate to restock!";
      this.bannerTone = "danger";
      return;
    }

    this.taskPaused = true;
    this.pointerDown = false;
    this.pendingTask = { taskType, crateId: crateRef?.id || null };
    playClick();

    const aliveCount = this.bots.filter((b) => b.alive).length + 1;
    gameEvents.emit("battle:task_gate", {
      taskType,
      difficulty: aliveCount <= 6 ? "elite" : "standard",
      combatContext: `Survivors: ${aliveCount}/16, HP: ${Math.round(this.player.hp)}, Weapon: ${this.player.weapon.name}, ZoneRadius: ${Math.round(this.zoneRadius)}m`,
    });
  }

  resolveTaskGate({ taskType, correct }) {
    const crate = this.pendingTask?.crateId
      ? this.crates.find((c) => c.id === this.pendingTask.crateId)
      : null;
    this.pendingTask = null;
    this.taskPaused = false;

    if (!correct) {
      playResult(false);
      this.player.hp = Math.max(8, this.player.hp - 10);
      this.banner = "AI Efficiency Gate FAILED! Tactical backlash (-10 HP) — check explanation!";
      this.bannerTone = "danger";
      this.spawnText(this.player.x, this.player.y - 26, "GATE JAM -10 HP", "#fb7185");
      this.emitHudSnapshot(true);
      return;
    }

    playLevelUp();
    this.player.tasksCleared += 1;
    this.player.xp += 35;
    this.player.coins += 15;
    if (crate) crate.used = true;

    if (taskType === "loot_drop") {
      this.player.weapon = this.player.weapon.id === "pistol" ? WEAPONS.m416 : WEAPONS.spas12;
      this.player.ammo += 40;
      this.player.armor = Math.min(this.player.maxArmor, this.player.armor + 35);
      this.player.medkits += 1;
      this.player.grenades += 1;
      this.banner = `AIRDROP UNLOCKED! Equipped ${this.player.weapon.name} +40 Ammo +35 Armor!`;
      this.spawnText(this.player.x, this.player.y - 30, `${this.player.weapon.name} EQUIPPED!`, "#fbbf24");
    } else if (taskType === "weapon_upgrade") {
      this.player.weapon = WEAPONS.awm;
      this.player.ammo += 25;
      this.player.critUntil = this.time.now + 10000;
      this.banner = "AWM RAIL SNIPER ONLINE! +25 AP Rounds & 10s Critical Surge!";
      this.spawnText(this.player.x, this.player.y - 30, "AWM SNIPER + CRIT SURGE!", "#f43f5e");
    } else if (taskType === "medkit_heal") {
      if (!crate) this.player.medkits = Math.max(0, this.player.medkits - 1);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 48);
      this.player.armor = Math.min(this.player.maxArmor, this.player.armor + 25);
      this.banner = "NANO-MEDKIT APPLIED! +48 HP & +25 Kevlar Armor restored!";
      this.spawnText(this.player.x, this.player.y - 30, "+48 HP +25 ARMOR", "#34d399");
    } else if (taskType === "airstrike") {
      const targets = this.bots
        .filter((b) => b.alive)
        .sort(
          (a, b) =>
            Phaser.Math.Distance.Between(this.player.x, this.player.y, a.x, a.y) -
            Phaser.Math.Distance.Between(this.player.x, this.player.y, b.x, b.y),
        )
        .slice(0, 3);
      for (const b of targets) {
        this.spawnExplosion(b.x, b.y, 85);
        this.damageBot(b, 80, "Airstrike");
      }
      this.banner = `ORBITAL AIRSTRIKE HIT ${targets.length} TARGETS! (+35 XP)`;
      this.spawnText(this.player.x, this.player.y - 30, "AIRSTRIKE DEPLOYED!", "#38bdf8");
    } else if (taskType === "finisher") {
      this.player.critUntil = this.time.now + 7000;
      this.spawnExplosion(this.player.x, this.player.y, 110, 0xf59e0b);
      let hits = 0;
      for (const b of this.bots) {
        if (!b.alive) continue;
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, b.x, b.y) < 165) {
          this.damageBot(b, 95, "Tactical Finisher");
          hits++;
        }
      }
      this.banner = hits
        ? `FINISHER SHOCKWAVE! Struck ${hits} nearby fighters + 7s Rapid Overdrive!`
        : "OVERDRIVE SURGE! +50% Crit Damage active for 7 seconds!";
      this.spawnText(this.player.x, this.player.y - 30, "FINISHER OVERDRIVE!", "#f59e0b");
    }

    this.bannerTone = "success";
    this.emitHudSnapshot(true);
  }

  throwGrenade() {
    if (this.taskPaused || this.matchOver || this.dropAltitude > 5) return;
    if (this.player.grenades <= 0) {
      this.banner = "No Frag Grenades left — loot an Airdrop Crate!";
      this.bannerTone = "danger";
      return;
    }
    this.player.grenades -= 1;
    const tx = Phaser.Math.Clamp(this.player.x + Math.cos(this.player.aimAngle) * 190, 40, this.arenaW - 40);
    const ty = Phaser.Math.Clamp(this.player.y + Math.sin(this.player.aimAngle) * 190, 40, this.arenaH - 40);
    this.spawnExplosion(tx, ty, 120, 0xf97316);
    playLock();
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (Phaser.Math.Distance.Between(tx, ty, b.x, b.y) <= 135) {
        this.damageBot(b, 85, "Frag Grenade");
      }
    }
    this.emitHudSnapshot(true);
  }

  firePlayerWeapon(time) {
    if (time - this.lastShotAt < this.player.weapon.fireMs) return;
    if (this.player.ammo <= 0) {
      if (this.player.weapon.id !== "pistol") {
        this.player.weapon = WEAPONS.pistol;
        this.player.ammo = 24;
        this.banner = "Primary ammo empty — switched to Tactical Sidearm!";
      } else {
        this.player.ammo = 16; // Emergency sidearm mag
      }
    }
    this.lastShotAt = time;
    this.player.ammo = Math.max(0, this.player.ammo - 1);
    playClick();

    const w = this.player.weapon;
    const isCrit = time < this.player.critUntil;
    for (let i = 0; i < w.pellets; i++) {
      const ang = this.player.aimAngle + (Math.random() - 0.5) * w.spread;
      this.bullets.push({
        fromPlayer: true,
        x: this.player.x + Math.cos(ang) * 20,
        y: this.player.y + Math.sin(ang) * 20,
        vx: Math.cos(ang) * w.speed,
        vy: Math.sin(ang) * w.speed,
        damage: isCrit ? Math.round(w.damage * 1.45) : w.damage,
        color: isCrit ? 0xf59e0b : w.color,
        life: 1.15,
      });
    }
  }

  damageBot(bot, amount, via = "Rifle") {
    if (!bot.alive) return;
    bot.hp -= amount;
    this.spawnText(bot.x, bot.y - 20, `-${amount}`, "#facc15");
    if (bot.hp <= 0) {
      bot.alive = false;
      this.player.kills += 1;
      this.player.xp += bot.isBoss ? 120 : 40;
      this.player.coins += bot.isBoss ? 40 : 12;
      this.player.ammo += 14;
      playCoin();
      this.spawnExplosion(bot.x, bot.y, 48, 0x22c55e);

      const remaining = this.bots.filter((b) => b.alive).length;
      const msg = `${this.snapshot.alias} eliminated ${bot.name} (${via}) · ${remaining + 1} Left`;
      this.killFeed = [msg, ...this.killFeed.slice(0, 3)];
      this.banner = msg;
      this.bannerTone = "success";

      if (remaining === 0) {
        this.matchOver = true;
        this.booyah = true;
        this.player.xp += 180;
        this.player.coins += 75;
        playLevelUp();
        this.banner = "BOOYAH! #1 LAST FIGHTER STANDING — WINNER WINNER AI DINNER!";
        this.emitHudSnapshot(true);
      }
    }
  }

  damagePlayer(amount) {
    if (this.matchOver || this.taskPaused) return;
    let remainingDmg = amount;
    if (this.player.armor > 0) {
      const absorbed = Math.min(this.player.armor, Math.ceil(amount * 0.55));
      this.player.armor -= absorbed;
      remainingDmg -= absorbed;
    }
    this.player.hp = Math.max(0, this.player.hp - remainingDmg);
    if (this.player.hp <= 0) {
      this.matchOver = true;
      this.booyah = false;
      playResult(false);
      this.banner = `Eliminated at Rank #${this.bots.filter((b) => b.alive).length + 1}!`;
      this.bannerTone = "danger";
      this.emitHudSnapshot(true);
    }
  }

  spawnExplosion(x, y, radius = 64, color = 0xf59e0b) {
    this.explosions.push({ x, y, radius, color, life: 0.42, maxLife: 0.42 });
  }

  spawnText(x, y, msg, color = "#fef08a") {
    const txt = this.add
      .text(x, y, msg, {
        fontFamily: "Share Tech Mono, monospace",
        fontSize: "13px",
        fontStyle: "bold",
        color,
      })
      .setOrigin(0.5)
      .setDepth(10);
    this.floatingTexts.push({ obj: txt, vy: -34, life: 0.85 });
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000);

    // Animate parachute drop entry
    if (this.dropAltitude > 0) {
      this.dropAltitude = Math.max(0, this.dropAltitude - 115 * dt);
    }

    if (!this.taskPaused && !this.matchOver && this.dropAltitude <= 5) {
      // Movement input
      let mx = 0;
      let my = 0;
      if (this.keys.a.isDown || this.keys.left.isDown) mx -= 1;
      if (this.keys.d.isDown || this.keys.right.isDown) mx += 1;
      if (this.keys.w.isDown || this.keys.up.isDown) my -= 1;
      if (this.keys.s.isDown || this.keys.down.isDown) my += 1;

      if (Phaser.Input.Keyboard.JustDown(this.keys.shift) && time > this.player.dashCooldownUntil) {
        this.player.dashUntil = time + 260;
        this.player.dashCooldownUntil = time + 1300;
      }

      const speed = time < this.player.dashUntil ? 440 : 235;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        const nx = this.player.x + (mx / len) * speed * dt;
        const ny = this.player.y + (my / len) * speed * dt;
        if (!this.collidesObstacle(nx, this.player.y, 16)) {
          this.player.x = Phaser.Math.Clamp(nx, 30, this.arenaW - 30);
        }
        if (!this.collidesObstacle(this.player.x, ny, 16)) {
          this.player.y = Phaser.Math.Clamp(ny, 30, this.arenaH - 30);
        }
      }

      // Aim toward mouse cursor in world coords
      const ptr = this.input.activePointer;
      const worldMouseX = ptr.x + this.cameras.main.scrollX;
      const worldMouseY = ptr.y + this.cameras.main.scrollY;
      this.player.aimAngle = Math.atan2(worldMouseY - this.player.y, worldMouseX - this.player.x);

      // Shoot
      if (this.pointerDown || this.keys.space.isDown) {
        this.firePlayerWeapon(time);
      }

      // Gated Combat Tasks via hotkeys
      if (Phaser.Input.Keyboard.JustDown(this.keys.e)) {
        const near = this.nearestInteractiveCrate();
        this.requestTaskGate(near ? near.kind : "loot_drop", near);
      }
      if (Phaser.Input.Keyboard.JustDown(this.keys.h)) this.requestTaskGate("medkit_heal");
      if (Phaser.Input.Keyboard.JustDown(this.keys.q)) this.requestTaskGate("airstrike");
      if (Phaser.Input.Keyboard.JustDown(this.keys.f)) this.requestTaskGate("finisher");
      if (Phaser.Input.Keyboard.JustDown(this.keys.g)) this.throwGrenade();

      // Shrink Blue Safe Zone steadily
      if (this.zoneRadius > this.zoneMinRadius) {
        this.zoneRadius = Math.max(this.zoneMinRadius, this.zoneRadius - 7.5 * dt);
      }
      const distFromCenter = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        this.zoneCenter.x,
        this.zoneCenter.y,
      );
      if (distFromCenter > this.zoneRadius && time > this.nextZoneDamageAt) {
        this.nextZoneDamageAt = time + 1000;
        this.damagePlayer(5);
        this.banner = "WARNING: OUTSIDE BLUE SAFE ZONE! Sprint inside the circle!";
        this.bannerTone = "danger";
      }

      // Enemy AI Bots update
      for (const b of this.bots) {
        if (!b.alive) continue;
        const dPlayer = Phaser.Math.Distance.Between(b.x, b.y, this.player.x, this.player.y);
        const dZone = Phaser.Math.Distance.Between(b.x, b.y, this.zoneCenter.x, this.zoneCenter.y);

        let dirAngle = b.wanderAngle;
        if (dZone > this.zoneRadius * 0.88) {
          dirAngle = Math.atan2(this.zoneCenter.y - b.y, this.zoneCenter.x - b.x);
        } else if (dPlayer < 460) {
          dirAngle = Math.atan2(this.player.y - b.y, this.player.x - b.x);
        } else if (time > b.nextTurnAt) {
          b.nextTurnAt = time + 1400 + Math.random() * 1400;
          b.wanderAngle += (Math.random() - 0.5) * 2.1;
          dirAngle = b.wanderAngle;
        }

        const moveMul = dPlayer < 170 ? 0.3 : 1;
        const bnx = b.x + Math.cos(dirAngle) * b.speed * moveMul * dt;
        const bny = b.y + Math.sin(dirAngle) * b.speed * moveMul * dt;
        if (!this.collidesObstacle(bnx, b.y, 15)) b.x = Phaser.Math.Clamp(bnx, 40, this.arenaW - 40);
        if (!this.collidesObstacle(b.x, bny, 15)) b.y = Phaser.Math.Clamp(bny, 40, this.arenaH - 40);

        if (dPlayer < 410 && time > b.nextFireAt) {
          b.nextFireAt = time + (b.isBoss ? 950 : 1450) + Math.random() * 650;
          const aim = Math.atan2(this.player.y - b.y, this.player.x - b.x) + (Math.random() - 0.5) * 0.2;
          this.bullets.push({
            fromPlayer: false,
            x: b.x + Math.cos(aim) * 18,
            y: b.y + Math.sin(aim) * 18,
            vx: Math.cos(aim) * 430,
            vy: Math.sin(aim) * 430,
            damage: b.isBoss ? 12 : 7,
            color: 0xf97316,
            life: 1.25,
          });
        }
      }

      // Bullets update
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const bul = this.bullets[i];
        bul.x += bul.vx * dt;
        bul.y += bul.vy * dt;
        bul.life -= dt;
        if (bul.life <= 0 || this.collidesObstacle(bul.x, bul.y, 3)) {
          this.bullets.splice(i, 1);
          continue;
        }
        if (bul.fromPlayer) {
          let hit = false;
          for (const b of this.bots) {
            if (b.alive && Phaser.Math.Distance.Between(bul.x, bul.y, b.x, b.y) < (b.isBoss ? 24 : 18)) {
              this.damageBot(b, bul.damage, this.player.weapon.name);
              hit = true;
              break;
            }
          }
          if (hit) this.bullets.splice(i, 1);
        } else if (Phaser.Math.Distance.Between(bul.x, bul.y, this.player.x, this.player.y) < 17) {
          this.damagePlayer(bul.damage);
          this.bullets.splice(i, 1);
        }
      }
    }

    // Visual effects & floating text update
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) this.explosions.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      f.obj.y += f.vy * dt;
      f.obj.setAlpha(Math.max(0, f.life / 0.85));
      if (f.life <= 0) {
        f.obj.destroy();
        this.floatingTexts.splice(i, 1);
      }
    }

    this.camTarget.setPosition(this.player.x, this.player.y);
    this.renderEntities(time);

    if (time > this.nextHudEmit) {
      this.nextHudEmit = time + 120;
      this.emitHudSnapshot(false);
    }
  }

  renderEntities(time) {
    // 1. Blue Safe Zone Ring
    this.zoneGfx.clear();
    this.zoneGfx.lineStyle(4, 0x38bdf8, 0.88);
    this.zoneGfx.strokeCircle(this.zoneCenter.x, this.zoneCenter.y, this.zoneRadius);
    this.zoneGfx.lineStyle(2, 0xef4444, 0.25);
    this.zoneGfx.strokeCircle(this.zoneCenter.x, this.zoneCenter.y, this.zoneRadius + 14);

    // 2. Supply Crates & Tactical Stations
    this.crateGfx.clear();
    for (const c of this.crates) {
      if (c.used) continue;
      const pulse = 0.55 + 0.35 * Math.sin(time * 0.008);
      const col = c.kind === "medkit_heal" ? 0x22c55e : c.kind === "airstrike" ? 0x38bdf8 : 0xf59e0b;
      this.crateGfx.fillStyle(col, 0.22 * pulse);
      this.crateGfx.fillCircle(c.x, c.y, 28);
      this.crateGfx.fillStyle(0x1e293b, 1);
      this.crateGfx.fillRoundedRect(c.x - 14, c.y - 14, 28, 28, 5);
      this.crateGfx.lineStyle(2.5, col, 0.95);
      this.crateGfx.strokeRoundedRect(c.x - 14, c.y - 14, 28, 28, 5);
    }

    // 3. Fighters & Player + Bullets
    const g = this.entityGfx;
    g.clear();

    // Bots
    for (const b of this.bots) {
      if (!b.alive) continue;
      const r = b.isBoss ? 22 : 16;
      g.fillStyle(0x000000, 0.4);
      g.fillEllipse(b.x, b.y + r, r * 1.4, r * 0.6);
      g.fillStyle(b.isBoss ? 0xdc2626 : 0xb91c1c, 1);
      g.lineStyle(2.5, b.isBoss ? 0xfbbf24 : 0xfca5a5, 0.9);
      g.fillCircle(b.x, b.y, r);
      g.strokeCircle(b.x, b.y, r);

      // Bot HP bar
      const pct = Math.max(0, b.hp / b.maxHp);
      g.fillStyle(0x0f172a, 0.9);
      g.fillRect(b.x - 18, b.y - r - 10, 36, 5);
      g.fillStyle(b.isBoss ? 0xf59e0b : 0xef4444, 1);
      g.fillRect(b.x - 18, b.y - r - 10, 36 * pct, 5);
    }

    // Bullets
    for (const bul of this.bullets) {
      g.fillStyle(bul.color, 1);
      g.fillCircle(bul.x, bul.y, bul.fromPlayer ? 4.5 : 4);
    }

    // Player Operator
    const py = this.player.y - this.dropAltitude;
    g.fillStyle(0x000000, 0.45);
    g.fillEllipse(this.player.x, this.player.y + 16, 26, 10);

    // Parachute canopy while dropping in
    if (this.dropAltitude > 5) {
      g.lineStyle(1.5, 0xe2e8f0, 0.85);
      g.lineBetween(this.player.x, py, this.player.x - 24, py - 34);
      g.lineBetween(this.player.x, py, this.player.x + 24, py - 34);
      g.fillStyle(0xf59e0b, 0.95);
      g.fillEllipse(this.player.x, py - 38, 54, 22);
    } else {
      // Tactical laser aim sight
      g.lineStyle(1.5, 0x22c55e, 0.35);
      g.lineBetween(
        this.player.x,
        py,
        this.player.x + Math.cos(this.player.aimAngle) * 140,
        py + Math.sin(this.player.aimAngle) * 140,
      );
    }

    g.fillStyle(this.snapshot.suitHex || 0x22c55e, 1);
    g.lineStyle(3, 0xfef3c7, 0.95);
    g.fillCircle(this.player.x, py, 16);
    g.strokeCircle(this.player.x, py, 16);

    // Gun barrel pointing along aimAngle
    g.lineStyle(5, 0x94a3b8, 1);
    g.lineBetween(
      this.player.x + Math.cos(this.player.aimAngle) * 10,
      py + Math.sin(this.player.aimAngle) * 10,
      this.player.x + Math.cos(this.player.aimAngle) * 26,
      py + Math.sin(this.player.aimAngle) * 26,
    );

    // Explosions
    this.fxGfx.clear();
    for (const ex of this.explosions) {
      const a = Math.max(0, ex.life / ex.maxLife);
      this.fxGfx.fillStyle(ex.color, 0.35 * a);
      this.fxGfx.fillCircle(ex.x, ex.y, ex.radius * (1.2 - a * 0.4));
      this.fxGfx.lineStyle(3, 0xfef08a, 0.8 * a);
      this.fxGfx.strokeCircle(ex.x, ex.y, ex.radius * (1.2 - a * 0.4));
    }
  }

  emitHudSnapshot(force = false) {
    const aliveBots = this.bots.filter((b) => b.alive);
    const nearCrate = this.nearestInteractiveCrate();
    const hudData = {
      hp: Math.round(this.player.hp),
      maxHp: this.player.maxHp,
      armor: Math.round(this.player.armor),
      maxArmor: this.player.maxArmor,
      weaponName: this.player.weapon.name,
      ammo: this.player.ammo,
      medkits: this.player.medkits,
      grenades: this.player.grenades,
      kills: this.player.kills,
      aliveCount: aliveBots.length + (this.player.hp > 0 ? 1 : 0),
      xp: this.player.xp,
      coins: this.player.coins,
      tasksCleared: this.player.tasksCleared,
      nearCrateLabel: nearCrate ? nearCrate.label : null,
      zoneRadius: Math.round(this.zoneRadius),
      playerPos: { x: Math.round(this.player.x), y: Math.round(this.player.y) },
      botsPos: aliveBots.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y), isBoss: b.isBoss })),
      killFeed: this.killFeed,
      banner: this.banner,
      bannerTone: this.bannerTone,
      matchOver: this.matchOver,
      booyah: this.booyah,
      taskPaused: this.taskPaused,
    };
    if (force || true) {
      gameEvents.emit("battle:hud", hudData);
    }
  }
}
