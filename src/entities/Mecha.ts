import Phaser from 'phaser';
import { MECHA_CONFIG, GROUND_Y } from '../config';
import { InputState } from '../systems/InputManager';
import { Projectile } from './Projectile';
import { computeHit } from '../logic/combat';

export type PlayerId = 1 | 2;
export type AttackType = 'light' | 'heavy';

/** 受击结果，供场景产生反馈。 */
export interface HitResult {
  dmg: number;
  guarded: boolean;
  brokeGuard: boolean;
  ko: boolean;
}

/**
 * Mecha
 * ----
 * 机甲实体：基于 Arcade Physics Sprite。
 * 持有 HP / 能量 / 护盾值(guard)，组合独立 fist 与 shield sprite。
 *
 * 战斗机制：
 *  - 近战：轻击/重击，三段时序 (起手 → 命中窗口 → 收招)
 *  - 远程：能量弹 (消耗能量 + 冷却)，通过 onShoot 回调交由场景生成 Projectile
 *  - 防御：减伤 75%，但消耗 guard 值；guard 归零 → 破防眩晕 (无法行动)
 */
export class Mecha extends Phaser.Physics.Arcade.Sprite {
  readonly pid: PlayerId;
  readonly maxHp = MECHA_CONFIG.hp;
  readonly maxGuard = MECHA_CONFIG.guardMax;
  hp: number = MECHA_CONFIG.hp;
  energy: number = MECHA_CONFIG.energyMax;
  guard: number = MECHA_CONFIG.guardMax;

  facing: 1 | -1 = 1;
  isDefending = false;
  isAttacking = false;
  attackType: AttackType | null = null;
  attackActive = false;
  attackCooldown = 0;
  shootCooldown = 0;
  invuln = 0;
  hurtFlash = 0;
  stunned = false;
  stunTimer = 0;
  alive = true;

  controls: InputState = { left: false, right: false, up: false, light: false, heavy: false, defend: false, shoot: false };

  /** 发射能量弹回调 (由 GameScene 注入，负责把 Projectile 放进物理组)。 */
  onShoot: ((m: Mecha) => void) | null = null;

