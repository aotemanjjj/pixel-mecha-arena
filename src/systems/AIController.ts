import { InputState } from './InputManager';
import { AI_CONFIG, MECHA_CONFIG } from '../config';
import { Mecha } from '../entities/Mecha';
import { decideAI, AIPhoto } from '../logic/ai';

/**
 * AIController
 * ------------
 * 简单状态机驱动 CPU 对手。
 * 每 decisionInterval 重新评估一次意图，期间持续执行已选行为。
 *
 * 行为：
 *  - approach : 向玩家靠近到 preferredRange
 *  - retreat  : 血量低时后撤拉开距离回能
 *  - attack   : 在近战范围内随机轻击/重击
 *  - shoot    : 远距离且有能量时发射能量弹
 *  - defend   : 玩家逼近或正在攻击时举盾
 */
type AIState = 'approach' | 'retreat' | 'attack' | 'shoot' | 'defend';

export class AIController {
  private target: Mecha;
  private self: Mecha;
  private state: AIState = 'approach';
  private timer = 0;
  private readonly out: InputState;

  constructor(self: Mecha, target: Mecha) {
    this.self = self;
    this.target = target;
    this.out = {
      left: false, right: false, up: false,
      light: false, heavy: false, defend: false,
      // shoot 字段在 InputState 中存在
      shoot: false,
    } as InputState;
  }

  get controls(): InputState {
    return this.out;
  }

  update(dt: number): void {
    // 每帧先清空边沿触发动作
    this.out.light = false;
    this.out.heavy = false;
    this.out.shoot = false;
    this.out.up = false;

    if (!this.self.alive || !this.target.alive) {
      this.out.left = this.out.right = this.out.defend = false;
      return;
    }

    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = AI_CONFIG.decisionInterval;
      this.decide();
    }

    this.execute();
  }

  private decide(): void {
    const s = this.self, t = this.target;
    const dist = Math.abs(t.x - s.x);
    const hpRatio = s.hp / s.maxHp;
    const toward = t.x > s.x ? 1 : -1;
    s.facing = toward as 1 | -1;

    const photo = decideAI(
      {
        dist, hpRatio, energy: s.energy,
        targetAttacking: t.isAttacking, aggression: AI_CONFIG.aggression,
      },
      Math.random(),
    );
    this.state = photo as AIState;
  }

  private execute(): void {
    const s = this.self, t = this.target;
    const dist = Math.abs(t.x - s.x);
    const toward = t.x > s.x ? 1 : -1;

    switch (this.state) {
      case 'approach':
        this.out.defend = false;
        this.out.left = toward < 0;
        this.out.right = toward > 0;
        // 偶尔跳跃靠近
        if (dist > 180 && Math.random() < 0.02) this.out.up = true;
        break;
      case 'retreat':
        this.out.defend = false;
        this.out.left = toward > 0;  // 远离玩家
        this.out.right = toward < 0;
        break;
      case 'attack': {
        this.out.left = this.out.right = false;
        this.out.defend = false;
        // 能量充足且随机 → 重击，否则轻击
        if (s.energy >= 35 && Math.random() < AI_CONFIG.aggression) {
          this.out.heavy = true;
        } else {
          this.out.light = true;
        }
        // 距离稍远时前压一步
        if (dist > AI_CONFIG.preferredRange - 10) {
          this.out.right = toward > 0;
          this.out.left = toward < 0;
        }
        break;
      }
      case 'shoot':
        this.out.left = this.out.right = false;
        this.out.defend = false;
        this.out.shoot = true;
        break;
      case 'defend':
        this.out.left = this.out.right = false;
        this.out.defend = true;
        break;
    }
  }
}
