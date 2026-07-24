import { describe, it, expect } from 'vitest';
import { regenTick, cooldownTick, canShoot, canHeavyAttack } from '../src/logic/state';
import { MECHA_CONFIG } from '../src/config';

const base = {
  energy: 50, energyMax: MECHA_CONFIG.energyMax,
  guard: 20, guardMax: MECHA_CONFIG.guardMax,
  defending: false,
};

describe('state · regenTick', () => {
  it('非防御状态下，每秒回能 + 回盾', () => {
    const r = regenTick(base, 1000);
    expect(r.energy).toBe(50 + MECHA_CONFIG.energyRegen);
    expect(r.guard).toBe(20 + MECHA_CONFIG.guardRegen);
  });

  it('防御状态下不回盾但仍回能', () => {
    const s = { ...base, defending: true };
    const r = regenTick(s, 1000);
    expect(r.energy).toBe(50 + MECHA_CONFIG.energyRegen);
    expect(r.guard).toBe(20);
  });

  it('能量不会超过上限', () => {
    const s = { ...base, energy: MECHA_CONFIG.energyMax - 5 };
    const r = regenTick(s, 2000);
    expect(r.energy).toBe(MECHA_CONFIG.energyMax);
  });

  it('护盾不会超过上限', () => {
    const s = { ...base, guard: MECHA_CONFIG.guardMax - 3 };
    const r = regenTick(s, 2000);
    expect(r.guard).toBe(MECHA_CONFIG.guardMax);
  });

  it('不修改输入对象', () => {
    const snap = { ...base };
    regenTick(base, 1000);
    expect(base).toEqual(snap);
  });

  it('dt=0 无变化', () => {
    const r = regenTick(base, 0);
    expect(r.energy).toBe(base.energy);
    expect(r.guard).toBe(base.guard);
  });
});

describe('state · cooldownTick', () => {
  it('正常递减', () => expect(cooldownTick(500, 200)).toBe(300));
  it('不会减到负数', () => expect(cooldownTick(100, 200)).toBe(0));
  it('已经是 0 保持 0', () => expect(cooldownTick(0, 200)).toBe(0));
});

describe('state · 能力判断', () => {
  it('canShoot：能量够 + 冷却归零 → 可发射', () => {
    expect(canShoot(MECHA_CONFIG.shootCost, 0)).toBe(true);
  });
  it('canShoot：能量不足 → 不可发射', () => {
    expect(canShoot(MECHA_CONFIG.shootCost - 1, 0)).toBe(false);
  });
  it('canShoot：冷却中 → 不可发射', () => {
    expect(canShoot(100, 100)).toBe(false);
  });

  it('canHeavyAttack：能量够 + 冷却归零 → 可重击', () => {
    expect(canHeavyAttack(MECHA_CONFIG.heavyCost, 0)).toBe(true);
  });
  it('canHeavyAttack：能量不足 → 不可重击', () => {
    expect(canHeavyAttack(MECHA_CONFIG.heavyCost - 1, 0)).toBe(false);
  });
});
