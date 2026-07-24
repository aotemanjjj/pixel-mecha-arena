import { describe, it, expect } from 'vitest';
import {
  computeHit, defaultCombatant, CombatantState,
} from '../src/logic/combat';
import { MECHA_CONFIG } from '../src/config';

describe('combat · computeHit', () => {
  // —— 基础伤害 ——
  it('非防御时承受全额轻击伤害', () => {
    const s = defaultCombatant();
    const r = computeHit(s, MECHA_CONFIG.lightDamage, 'light');
    expect(r.dmg).toBe(MECHA_CONFIG.lightDamage);
    expect(r.hpAfter).toBe(s.hp - MECHA_CONFIG.lightDamage);
    expect(r.guarded).toBe(false);
    expect(r.brokeGuard).toBe(false);
    expect(r.ko).toBe(false);
    expect(r.guardAfter).toBe(s.guard); // 护盾不消耗
  });

  it('非防御时承受全额重击伤害', () => {
    const s = defaultCombatant();
    const r = computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    expect(r.dmg).toBe(MECHA_CONFIG.heavyDamage);
    expect(r.hpAfter).toBe(s.hp - MECHA_CONFIG.heavyDamage);
  });

  // —— 防御减伤 ——
  it('防御时轻击伤害被减伤 75%', () => {
    const s = { ...defaultCombatant(), defending: true };
    const r = computeHit(s, MECHA_CONFIG.lightDamage, 'light');
    const expected = Math.round(MECHA_CONFIG.lightDamage * (1 - MECHA_CONFIG.defendReduction));
    expect(r.guarded).toBe(true);
    expect(r.dmg).toBe(expected);
    expect(r.hpAfter).toBe(s.hp - expected);
  });

  it('防御时重击伤害被减伤 75%', () => {
    const s = { ...defaultCombatant(), defending: true };
    const r = computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    const expected = Math.round(MECHA_CONFIG.heavyDamage * (1 - MECHA_CONFIG.defendReduction));
    expect(r.guarded).toBe(true);
    expect(r.dmg).toBe(expected);
  });

  it('防御会消耗护盾值 (轻击 -8)', () => {
    const s = { ...defaultCombatant(), defending: true };
    const r = computeHit(s, MECHA_CONFIG.lightDamage, 'light');
    expect(r.guardAfter).toBe(s.guard - MECHA_CONFIG.guardLightCost);
    expect(r.brokeGuard).toBe(false);
  });

  it('防御会消耗护盾值 (重击 -22)', () => {
    const s = { ...defaultCombatant(), defending: true };
    const r = computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    expect(r.guardAfter).toBe(s.guard - MECHA_CONFIG.guardHeavyCost);
    expect(r.brokeGuard).toBe(false);
  });

  // —— 破防 ——
  it('护盾不足时触发破防：承受全额伤害 + 眩晕', () => {
    const s: CombatantState = { ...defaultCombatant(60, MECHA_CONFIG.guardLightCost - 1), defending: true };
    const r = computeHit(s, MECHA_CONFIG.lightDamage, 'light');
    expect(r.brokeGuard).toBe(true);
    expect(r.guarded).toBe(false); // 破防后不再算作成功格挡
    expect(r.dmg).toBe(MECHA_CONFIG.lightDamage); // 全额
    expect(r.guardAfter).toBe(0);
    expect(r.stunnedAfter).toBe(true);
    expect(r.hpAfter).toBe(60 - MECHA_CONFIG.lightDamage);
  });

  it('重击对低护盾同样触发破防', () => {
    const s: CombatantState = { ...defaultCombatant(80, MECHA_CONFIG.guardHeavyCost - 1), defending: true };
    const r = computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    expect(r.brokeGuard).toBe(true);
    expect(r.dmg).toBe(MECHA_CONFIG.heavyDamage);
    expect(r.stunnedAfter).toBe(true);
  });

  it('满护盾不会破防 (轻击)', () => {
    const s = { ...defaultCombatant(), defending: true };
    const r = computeHit(s, MECHA_CONFIG.lightDamage, 'light');
    expect(r.brokeGuard).toBe(false);
    expect(r.guardAfter).toBeGreaterThan(0);
  });

  // —— 击杀 ——
  it('HP 降至 0 触发 KO', () => {
    const s: CombatantState = { ...defaultCombatant(5, 0) };
    const r = computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    expect(r.ko).toBe(true);
    expect(r.hpAfter).toBe(0);
  });

  it('伤害不会使 HP 变负', () => {
    const s: CombatantState = { ...defaultCombatant(3, 0) };
    const r = computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    expect(r.hpAfter).toBe(0);
    expect(r.ko).toBe(true);
  });

  // —— 不可受击状态 ——
  it('无敌帧期间不受伤害', () => {
    const s: CombatantState = { ...defaultCombatant(), invuln: true };
    const r = computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    expect(r.dmg).toBe(0);
    expect(r.hpAfter).toBe(s.hp);
    expect(r.ko).toBe(false);
  });

  it('眩晕期间不受伤害', () => {
    const s: CombatantState = { ...defaultCombatant(), stunned: true };
    const r = computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    expect(r.dmg).toBe(0);
    expect(r.stunnedAfter).toBe(true);
  });

  it('已死亡时返回 ko=true 但不重复扣血', () => {
    const s: CombatantState = { ...defaultCombatant(0, 0), alive: false };
    const r = computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    expect(r.dmg).toBe(0);
    expect(r.ko).toBe(true);
  });

  // —— 纯函数不可变性 ——
  it('不修改输入状态', () => {
    const s = { ...defaultCombatant(), defending: true };
    const snapshot = { ...s };
    computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    expect(s).toEqual(snapshot);
  });

  // —— 连续受击 / 多段破防链 ——
  it('连续轻击会逐步消耗护盾，直到破防并开始扣血', () => {
    let s = defaultCombatant(100, MECHA_CONFIG.guardMax);
    let totalDmg = 0;
    let broke = false;
    // 连续 8 次轻击（每次 -8 护盾，满护盾 50）
    for (let i = 0; i < 8; i++) {
      const r = computeHit(
        { ...s, defending: true, alive: true, invuln: false, stunned: false, maxHp: s.maxHp, maxGuard: s.maxGuard, hp: s.hp, guard: s.guard },
        MECHA_CONFIG.lightDamage, 'light',
      );
      s = {
        ...s, hp: r.hpAfter, guard: r.guardAfter,
        stunned: r.stunnedAfter, defending: !r.brokeGuard,
      };
      totalDmg += r.dmg;
      if (r.brokeGuard) broke = true;
    }
    expect(broke).toBe(true); // 第 7 次左右破防
    expect(totalDmg).toBeGreaterThan(MECHA_CONFIG.lightDamage); // 破防后有全额伤害
    expect(s.hp).toBeLessThan(s.maxHp);
  });

  it('破防后即使仍按防御也不再享受减伤（眩晕期间）', () => {
    const first = computeHit(
      { ...defaultCombatant(100, MECHA_CONFIG.guardLightCost - 1), defending: true },
      MECHA_CONFIG.lightDamage, 'light',
    );
    expect(first.brokeGuard).toBe(true);
    expect(first.stunnedAfter).toBe(true);

    // 紧接着再打一次（眩晕中）—— 不受伤害
    const second = computeHit(
      { ...defaultCombatant(first.hpAfter, first.guardAfter), defending: true, stunned: true },
      MECHA_CONFIG.lightDamage, 'light',
    );
    expect(second.dmg).toBe(0);
    expect(second.stunnedAfter).toBe(true);
  });

  it('满血满防重击不破防，扣 22 护盾', () => {
    const s = { ...defaultCombatant(), defending: true };
    const r = computeHit(s, MECHA_CONFIG.heavyDamage, 'heavy');
    expect(r.brokeGuard).toBe(false);
    expect(r.guardAfter).toBe(MECHA_CONFIG.guardMax - MECHA_CONFIG.guardHeavyCost);
    expect(r.hpAfter).toBeGreaterThan(0);
  });

  it('护盾恰好用完时破防', () => {
    const s: CombatantState = {
      ...defaultCombatant(100, MECHA_CONFIG.guardLightCost),
      defending: true,
    };
    const r = computeHit(s, MECHA_CONFIG.lightDamage, 'light');
    // guardLightCost 正好吃完 → 破防
    expect(r.guardAfter).toBe(0);
    expect(r.brokeGuard).toBe(true);
    expect(r.dmg).toBe(MECHA_CONFIG.lightDamage);
  });
});
