import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, Colors, MATCH_CONFIG } from '../config';

/**
 * GameOverScene
 * -------------
 * 系列赛结束界面：展示最终比分与冠军，按 R 重开系列赛、ESC 返回标题。
 */
export class GameOverScene extends Phaser.Scene {
  private winner = 0;

  constructor() {
    super('GameOver');
  }

  init(data: { winner: number }): void {
    this.winner = data.winner;
  }

  create(): void {
    const scores = (this.registry.get('scores') as { p1: number; p2: number }) ?? { p1: 0, p2: 0 };
    const cx = GAME_WIDTH / 2, cy = GAME_HEIGHT / 2;

    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x05070d, 0.82).setOrigin(0, 0).setDepth(0);

    const winnerColor = this.winner === 1 ? '#93c5fd' : '#fca5a5';
    const winnerName = this.winner === 1 ? 'P1 BLUE' : 'RED P2';

    // 标题
    this.add.text(cx, cy - 90, 'MATCH  OVER', {
      fontFamily: 'Courier New, monospace', fontSize: '36px',
      color: '#fde047', stroke: '#000', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(10);

    // 冠军
    this.add.text(cx, cy - 30, `${winnerName}  CHAMPION`, {
      fontFamily: 'Courier New, monospace', fontSize: '28px',
      color: winnerColor, stroke: '#000', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(10);

    // 最终比分
    this.add.text(cx, cy + 16, `FINAL  ${scores.p1}  -  ${scores.p2}  (BO${MATCH_CONFIG.winsToVictory * 2 - 1})`, {
      fontFamily: 'Courier New, monospace', fontSize: '16px',
      color: '#cbd5e1', stroke: '#000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(10);

    // 提示
    const hint = this.add.text(cx, cy + 80, '[R] 再战一局      [ESC] 返回标题', {
      fontFamily: 'Courier New, monospace', fontSize: '14px',
      color: '#cbd5e1', stroke: '#000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(10);
    this.tweens.add({ targets: hint, alpha: { from: 1, to: 0.3 }, duration: 700, yoyo: true, repeat: -1 });

    // 背景光晕
    const glow = this.add.rectangle(cx, cy - 20, 380, 150,
      this.winner === 1 ? Colors.P1_MAIN : Colors.P2_MAIN, 0.12).setDepth(5);
    this.tweens.add({ targets: glow, scaleX: { from: 0.9, to: 1.05 }, scaleY: { from: 0.9, to: 1.05 }, duration: 1200, yoyo: true, repeat: -1 });

    // 输入
    this.input.keyboard?.once('keydown-R', () => {
      this.registry.set('scores', { p1: 0, p2: 0 });
      this.scene.start('Game', { fresh: true });
    });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Title'));
    this.input.once('pointerdown', () => {
      this.registry.set('scores', { p1: 0, p2: 0 });
      this.scene.start('Game', { fresh: true });
    });

    this.cameras.main.fadeIn(250);
  }
}
