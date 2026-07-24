import Phaser from 'phaser';
import { Colors, P1_PALETTE, P2_PALETTE, Palette, GROUND_Y, GAME_WIDTH, GAME_HEIGHT } from '../config';

/**
 * BootScene
 * ---------
 * 不加载外部图片，所有像素素材均在此处用 Graphics 程序化绘制并 generateTexture。
 * 这样 Demo 无需依赖任何美术资源即可运行，且保持纯正的像素风外观。
 *
 * 生成纹理清单：
 *  - mecha_p{1,2}_{idle,walk1,walk2,attack,defend}  机甲多帧
 *  - fist_p{1,2}      攻击时伸出的拳头
 *  - shield           防御能量盾
 *  - spark            命中粒子
 *  - bg               背景场景 (夜色城市)
 *  - ground           地面切片
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.generateMechaFrames('p1', P1_PALETTE);
    this.generateMechaFrames('p2', P2_PALETTE);
    this.generateFist('p1', P1_PALETTE);
    this.generateFist('p2', P2_PALETTE);
    this.generateShield();
    this.generateSpark();
    this.generateEnergy('p1', P1_PALETTE);
    this.generateEnergy('p2', P2_PALETTE);
    this.generateBackground();
    this.generateGround();

    this.scene.start('Title');
  }

  // ---- 机甲多帧 ----
  private generateMechaFrames(prefix: 'p1' | 'p2', p: Palette): void {
    const poses = ['idle', 'walk1', 'walk2', 'attack', 'defend'] as const;
    for (const pose of poses) {
      const g = this.add.graphics();
      this.drawMecha(g, p, pose);
      g.generateTexture(`mecha_${prefix}_${pose}`, 28, 36);
      g.destroy();
    }
  }

  /**
   * 在 28x36 的纹理上绘制机甲。每 1px 即一个"像素块"。
   * 通过 pose 参数改变腿部与手臂姿态，构成 idle / walk / attack / defend 动画帧。
   */
  private drawMecha(g: Phaser.GameObjects.Graphics, p: Palette, pose: string): void {
    const M = p.main, D = p.dark, L = p.light, V = p.visor, MT = p.metal, MD = p.metalDark;

    // 头部
    g.fillStyle(M); g.fillRect(10, 1, 8, 5);
    g.fillStyle(L); g.fillRect(11, 1, 6, 1);              // 顶部高光
    g.fillStyle(D); g.fillRect(10, 5, 8, 1);              // 下颚阴影
    g.fillStyle(V); g.fillRect(12, 3, 4, 2);              // 护目镜
    g.fillStyle(Colors.WHITE); g.fillRect(13, 3, 1, 1);   // 护目镜反光
    g.fillStyle(MD); g.fillRect(11, 2, 1, 1); g.fillRect(16, 2, 1, 1); // 头侧螺丝

    // 颈部
    g.fillStyle(MD); g.fillRect(12, 6, 4, 2);

    // 躯干
    g.fillStyle(M);  g.fillRect(7, 8, 14, 10);
    g.fillStyle(L);  g.fillRect(7, 8, 14, 1);             // 肩甲高光
    g.fillStyle(D);  g.fillRect(7, 17, 14, 1);            // 腰间阴影
    g.fillStyle(MD); g.fillRect(10, 10, 8, 6);            // 驾驶舱外框
    g.fillStyle(V);  g.fillRect(11, 11, 6, 4);            // 驾驶舱玻璃
    g.fillStyle(Colors.WHITE); g.fillRect(12, 11, 2, 1);  // 玻璃反光
    g.fillStyle(D);  g.fillRect(9, 9, 1, 8); g.fillRect(18, 9, 1, 8); // 躯干侧线

    // 肩甲
    g.fillStyle(M); g.fillRect(5, 9, 3, 5); g.fillRect(20, 9, 3, 5);
    g.fillStyle(L); g.fillRect(5, 9, 3, 1); g.fillRect(20, 9, 3, 1);
    g.fillStyle(D); g.fillRect(5, 13, 3, 1); g.fillRect(20, 13, 3, 1);

    // 上臂 (前臂姿态随 pose 变化)
    const frontArmY = pose === 'defend' ? 8 : 14;
    g.fillStyle(MT); g.fillRect(4, 14, 3, 6);             // 后臂
    g.fillStyle(MT); g.fillRect(21, frontArmY, 3, 6);     // 前臂
    g.fillStyle(MD); g.fillRect(4, 19, 3, 1);
    g.fillStyle(MD); g.fillRect(21, frontArmY + 5, 3, 1);

    // 腰部
    g.fillStyle(D); g.fillRect(9, 18, 10, 3);
    g.fillStyle(MD); g.fillRect(13, 19, 2, 2);            // 腰带扣

    // 腿部 (行走帧偏移)
    let leftLegX = 9, rightLegX = 15;
    if (pose === 'walk1') { leftLegX = 8; rightLegX = 16; }
    if (pose === 'walk2') { leftLegX = 10; rightLegX = 14; }
    g.fillStyle(MT); g.fillRect(leftLegX, 21, 4, 12);
    g.fillStyle(MT); g.fillRect(rightLegX, 21, 4, 12);
    g.fillStyle(MD); g.fillRect(leftLegX, 21, 4, 1);
    g.fillStyle(MD); g.fillRect(rightLegX, 21, 4, 1);
    g.fillStyle(D);  g.fillRect(leftLegX + 1, 26, 2, 1); g.fillRect(rightLegX + 1, 26, 2, 1); // 膝盖
    // 脚
    g.fillStyle(MD); g.fillRect(leftLegX - 1, 33, 6, 2);
    g.fillStyle(MD); g.fillRect(rightLegX - 1, 33, 6, 2);

    // 拳头：idle/walk 双拳收于身侧；attack/defend 不画前拳 (由独立 fist sprite 表现)
    g.fillStyle(MT); g.fillRect(3, 20, 4, 4);             // 后拳
    g.fillStyle(D);  g.fillRect(3, 23, 4, 1);
    if (pose === 'idle' || pose === 'walk1' || pose === 'walk2') {
      g.fillStyle(MT); g.fillRect(21, 20, 4, 4);          // 前拳
      g.fillStyle(D);  g.fillRect(21, 23, 4, 1);
    }
  }

  // ---- 拳头 ----
  private generateFist(prefix: 'p1' | 'p2', p: Palette): void {
    const g = this.add.graphics();
    g.fillStyle(p.metalDark); g.fillRect(0, 1, 8, 6);
    g.fillStyle(p.metal);     g.fillRect(1, 1, 6, 5);
    g.fillStyle(p.main);      g.fillRect(1, 5, 6, 1);     // 拳套色带
    g.fillStyle(p.light);     g.fillRect(2, 2, 2, 1);     // 高光
    g.fillStyle(p.dark);      g.fillRect(1, 6, 6, 1);     // 底部阴影
    g.generateTexture(`fist_${prefix}`, 8, 8);
    g.destroy();
  }

  // ---- 能量盾 ----
  private generateShield(): void {
    const g = this.add.graphics();
    // 半透明像素六边形盾
    g.fillStyle(Colors.P1_LIGHT, 0.35); g.fillRect(2, 2, 12, 20);
    g.fillStyle(Colors.WHITE, 0.6);     g.fillRect(2, 2, 12, 1); g.fillRect(2, 2, 1, 20);
    g.fillStyle(Colors.P1_MAIN, 0.8);   g.fillRect(2, 21, 12, 1); g.fillRect(13, 2, 1, 20);
    g.fillStyle(Colors.WHITE, 0.8);     g.fillRect(6, 8, 4, 8);   // 中心十字
    g.fillStyle(Colors.P1_LIGHT, 0.5);  g.fillRect(7, 9, 2, 6);
    g.generateTexture('shield', 16, 24);
    g.destroy();
  }

  // ---- 能量弹 (远程投射物) ----
  private generateEnergy(prefix: 'p1' | 'p2', p: Palette): void {
    const g = this.add.graphics();
    // 外层光晕 (主色)
    g.fillStyle(p.main, 0.5); g.fillCircle(8, 8, 7);
    // 核心 (亮色)
    g.fillStyle(p.light, 0.95); g.fillCircle(8, 8, 4);
    // 高光 (白)
    g.fillStyle(Colors.WHITE, 1); g.fillCircle(7, 7, 2);
    // 尾迹拖尾 (主色暗)
    g.fillStyle(p.dark, 0.7); g.fillRect(0, 7, 6, 2);
    g.generateTexture(`energy_${prefix}`, 16, 16);
    g.destroy();
  }

  // ---- 命中火花粒子 ----
  private generateSpark(): void {
    const g = this.add.graphics();
    g.fillStyle(Colors.WHITE);   g.fillRect(3, 3, 2, 2);
    g.fillStyle(Colors.EYE);     g.fillRect(2, 3, 1, 1); g.fillRect(5, 3, 1, 1); g.fillRect(3, 2, 1, 1); g.fillRect(3, 5, 1, 1);
    g.fillStyle(Colors.P2_MAIN); g.fillRect(1, 3, 1, 1); g.fillRect(6, 3, 1, 1);
    g.generateTexture('spark', 8, 8);
    g.destroy();
  }

  // ---- 背景：夜色城市天际线 ----
  private generateBackground(): void {
    const w = GAME_WIDTH, h = GAME_HEIGHT;
    const g = this.add.graphics();
    // 垂直渐变天空
    const top = Phaser.Display.Color.IntegerToColor(Colors.SKY_TOP);
    const bot = Phaser.Display.Color.IntegerToColor(Colors.SKY_BOT);
    for (let y = 0; y < GROUND_Y; y++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(top, bot, GROUND_Y, y);
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
      g.fillRect(0, y, w, 1);
    }
    // 远景星点
    g.fillStyle(Colors.WHITE);
    const rng = new Phaser.Math.RandomDataGenerator(['1337']);
    for (let i = 0; i < 60; i++) {
      g.fillRect(rng.between(0, w), rng.between(0, 160), 1, 1);
    }
    // 远景建筑剪影 (两层)
    this.drawBuildings(g, 240, Colors.BUILDING, 70, 40, rng);
    this.drawBuildings(g, 300, 0x0f172a, 90, 30, rng);
    // 建筑窗户灯
    g.fillStyle(Colors.BUILDING_LIT);
    for (let i = 0; i < 80; i++) {
      g.fillRect(rng.between(0, w), rng.between(230, 330), 2, 2);
    }
    g.generateTexture('bg', w, h);
    g.destroy();
  }

  private drawBuildings(g: Phaser.GameObjects.Graphics, baseY: number, color: number, maxH: number, step: number, rng: Phaser.Math.RandomDataGenerator): void {
    g.fillStyle(color);
    let x = 0;
    while (x < GAME_WIDTH) {
      const bw = rng.between(30, 70);
      const bh = rng.between(40, maxH);
      g.fillRect(x, baseY - bh, bw, bh + 100);
      x += bw + rng.between(6, step);
    }
  }

  // ---- 地面 ----
  private generateGround(): void {
    const g = this.add.graphics();
    g.fillStyle(Colors.GROUND);     g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT - GROUND_Y);
    g.fillStyle(Colors.GROUND_TOP); g.fillRect(0, 0, GAME_WIDTH, 2);
    g.fillStyle(0x475569);          g.fillRect(0, 2, GAME_WIDTH, 1);
    // 像素地砖纹理
    g.fillStyle(0x0b1324);
    for (let x = 0; x < GAME_WIDTH; x += 16) g.fillRect(x, 6, 1, 4);
    g.generateTexture('ground', GAME_WIDTH, GAME_HEIGHT - GROUND_Y);
    g.destroy();
  }
}
