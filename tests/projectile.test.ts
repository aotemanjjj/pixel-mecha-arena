import { describe, it, expect } from 'vitest';
import {
  spawnProjectile, stepProjectile, projectileHits, meleeHits,
} from '../src/logic/projectile';
import { MECHA_CONFIG } from '../src/config';

describe('projectile · 能量弹', () => {
  it('向右发射的弹体初始速度为正', () => {
    const p = spawnProjectile(100, 200, 1, 1);
    expect(p.velX).toBe(MECHA_CONFIG.shootSpeed);
    expect(p.alive).toBe(true);
    expect(p.damage).toBe(MECHA_CONFIG.shootDamage);
    expect(p.owner).toBe(1);
  });

  it('向左发射的弹体初始速度为负', () => {
    const p = spawnProjectile(100, 200, -1, 2);
    expect(p.velX).toBe(-MECHA_CONFIG.shootSpeed);
    expect(p.owner).toBe(2);
  });

  it('stepProjectile 推进位置（右飞）', () => {
    const p = spawnProjectile(100, 200, 1, 1);
    const next = stepProjectile(p, 1.0);
    expect(next.pos.x).toBe(100 + MECHA_CONFIG.shootSpeed);
    expect(next.alive).toBe(true);
  });

  it('stepProjectile 推进位置（左飞）', () => {
    const p = spawnProjectile(100, 200, -1, 2);
    const next = stepProjectile(p, 1.0);
    expect(next.pos.x).toBe(100 - MECHA_CONFIG.shootSpeed);
  });

  it('飞出右边界后消亡', () => {
    const p = spawnProjectile(1910, 200, 1, 1);
    const next = stepProjectile(p, 1.0);
    expect(next.alive).toBe(false);
  });

  it('飞出左边界后消亡', () => {
    const p = spawnProjectile(-30, 200, -1, 2);
    const next = stepProjectile(p, 1.0);
    expect(next.alive).toBe(false);
  });

  it('已消亡的弹体 step 后保持消亡', () => {
    const p = spawnProjectile(100, 200, 1, 1);
    p.alive = false;
    const next = stepProjectile(p, 1.0);
    expect(next.alive).toBe(false);
    expect(next.pos.x).toBe(100); // 不推进
  });

  it('不修改输入弹体', () => {
    const p = spawnProjectile(100, 200, 1, 1);
    const snap = { ...p, pos: { ...p.pos } };
    stepProjectile(p, 1.0);
    expect(p.pos.x).toBe(snap.pos.x);
  });
});

describe('projectile · 碰撞命中', () => {
  const target = { pos: { x: 200, y: 300 }, halfW: 11, halfH: 17 };

  it('弹体在目标中心 → 命中', () => {
    const p = spawnProjectile(200, 300, 1, 1);
    expect(projectileHits(p, target)).toBe(true);
  });

  it('弹体紧贴目标边缘 → 命中', () => {
    const p = spawnProjectile(200 + 11 + 4, 300, 1, 1);
    expect(projectileHits(p, target)).toBe(true);
  });

  it('弹体距目标较远 → 未命中', () => {
    const p = spawnProjectile(400, 300, 1, 1);
    expect(projectileHits(p, target)).toBe(false);
  });

  it('高度差太大 → 未命中', () => {
    const p = spawnProjectile(200, 100, 1, 1);
    expect(projectileHits(p, target)).toBe(false);
  });

  it('已消亡的弹体不命中', () => {
    const p = spawnProjectile(200, 300, 1, 1);
    p.alive = false;
    expect(projectileHits(p, target)).toBe(false);
  });
});

describe('projectile · 近战命中框', () => {
  const atkBase = { pos: { x: 100, y: 300 }, facing: 1 as const, range: 80 };
  const def = { pos: { x: 200, y: 300 }, halfW: 11, halfH: 17 };

  it('面朝方向 + 范围内 → 命中', () => {
    const atk = { ...atkBase, range: 100 };
    expect(meleeHits(atk, def)).toBe(true);
  });

  it('超出范围 → 未命中', () => {
    expect(meleeHits(atkBase, def)).toBe(false);
  });

  it('背对目标 → 未命中', () => {
    const atk = { ...atkBase, facing: -1 as const, range: 200 };
    expect(meleeHits(atk, def)).toBe(false);
  });

  it('高度差过大 → 未命中', () => {
    const atk = { ...atkBase, pos: { x: 100, y: 200 } };
    expect(meleeHits(atk, { ...def, pos: { x: 140, y: 300 } })).toBe(false);
  });

  it('目标在正前方近距离 → 命中', () => {
    const atk = { ...atkBase };
    expect(meleeHits(atk, { ...def, pos: { x: 150, y: 300 } })).toBe(true);
  });
});
