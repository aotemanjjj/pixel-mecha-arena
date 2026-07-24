import { MECHA_CONFIG } from '../config';
import { CombatantState } from './combat';

/**
 * regenTick
 * 纯函数：每帧的能量与护盾回复。
 * 非防御状态下护盾值每秒回复 guardRegen；能量每秒回复 energyRegen。
 *
 * dt 单位：毫秒
 */
export interface RegenState {
  energy: number;
  energyMax: number;
  guard: number;
  guardMax: number;
  defending: boolean;
}

export function regenTick(s: RegenState, dtMs: number): RegenState {
  const dt = dtMs / 1000;
  const energy = Math.min(s.energyMax, s.energy + MECHA_CONFIG.energyRegen * dt);
  const guard = s.defending
    ? s.guard
    : Math.min(s.guardMax, s.guard + MECHA_CONFIG.guardRegen * dt);
  return { ...s, energy, guard };
}

/**
 * cooldownTick
 * 纯函数：冷却计时器递减，不低于 0。
 */
export function cooldownTick(current: number, dtMs: number): number {
  return Math.max(0, current - dtMs);
}

/**
 * canShoot
 * 纯函数：判断是否可发射能量弹。
 */
export function canShoot(energy: number, cooldown: number): boolean {
  return energy >= MECHA_CONFIG.shootCost && cooldown <= 0;
}

/**
 * canHeavyAttack
 * 纯函数：判断是否可重击。
 */
export function canHeavyAttack(energy: number, cooldown: number): boolean {
  return energy >= MECHA_CONFIG.heavyCost && cooldown <= 0;
}
