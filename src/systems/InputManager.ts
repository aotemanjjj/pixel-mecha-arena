import Phaser from 'phaser';

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  light: boolean;
  heavy: boolean;
  defend: boolean;
  shoot: boolean;
}

/**
 * InputManager
 * 双人本地键盘对战输入。
 *  P1 (蓝):  A/D 移动 · W 跳跃 · F 轻击 · G 重击 · S 防御 · Q 能量弹
 *  P2 (红):  ←/→ 移动 · ↑ 跳跃 · K 轻击 · L 重击 · ↓ 防御 · . 能量弹
 * 攻击/射击采用 "边沿触发"：仅在按下瞬间为 true，按住不连发。
 */
export class InputManager {
  readonly p1: InputState = this.blank();
  readonly p2: InputState = this.blank();

  private k!: {
    A: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key; W: Phaser.Input.Keyboard.Key; S: Phaser.Input.Keyboard.Key;
    F: Phaser.Input.Keyboard.Key; G: Phaser.Input.Keyboard.Key; Q: Phaser.Input.Keyboard.Key;
    LEFT: Phaser.Input.Keyboard.Key; RIGHT: Phaser.Input.Keyboard.Key; UP: Phaser.Input.Keyboard.Key; DOWN: Phaser.Input.Keyboard.Key;
    K: Phaser.Input.Keyboard.Key; L: Phaser.Input.Keyboard.Key; PERIOD: Phaser.Input.Keyboard.Key;
  };

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard!;
    this.k = kb.addKeys('A,D,W,S,F,G,Q,LEFT,RIGHT,UP,DOWN,K,L,PERIOD') as unknown as typeof this.k;
  }

  private blank(): InputState {
    return { left: false, right: false, up: false, light: false, heavy: false, defend: false, shoot: false };
  }

  /** 每帧调用，刷新两个玩家的输入快照。 */
  update(): void {
    const k = this.k;
    // 移动/跳跃/防御为持续状态
    this.p1.left = k.A.isDown;
    this.p1.right = k.D.isDown;
    this.p1.up = Phaser.Input.Keyboard.JustDown(k.W);
    this.p1.defend = k.S.isDown;

    this.p2.left = k.LEFT.isDown;
    this.p2.right = k.RIGHT.isDown;
    this.p2.up = Phaser.Input.Keyboard.JustDown(k.UP);
    this.p2.defend = k.DOWN.isDown;

    // 攻击/射击为边沿触发
    this.p1.light = Phaser.Input.Keyboard.JustDown(k.F);
    this.p1.heavy = Phaser.Input.Keyboard.JustDown(k.G);
    this.p1.shoot = Phaser.Input.Keyboard.JustDown(k.Q);
    this.p2.light = Phaser.Input.Keyboard.JustDown(k.K);
    this.p2.heavy = Phaser.Input.Keyboard.JustDown(k.L);
    this.p2.shoot = Phaser.Input.Keyboard.JustDown(k.PERIOD);
  }
}
