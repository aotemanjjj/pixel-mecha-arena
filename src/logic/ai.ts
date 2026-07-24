import { AI_CONFIG, MECHA_CONFIG } from '../config';

/** AI 决策输入快照 (纯数据)。 */
export interface AIView {
  dist: number;        // 与玩家的水平距离 (绝对值)
  hpRatio: number;     // 自身血量比例 0~1
  energy: number;      // 自身能量
  targetAttacking: boolean; // 玩家是否正在攻击
  aggression: number;  // 攻击倾向 0~1
}

/** AI 输出意图。 */
export type AIPhoto = 'approach' | 'retreat' | 'attack' | 'shoot' | 'defend';

/**
 * 纯函数：根据战场快照决定 AI 下一意图。
 * 与 AIController.decide 保持一致的行为优先级：
 *  1. 玩家攻击且距离近 → defend
 *  2. 血量低且能量未满 → retreat
 *  3. 远距离有能量 → shoot (概率 = aggression)
 *  4. 中距离有能量 → shoot 骚扰 (概率 0.35)
 *  5. 近战范围 → attack
 *  6. 其余 → approach
 *
 * 注：概率性行为通过传入的 roll (0~1 随机数) 显式注入，便于测试确定性。
 */
export function decideAI(v: AIView, roll: number): AIPhoto {
  // 1. 玩家逼近攻击 → 防御
  if (v.targetAttacking && v.dist < AI_CONFIG.defendRange) return 'defend';
  // 2. 血量低且能量不足 → 后撤回能
  if (v.hpRatio < AI_CONFIG.retreatHpRatio && v.energy < 40) return 'retreat';
  // 3. 远距离有能量且具攻击性 → 射击
  if (v.dist > AI_CONFIG.shootRange && v.energy >= MECHA_CONFIG.shootCost && roll < v.aggression) return 'shoot';
  // 4. 中距离骚扰射击
  if (v.dist > AI_CONFIG.preferredRange + 60 && v.energy >= MECHA_CONFIG.shootCost && roll < 0.35) return 'shoot';
  // 5. 近战范围 → 攻击
  if (v.dist <= AI_CONFIG.preferredRange) return 'attack';
  // 6. 靠近
  return 'approach';
}
