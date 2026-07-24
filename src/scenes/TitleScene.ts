import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, Colors, GameMode } from '../config';

/**
 * TitleScene
 * ----------
 * 标题界面 + 模式选择 (1P vs CPU / 2P 对战)。
 * 选择后把模式写入 registry，再启动 GameScene。
 * 系列赛比分 (scores) 也在每次进入 GameScene 前重置。
 */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    this.registry.set('mode', 'pvp' as GameMode);
    this.registry.set('scores', { p1: 0, p2: 0 });

    const cx = GAME_WIDTH / 2, cy = GAME_HEIGHT / 2;

    // 标题
    this.add.text(cx, cy - 130, 'PIXEL  MECHA  ARENA', {
      fontFamily: 'Courier New, monospace',
      fontSize: '40px',
      color: '#fde047',
      stroke: '#000', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(10);

    this.add.text(cx, cy - 92, '像素机甲对战 · 三局两胜', {
      fontFamily: 'Courier New, monospace',
      fontSize: '14px',
      color: '#94a3b8',
      stroke: '#000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(10);

    // 模式按钮
    const mkBtn = (y: number, label: string, color: string, mode: GameMode) => {
      const btn = this.add.text(cx, y, label, {
        fontFamily: 'Courier New, monospace',
        fontSize: '22px',
        color,
        backgroundColor: '#0b1020',
        padding: { x: 28, y: 12 },
        stroke: '#000', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(10).setInteractive({ useHandCursor: true });

      btn.on('pointerover', () => btn.setStyle({ backgroundColor: '#1e293b' }));
      btn.on('pointerout', () => btn.setStyle({ backgroundColor: '#0b1020' }));
      btn.on('pointerdown', () => {
        this.registry.set('mode', mode);
        this.registry.set('scores', { p1: 0, p2: 0 });
        this.cameras.main.fade(200, 0, 0, 0);
        this.time.delayedCall(220, () => this.scene.start('Game'));
      });
      return btn;
    };

    mkBtn(cy - 24, '1P  vs  CPU', '#93c5fd', 'pve');
    mkBtn(cy + 32, '2P  对战', '#fca5a5', 'pvp');

    // 操作说明
    const ctrl = [
      'P1 (蓝):  A/D 移动  W 跳  F 轻击  G 重击  S 防御  Q 能量弹',
      'P2 (红):  ←/→ 移动  ↑ 跳  K 轻击  L 重击  ↓ 防御  . 能量弹',
      '',
      '防御会消耗护盾值，归零即破防眩晕；能量弹消耗能量。',
    ].join('\n');
    this.add.text(cx, cy + 110, ctrl, {
      fontFamily: 'Courier New, monospace',
      fontSize: '11px',
      color: '#64748b',
      align: 'center',
      stroke: '#000', strokeThickness: 2,
      lineSpacing: 4,
    }).setOrigin(0.5, 0).setDepth(10);

    // 装饰：两侧色块
    this.add.rectangle(cx - 230, cy - 110, 18, 90, Colors.P1_MAIN, 0.5).setDepth(5);
    this.add.rectangle(cx + 230, cy - 110, 18, 90, Colors.P2_MAIN, 0.5).setDepth(5);

    this.cameras.main.fadeIn(250);
  }
}
