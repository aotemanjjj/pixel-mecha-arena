import Phaser from 'phaser';
import { MECHA_CONFIG } from '../config';
import { PlayerId } from './Mecha';

/**
 * Projectile
 * ----------
 * 远程能量弹：基于 Arcade Physics Sprite，沿发射者朝向直线飞行。
 * 拥有 owner pid 与伤害值，命中敌对机甲或飞出边界后销毁。
 */
export class Projectile extends Phaser.Physics.Arcade.Sprite {
  readonly owner: PlayerId;
  readonly damage: number;
  private alive2 = true;

  constructor(scene: Phaser.Scene, x: number, y: number, dir: 1 | -1, owner: PlayerId) {
    super(scene, x, y, `energy_p${owner}`);
    this.owner = owner;
    this.damage = MECHA_CONFIG.shootDamage;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5, 0.5);
    this.setDepth(15);
    this.setFlipX(dir < 0);
    (this.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    this.setVelocityX(dir * MECHA_CONFIG.shootSpeed);

    // 发光闪烁
    scene.tweens.add({
      targets: this,
      alpha: { from: 1, to: 0.6 },
      duration: 120, yoyo: true, repeat: -1,
    });
  }

  updateState(): void {
    if (!this.alive2) return;
    // 飞出屏幕销毁
    if (this.x < -40 || this.x > 1920) this.kill();
  }

  kill(): void {
    if (!this.alive2) return;
    this.alive2 = false;
    this.scene.events.emit('projectile-impact', this.x, this.y, this.owner);
    this.destroy();
  }
}