  private readonly animPrefix: string;
  private readonly fistSprite: Phaser.GameObjects.Image;
  private readonly shieldSprite: Phaser.GameObjects.Image;
  private readonly hpBar: Phaser.GameObjects.Graphics;
  private readonly energyBar: Phaser.GameObjects.Graphics;
  private readonly guardBar: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number, pid: PlayerId) {
    super(scene, x, y, `mecha_p${pid}_idle`);
    this.pid = pid;
    this.facing = pid === 1 ? 1 : -1;
    this.animPrefix = `p${pid}`;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5, 0.5);
    this.setCollideWorldBounds(true);
    (this.body as Phaser.Physics.Arcade.Body).setSize(22, 34).setOffset(3, 1);
    this.setDepth(10);
    this.flipX = this.facing < 0;

    this.fistSprite = scene.add.image(0, 0, `fist_p${pid}`).setVisible(false).setDepth(11);
    this.shieldSprite = scene.add.image(0, 0, 'shield').setVisible(false).setDepth(12).setAlpha(0.85);
    this.hpBar = scene.add.graphics().setDepth(20);
    this.energyBar = scene.add.graphics().setDepth(20);
    this.guardBar = scene.add.graphics().setDepth(20);
  }

  /** 由 GameScene 每帧调用。 */
  updateState(dt: number): void {
    if (!this.alive) return;
    const ms = dt;

    // —— 计时器 ——
    if (this.attackCooldown > 0) this.attackCooldown -= ms;
    if (this.shootCooldown > 0) this.shootCooldown -= ms;
    if (this.invuln > 0) this.invuln -= ms;
    if (this.stunTimer > 0) {
      this.stunTimer -= ms;
      if (this.stunTimer <= 0) {
        this.stunned = false;
        this.clearTint();
      }
    }
    if (this.hurtFlash > 0) {
      this.hurtFlash -= ms;
      if (this.hurtFlash <= 0 && !this.stunned) this.clearTint();
    }

    // 眩晕中：无法行动，仅绘制
    if (this.stunned) {
      this.setVelocityX(0);
      this.setTint(0xfacc15); // 黄色眩晕
      this.playAnim('idle');
      this.fistSprite.setVisible(false);
      this.shieldSprite.setVisible(false);
      this.drawBars();
      return;
    }

    // 能量回复
    this.energy = Math.min(MECHA_CONFIG.energyMax, this.energy + MECHA_CONFIG.energyRegen * (dt / 1000));
    // 护盾回复 (非防御时)
    if (!this.isDefending) {
      this.guard = Math.min(this.maxGuard, this.guard + MECHA_CONFIG.guardRegen * (dt / 1000));
    }

    const body = this.body as Phaser.Physics.Arcade.Body;
    const grounded = body.blocked.down || body.touching.down;

    // 防御 (仅地面、非攻击中)
    this.isDefending = !!this.controls.defend && !this.isAttacking && grounded && this.guard > 0;
    this.shieldSprite.setVisible(this.isDefending);
    // 护盾低时闪烁警示
    this.shieldSprite.setAlpha(this.guard < this.maxGuard * 0.3 ? 0.5 : 0.85);

    // 移动
    if (this.isAttacking || this.isDefending) {
      this.setVelocityX(0);
    } else {
      const dir = (this.controls.right ? 1 : 0) - (this.controls.left ? 1 : 0);
      if (dir !== 0) {
        this.facing = dir > 0 ? 1 : -1;
        this.setVelocityX(dir * MECHA_CONFIG.speed);
        this.playAnim('walk');
      } else {
        this.setVelocityX(0);
        this.playAnim('idle');
      }
    }

    // 跳跃
    if (this.controls.up && grounded && !this.isAttacking && !this.isDefending) {
      this.setVelocityY(MECHA_CONFIG.jumpVelocity);
    }

    if (this.isDefending) this.playAnim('defend');

    // 近战攻击触发
    if (this.controls.light && this.attackCooldown <= 0 && !this.isAttacking && !this.isDefending) {
      this.startAttack('light');
    } else if (this.controls.heavy && this.attackCooldown <= 0 && !this.isAttacking && !this.isDefending && this.energy >= MECHA_CONFIG.heavyCost) {
      this.startAttack('heavy');
    }

    // 远程能量弹触发
    if (this.controls.shoot && this.shootCooldown <= 0 && !this.isAttacking && !this.isDefending && this.energy >= MECHA_CONFIG.shootCost) {
      this.shoot();
    }

    // 朝向
    this.flipX = this.facing < 0;

    // 同步附属 sprite 位置
    const fistX = this.x + this.facing * 20;
    const fistY = this.y - 2;
    this.fistSprite.setFlipX(this.facing < 0);
    this.fistSprite.setPosition(fistX, fistY);
    this.shieldSprite.setPosition(this.x + this.facing * 16, this.y - 6);

    this.drawBars();
  }

  private startAttack(type: AttackType): void {
    this.isAttacking = true;
    this.attackType = type;
    const isHeavy = type === 'heavy';
    this.attackCooldown = isHeavy ? MECHA_CONFIG.heavyCooldown : MECHA_CONFIG.lightCooldown;
    if (isHeavy) this.energy -= MECHA_CONFIG.heavyCost;

    this.playAnim('attack');
    this.fistSprite.setVisible(true).setScale(isHeavy ? 1.6 : 1.1).setAlpha(1);

    const reach = isHeavy ? 46 : 34;
    const targetX = this.x + this.facing * reach;
    this.scene.tweens.add({
      targets: this.fistSprite, x: targetX,
      duration: isHeavy ? 130 : 90, yoyo: true, ease: 'Quad.out',
    });
    this.scene.tweens.add({
      targets: this, x: this.x + this.facing * (isHeavy ? 14 : 8),
      duration: isHeavy ? 150 : 110, yoyo: true, ease: 'Quad.easeOut',
    });

    this.scene.time.delayedCall(isHeavy ? 90 : 60, () => { this.attackActive = true; });
    this.scene.time.delayedCall(isHeavy ? 220 : 170, () => { this.attackActive = false; });
    this.scene.time.delayedCall(isHeavy ? 420 : 320, () => {
      this.isAttacking = false;
      this.attackType = null;
      this.fistSprite.setVisible(false);
    });
  }

  private shoot(): void {
    this.shootCooldown = MECHA_CONFIG.shootCooldown;
    this.energy -= MECHA_CONFIG.shootCost;
    // 发射小后坐
    this.setVelocityX(-this.facing * 40);
    // 由场景生成 Projectile
    this.onShoot?.(this);
  }

  /**
   * 受到伤害 (由 GameScene 战斗判定调用)。
   * 计算交由纯函数 computeHit，副作用(血量/护盾/眩晕/击退/tint)在此应用。
   */
  takeDamage(rawDmg: number, fromDir: 1 | -1, attackType: AttackType): HitResult {
    const outcome = computeHit(
      {
        hp: this.hp, guard: this.guard, maxHp: this.maxHp, maxGuard: this.maxGuard,
        defending: this.isDefending, invuln: this.invuln > 0, stunned: this.stunned, alive: this.alive,
      },
      rawDmg, attackType,
    );

    if (outcome.dmg === 0 && !outcome.ko) {
      return { dmg: 0, guarded: false, brokeGuard: false, ko: !this.alive };
    }

    // 应用护盾/眩晕
    this.guard = outcome.guardAfter;
    if (outcome.brokeGuard) {
      this.stunned = true;
      this.stunTimer = MECHA_CONFIG.stunTime;
      this.isDefending = false;
      this.shieldSprite.setVisible(false);
    }

    // 应用 HP
    this.hp = outcome.hpAfter;
    this.invuln = MECHA_CONFIG.invulnTime;
    this.hurtFlash = MECHA_CONFIG.invulnTime;
    if (!this.stunned) this.setTint(0xff6677);

    // 击退
    if (outcome.brokeGuard) {
      this.setVelocityX(fromDir * 220);
      this.setVelocityY(-180);
    } else if (outcome.guarded) {
      this.setVelocityX(fromDir * 60);
    } else {
      this.setVelocityX(fromDir * 150);
      this.setVelocityY(-140);
    }

    if (outcome.ko) {
      this.alive = false;
      this.setVelocityX(fromDir * 120);
      this.setVelocityY(-200);
    }

    return { dmg: outcome.dmg, guarded: outcome.guarded, brokeGuard: outcome.brokeGuard, ko: outcome.ko };
  }

  /** 被能量弹命中 (独立于近战判定)。 */
  hitByProjectile(dmg: number, fromDir: 1 | -1): HitResult {
    // 能量弹视作轻击级别的护盾消耗
    return this.takeDamage(dmg, fromDir, 'light');
  }

  /** 是否在面朝方向拥有有效攻击命中窗口。供场景判定。 */
  isInAttackWindow(): boolean {
    return this.attackActive && this.attackType !== null;
  }

  private playAnim(key: 'idle' | 'walk' | 'attack' | 'defend'): void {
    const name = `${this.animPrefix}_${key}`;
    if (this.anims.currentAnim?.key !== name) this.play(name);
  }

  private drawBars(): void {
    const bw = 44, bh = 5;
    const x = this.x - bw / 2;
    const y = this.y - 32;

    // 血量条
    this.hpBar.clear();
    this.hpBar.fillStyle(0x000000, 0.7).fillRect(x - 1, y - 1, bw + 2, bh + 2);
    this.hpBar.fillStyle(0x3a3a3a).fillRect(x, y, bw, bh);
    const hpRatio = this.hp / this.maxHp;
    const hpColor = hpRatio > 0.5 ? 0x22c55e : hpRatio > 0.25 ? 0xfacc15 : 0xef4444;
    this.hpBar.fillStyle(hpColor).fillRect(x, y, bw * hpRatio, bh);

    // 能量条
    const ey = y + bh + 2;
    this.energyBar.clear();
    this.energyBar.fillStyle(0x000000, 0.6).fillRect(x - 1, ey - 1, bw + 2, 4);
    this.energyBar.fillStyle(0x1e293b).fillRect(x, ey, bw, 3);
    this.energyBar.fillStyle(0x38bdf8).fillRect(x, ey, bw * (this.energy / MECHA_CONFIG.energyMax), 3);

    // 护盾条 (黄色，仅防御或有损耗时高亮)
    const gy = ey + 4;
    this.guardBar.clear();
    this.guardBar.fillStyle(0x000000, 0.6).fillRect(x - 1, gy - 1, bw + 2, 3);
    this.guardBar.fillStyle(0x1e293b).fillRect(x, gy, bw, 2);
    const gRatio = this.guard / this.maxGuard;
    const gColor = gRatio < 0.3 ? 0xef4444 : 0xfbbf24;
    this.guardBar.fillStyle(gColor).fillRect(x, gy, bw * gRatio, 2);
  }

  /** 重置到初始状态 (下一局开局)。 */
  reset(x: number, facing: 1 | -1): void {
    this.hp = this.maxHp;
    this.energy = MECHA_CONFIG.energyMax;
    this.guard = this.maxGuard;
    this.alive = true;
    this.facing = facing;
    this.isAttacking = false;
    this.isDefending = false;
    this.attackActive = false;
    this.attackType = null;
    this.attackCooldown = 0;
    this.shootCooldown = 0;
    this.invuln = 0;
    this.hurtFlash = 0;
    this.stunned = false;
    this.stunTimer = 0;
    this.clearTint();
    this.enableBody(true, x, GROUND_Y - 18, true, true);
    this.setVelocity(0, 0);
    this.flipX = this.facing < 0;
    this.fistSprite.setVisible(false);
    this.shieldSprite.setVisible(false);
    this.playAnim('idle');
  }
}
