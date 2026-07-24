import { describe, it, expect } from 'vitest';
import { decideAI, AIView } from '../src/logic/ai';
import { AI_CONFIG, MECHA_CONFIG } from '../src/config';

const base: AIView = {
  dist: 200, hpRatio: 1, energy: 100, targetAttacking: false, aggression: AI_CONFIG.aggression,
};

describe('ai · decideAI 决策', () => {
  // —— 优先级 1：防御 ——
  it('玩家攻击且距离近 → 防御', () => {
    const v: AIView = { ...base, dist: AI_CONFIG.defendRange - 20, targetAttacking: true };
    expect(decideAI(v, 0.99)).toBe('defend');
  });

  it('玩家攻击但距离远 → 不防御', () => {
    const v: AIView = { ...base, dist: AI_CONFIG.defendRange + 50, targetAttacking: true };
    const r = decideAI(v, 0.5);
    expect(r).not.toBe('defend');
  });

  // —— 优先级 2：后撤 ——
  it('血量低且能量不足 → 后撤', () => {
    const v: AIView = { ...base, hpRatio: AI_CONFIG.retreatHpRatio - 0.05, energy: 30 };
    expect(decideAI(v, 0.5)).toBe('retreat');
  });

  it('血量低但能量充足 → 不后撤 (改为攻击/靠近)', () => {
    const v: AIView = { ...base, hpRatio: AI_CONFIG.retreatHpRatio - 0.05, energy: 50 };
    const r = decideAI(v, 0.5);
    expect(r).not.toBe('retreat');
  });

  // —— 优先级 3：远距离射击 ——
  it('远距离 + 有能量 + 攻击性达标 → 射击', () => {
    const v: AIView = { ...base, dist: AI_CONFIG.shootRange + 50, energy: MECHA_CONFIG.shootCost };
    expect(decideAI(v, AI_CONFIG.aggression - 0.01)).toBe('shoot');
  });

  it('远距离但能量不足 → 不射击', () => {
    const v: AIView = { ...base, dist: AI_CONFIG.shootRange + 50, energy: MECHA_CONFIG.shootCost - 1 };
    expect(decideAI(v, 0.1)).not.toBe('shoot');
  });

  it('远距离 + 攻击性随机数过高 → 不射击 (概率门控)', () => {
    const v: AIView = { ...base, dist: AI_CONFIG.shootRange + 50, energy: MECHA_CONFIG.shootCost };
    expect(decideAI(v, AI_CONFIG.aggression + 0.1)).not.toBe('shoot');
  });

  // —— 优先级 4：中距离骚扰射击 ——
  it('中距离 + 有能量 + roll<0.35 → 射击骚扰', () => {
    const v: AIView = { ...base, dist: AI_CONFIG.preferredRange + 80, energy: MECHA_CONFIG.shootCost };
    expect(decideAI(v, 0.34)).toBe('shoot');
  });

  it('中距离 + roll>0.35 → 不射击', () => {
    const v: AIView = { ...base, dist: AI_CONFIG.preferredRange + 80, energy: MECHA_CONFIG.shootCost };
    expect(decideAI(v, 0.36)).not.toBe('shoot');
  });

  // —— 优先级 5：近战攻击 ——
  it('近战范围内 → 攻击', () => {
    const v: AIView = { ...base, dist: AI_CONFIG.preferredRange - 10, energy: 0 };
    expect(decideAI(v, 0.99)).toBe('attack');
  });

  // —— 优先级 6：靠近 ——
  it('中距离无能量 → 靠近', () => {
    const v: AIView = { ...base, dist: AI_CONFIG.preferredRange + 30, energy: 0 };
    expect(decideAI(v, 0.99)).toBe('approach');
  });

  // —— 优先级顺序验证 ——
  it('防御优先于后撤 (玩家攻击且血量低且距离近)', () => {
    const v: AIView = {
      ...base,
      dist: AI_CONFIG.defendRange - 10,
      hpRatio: 0.1, energy: 10, targetAttacking: true,
    };
    expect(decideAI(v, 0.5)).toBe('defend');
  });

  it('攻击优先于靠近 (在近战范围内)', () => {
    const v: AIView = { ...base, dist: AI_CONFIG.preferredRange, energy: 100 };
    expect(decideAI(v, 0.5)).toBe('attack');
  });

  // —— 确定性 ——
  it('相同输入产生相同输出', () => {
    const v: AIView = { ...base, dist: 300, energy: 80, targetAttacking: true };
    const a = decideAI(v, 0.5);
    const b = decideAI(v, 0.5);
    expect(a).toBe(b);
  });

  it('不修改输入视图', () => {
    const v: AIView = { ...base };
    const snap = { ...v };
    decideAI(v, 0.5);
    expect(v).toEqual(snap);
  });
});
