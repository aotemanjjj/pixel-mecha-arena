import { MECHA_CONFIG } from '../config';
import { AttackType } from '../entities/Mecha';

/** 战斗受击前的机甲快照 (纯数据，便于测试)。 */
export interface CombatantState {
  hp: number;
  guard: number;
  maxHp: number;
  maxGuard: number;
  defending: boolean;
  invuln: boolean;
  stunned: boolean;
  alive: boolean;
}

/** 受击计算结果。 */
export interface HitOutcome {
  dmg: number;        // 实际扣除的 HP
  guarded: boolean;   // 是否成功格挡 (享受减伤)
  brokeGuard: boolean; // 是否触发破防
  ko: boolean;        // 是否击杀
  guardAfter: number; // 受击后护盾值
  hpAfter: number;    // 受击后 HP
  stunnedAfter: boolean;
}

/**
 * computeHit
 * ---------
 * 纯函数：根据受击者状态与攻击类型，计算伤害/破防/击杀结果。
 * 不触碰任何 Phaser 对象，便于单元测试。
 *
 * 规则 (与 Mecha.takeDamage 一致)：
 *  - 无敌帧/眩晕/已死亡 → 不受伤害
 *  - 防御中：伤害 ×(1-defendReduction)，消耗 guard；guard 归零 → 破防，承受全额伤害 + 眩晕
 *  - 非防御：全额伤害
 */
export function computeHit(state: CombatantState, rawDmg: number, attackType: AttackType): HitOutcome {
  // 不可受击
  if (!state.alive || state.invuln || state.stunned) {
    return {
      dmg: 0, guarded: false, brokeGuard: false,
      ko: !state.alive,
      guardAfter: state.guard, hpAfter: state.hp, stunnedAfter: state.stunned,
    };
  }

  let dmg = rawDmg;
  let guarded = false;
  let brokeGuard = false;
  let guard = state.guard;
  let stunned: boolean = state.stunned;

  if (state.defending) {
    guarded = true;
    dmg = Math.round(dmg * (1 - MECHA_CONFIG.defendReduction));
    const guardCost = attackType === 'heavy' ? MECHA_CONFIG.guardHeavyCost : MECHA_CONFIG.guardLightCost;
    guard = Math.max(0, guard - guardCost);
    if (guard <= 0) {
      // 破防：不再享受减伤，承受全额，并眩晕
      brokeGuard = true;
      guarded = false;
      dmg = rawDmg;
      stunned = true;
    }
  }

  const hpAfter = Math.max(0, state.hp - dmg);
  return {
    dmg, guarded, brokeGuard,
    ko: hpAfter <= 0,
    guardAfter: guard, hpAfter,
    stunnedAfter: stunned,
  };
}

/** 工厂：由机甲属性生成默认 CombatantState。 */
export function defaultCombatant(hp = MECHA_CONFIG.hp, guard = MECHA_CONFIG.guardMax): CombatantState {
  return {
    hp, guard, maxHp: MECHA_CONFIG.hp, maxGuard: MECHA_CONFIG.guardMax,
    defending: false, invuln: false, stunned: false, alive: true,
  };
}
