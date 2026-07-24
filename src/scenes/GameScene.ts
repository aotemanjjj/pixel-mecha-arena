import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, GROUND_Y, MECHA_CONFIG, MATCH_CONFIG, Colors, GameMode } from '../config';
import { Mecha } from '../entities/Mecha';
import { Projectile } from '../entities/Projectile';
import { InputManager } from '../systems/InputManager';
import { AIController } from '../systems/AIController';
import { getMatchStatus, recordWin } from '../logic/match';

interface Scores { p1: number; p2: number; }

/**
 * GameScene
 * ---------
 * 主战斗场景。
 * 负责：场景搭建、动画注册、战斗循环 (输入/AI → 状态 → 近战/投射物判定)、
 *       回合制三局两胜流程、KO 横幅与下一局衔接。
 */
export class GameScene extends Phaser.Scene {
  private p1!: Mecha;
  private p2!: Mecha;
  private projectiles!: Phaser.Physics.Arcade.Group;
  private inputMgr!: InputManager;
  private ai!: AIController | null;
  private mode: GameMode = 'pvp';

  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private guardBreakFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private banner!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;

  private scores: Scores = { p1: 0, p2: 0 };
  private roundOver = false;
  private roundIndex = 0;

  constructor() {
    super('Game');
  }

  create(data: { fresh?: boolean }): void {
    this.mode = (this.registry.get('mode') as GameMode) ?? 'pvp';
    if (data.fresh || this.registry.get('scores') == null) {
      this.scores = { p1: 0, p2: 0 };
    } else {
      this.scores = this.registry.get('scores') as Scores;
    }
    this.registry.set('scores', this.scores);

    this.roundOver = false;
    this.roundIndex = 0;

    // ---- 场景背景 ----
    this.add.image(0, 0, 'bg').setOrigin(0, 0).setDepth(0);
    this.add.image(0, GROUND_Y, 'ground').setOrigin(0, 0).setDepth(1);
    this.physics.world.setBounds(0, -200, GAME_WIDTH, GAME_HEIGHT + 200);

    // ---- 动画 ----
    this.createAnims('p1');
    this.createAnims('p2');

    // ---- 角色 ----
    this.p1 = new Mecha(this, GAME_WIDTH * 0.3, GROUND_Y - 18, 1);
    this.p2 = new Mecha(this, GAME_WIDTH * 0.7, GROUND_Y - 18, 2);

    // ---- 投射物组 ----
    this.projectiles = this.physics.add.group({ runChildUpdate: false });
    const spawnProjectile = (m: Mecha) => {
      const px = m.x + m.facing * 22;
      const py = m.y - 6;
      const proj = new Projectile(this, px, py, m.facing, m.pid);
      this.projectiles.add(proj);
    };
    this.p1.onShoot = spawnProjectile;
    this.p2.onShoot = spawnProjectile;

    // 投射物 ↔ 敌对机甲碰撞
    this.physics.add.overlap(this.projectiles, this.p1, (_obj, _me) => {
      const proj = _obj as Projectile;
      if (proj && proj.active && (proj as any).destroyProjectile) {
        this.onProjectileHit(proj, this.p1);
      }
    });
    this.physics.add.overlap(this.projectiles, this.p2, (_obj, _me) => {
      const proj = _obj as Projectile;
      if (proj && proj.active && (proj as any).destroyProjectile) {
        this.onProjectileHit(proj, this.p2);
      }
    });

    // ---- 输入 / AI ----
    this.inputMgr = new InputManager(this);
    this.ai = this.mode === 'pve' ? new AIController(this.p2, this.p1) : null;

    // ---- 粒子 ----
    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 60, max: 200 }, angle: { min: 0, max: 360 },
      lifespan: 280, quantity: 10, scale: { start: 2, end: 0 },
      tint: [Colors.WHITE, Colors.EYE, Colors.P2_MAIN],
      emitting: false,
    }).setDepth(30);

    this.guardBreakFx = this.add.particles(0, 0, 'spark', {
      speed: { min: 120, max: 320 }, angle: { min: 0, max: 360 },
      lifespan: 420, quantity: 22, scale: { start: 2.4, end: 0 },
      tint: [0xfbbf24, Colors.WHITE, 0xfacc15],
      emitting: false,
    }).setDepth(31);

    // 投射物命中点粒子
    this.events.on('projectile-impact', (x: number, y: number) => {
      this.sparks.emitParticleAt(x, y, 10);
    });

    // ---- HUD ----
    this.buildHUD();

    // 回合开场横幅
    this.showRoundBanner();

    this.cameras.main.fadeIn(250);
  }

  update(_time: number, delta: number): void {
    if (this.roundOver) return;

    this.inputMgr.update();
    this.p1.controls = this.inputMgr.p1;
    if (this.ai) {
      this.ai.update(delta);
      this.p2.controls = this.ai.controls;
    } else {
      this.p2.controls = this.inputMgr.p2;
    }

    this.p1.updateState(delta);
    this.p2.updateState(delta);

    // 近战判定
    this.resolveMelee(this.p1, this.p2);
    this.resolveMelee(this.p2, this.p1);

    // 投射物更新
    this.projectiles.children.iterate(c => {
      const p = c as Projectile;
      if (p && p.active && (p as any).updateState) p.updateState();
      return true;
    });

    // 自动转向
    this.autoFace(this.p1, this.p2);
    if (!this.ai) this.autoFace(this.p2, this.p1);
  }

  // ---------- 近战判定 ----------
  private resolveMelee(atk: Mecha, def: Mecha): void {
    if (!atk.isInAttackWindow() || atk.attackType == null) return;
    if (!def.alive || def.invuln > 0) return;

    const range = atk.attackType === 'heavy' ? MECHA_CONFIG.heavyRange : MECHA_CONFIG.lightRange;
    const dx = def.x - atk.x;
    const dy = def.y - atk.y;
    const facingDir = atk.facing;
    if (Math.sign(dx) !== facingDir || Math.abs(dx) > range || Math.abs(dy) > 60) return;

    const rawDmg = atk.attackType === 'heavy' ? MECHA_CONFIG.heavyDamage : MECHA_CONFIG.lightDamage;
    const res = def.takeDamage(rawDmg, facingDir, atk.attackType);
    atk.attackActive = false; // 单次挥击只命中一次

    this.onHitFx(def, facingDir, atk.attackType === 'heavy', res);
    if (res.ko) this.endRound(def.pid);
  }

  // ---------- 投射物命中 ----------
  private onProjectileHit(proj: Projectile, target: Mecha): void {
    // 不打自己人
    if (proj.owner === target.pid) return;
    if (!target.alive || target.invuln > 0) return;

    const fromDir = (proj.x < target.x ? 1 : -1) as 1 | -1;
    const res = target.hitByProjectile(proj.damage, fromDir);
    proj.destroyProjectile();

    this.onHitFx(target, fromDir, false, res);
    if (res.ko) this.endRound(target.pid);
  }

  // ---------- 命中反馈 ----------
  private onHitFx(def: Mecha, fromDir: 1 | -1, heavy: boolean, res: { dmg: number; guarded: boolean; brokeGuard: boolean }): void {
    const hx = def.x - fromDir * 12;
    const hy = def.y - 12;

    if (res.brokeGuard) {
      // 破防：强反馈
      this.guardBreakFx.emitParticleAt(def.x, def.y - 12, 24);
      this.cameras.main.shake(260, 0.02);
      this.cameras.main.flash(120, 251, 191, 36, false);
    } else if (res.guarded) {
      // 防御格挡：蓝色火花
      this.sparks.emitParticleAt(hx, hy, heavy ? 10 : 6);
      this.cameras.main.shake(heavy ? 100 : 50, 0.005);
    } else {
      this.sparks.emitParticleAt(hx, hy, heavy ? 18 : 8);
      this.cameras.main.shake(heavy ? 140 : 80, heavy ? 0.014 : 0.006);
      if (heavy) this.cameras.main.flash(60, 255, 255, 255, false);
    }
  }

  private autoFace(self: Mecha, other: Mecha): void {
    if (self.isAttacking || self.isDefending || !self.alive || self.stunned) return;
    if (self.controls.left || self.controls.right) return;
    const dir = other.x - self.x;
    if (Math.abs(dir) > 4) self.facing = dir > 0 ? 1 : -1;
  }

  // ---------- 回合制流程 ----------
  private endRound(loserPid: number): void {
    if (this.roundOver) return;
    this.roundOver = true;
    const winner = loserPid === 1 ? 2 : 1;
    this.scores = recordWin(this.scores, winner as 1 | 2);
    this.registry.set('scores', this.scores);
    this.updateScoreText();

    const status = getMatchStatus(this.scores);
    const matchOver = status.over;

    this.time.delayedCall(700, () => {
      if (matchOver) {
        this.showBanner(winner === 1 ? 'P1  WINS  THE  MATCH!' : 'P2  WINS  THE  MATCH!', winner === 1 ? '#93c5fd' : '#fca5a5');
        this.cameras.main.fade(400, 0, 0, 0);
        this.time.delayedCall(700, () => this.scene.start('GameOver', { winner }));
      } else {
        this.showBanner(winner === 1 ? 'P1  WINS  ROUND' : 'P2  WINS  ROUND', winner === 1 ? '#93c5fd' : '#fca5a5');
        this.time.delayedCall(MATCH_CONFIG.roundResetDelay, () => this.nextRound());
      }
    });
  }

  private nextRound(): void {
    this.roundIndex++;
    this.projectiles.clear(true, true);
    this.p1.reset(GAME_WIDTH * 0.3, 1);
    this.p2.reset(GAME_WIDTH * 0.7, -1);
    if (this.ai) this.ai = new AIController(this.p2, this.p1);
    this.roundOver = false;
    this.showRoundBanner();
    this.cameras.main.fadeIn(200);
  }

  // ---------- HUD ----------
  private createAnims(prefix: 'p1' | 'p2'): void {
    const key = (n: string) => `${prefix}_${n}`;
    const anims = this.anims;
    if (!anims.exists(key('idle'))) {
      anims.create({ key: key('idle'), frames: [{ key: `mecha_${prefix}_idle` }], frameRate: 2, repeat: -1 });
    }
    if (!anims.exists(key('walk'))) {
      anims.create({
        key: key('walk'),
        frames: [{ key: `mecha_${prefix}_walk1` }, { key: `mecha_${prefix}_walk2` }],
        frameRate: 9, repeat: -1,
      });
    }
    if (!anims.exists(key('attack'))) {
      anims.create({ key: key('attack'), frames: [{ key: `mecha_${prefix}_attack` }], frameRate: 12 });
    }
    if (!anims.exists(key('defend'))) {
      anims.create({ key: key('defend'), frames: [{ key: `mecha_${prefix}_defend` }], frameRate: 2, repeat: -1 });
    }
  }

  private buildHUD(): void {
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Courier New, monospace', fontSize: '14px',
      color: '#cbd5e1', stroke: '#000', strokeThickness: 3,
    };
    this.add.text(GAME_WIDTH / 2, 10, 'PIXEL  MECHA  ARENA', {
      ...style, fontSize: '16px', color: '#fde047',
    }).setOrigin(0.5, 0).setDepth(50);

    this.add.text(20, 10, 'P1 BLUE', { ...style, color: '#93c5fd' }).setDepth(50);
    const p2label = this.mode === 'pve' ? 'CPU RED' : 'RED P2';
    this.add.text(GAME_WIDTH - 20, 10, p2label, { ...style, color: '#fca5a5' }).setOrigin(1, 0).setDepth(50);

    // 中央比分
    this.scoreText = this.add.text(GAME_WIDTH / 2, 38, '', {
      ...style, fontSize: '18px', color: '#fde047',
    }).setOrigin(0.5, 0).setDepth(50);
    this.updateScoreText();

    const p2hint = this.mode === 'pve'
      ? 'P1  A/D 移动  W 跳  F 轻击  G 重击  S 防御  Q 能量弹    [ESC 返回标题]'
      : 'P1  A/D W F G S Q      |      P2  ←/→ ↑ K L ↓ .      [ESC 返回标题]';
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 16, p2hint, {
      ...style, fontSize: '11px', color: '#64748b',
    }).setOrigin(0.5, 1).setDepth(50);

    // 横幅
    this.banner = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20, '', {
      fontFamily: 'Courier New, monospace', fontSize: '32px',
      color: '#fde047', stroke: '#000', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(60).setAlpha(0);

    // ESC 返回标题
    this.input.keyboard?.once('keydown-ESC', () => {
      this.scene.start('Title');
    });
  }

  private updateScoreText(): void {
    this.scoreText.setText(`${this.scores.p1}  -  ${this.scores.p2}`);
  }

  private showRoundBanner(): void {
    this.banner.setText(`ROUND  ${this.roundIndex + 1}`);
    this.banner.setColor('#fde047');
    this.banner.setAlpha(0);
    this.tweens.add({
      targets: this.banner, alpha: { from: 0, to: 1 }, duration: 250,
      yoyo: true, hold: 700, onComplete: () => this.banner.setAlpha(0),
    });
  }

  private showBanner(text: string, color: string): void {
    this.banner.setText(text);
    this.banner.setColor(color);
    this.banner.setAlpha(0);
    this.tweens.add({
      targets: this.banner, alpha: { from: 0, to: 1 }, duration: 300,
      yoyo: true, hold: 1200, onComplete: () => this.banner.setAlpha(0),
    });
  }
}
