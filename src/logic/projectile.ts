import { MECHA_CONFIG } from '../config';

/** 二维向量/位置。 */
export interface Vec2 { x: number; y: number; }

export interface ProjectileState {
  pos: Vec2;
  velX: number;  // 水平速度（带方向）
  alive: boolean;
  damage: number;
  owner: 1 | 2;
}

/**
 * 创建一发能量弹。
 * dir: 1 向右, -1 向左
 */
export function spawnProjectile(
  x: number, y: number, dir: 1 | -1, owner: 1 | 2,
): ProjectileState {
  return {
    pos: { x, y },
    velX: dir * MECHA_CONFIG.shootSpeed,
    alive: true,
    damage: MECHA_CONFIG.shootDamage,
    owner,
  };
}

/**
 * 推进一帧。dt 单位秒。
 * 飞出屏幕外（x < -40 或 x > 1920）则消亡。
 */
export function stepProjectile(p: ProjectileState, dtSec: number, worldMinX = -40, worldMaxX = 1920): ProjectileState {
  if (!p.alive) return p;
  const x = p.pos.x + p.velX * dtSec;
  const alive = x >= worldMinX && x <= worldMaxX;
  return { ...p, pos: { ...p.pos, x }, alive };
}

/**
 * AABB 碰撞：投射物与矩形（机甲身体）是否相交。
 * 简化：投射物视为半径 r 的圆，目标为中心 cx/cy 半宽 hw/半高 hh 的矩形。
 * 用 圆-矩形 最近点距离判定。
 */
export function projectileHits(
  proj: ProjectileState,
  target: { pos: Vec2; halfW: number; halfH: number },
  radius = 6,
): boolean {
  if (!proj.alive) return false;
  const dx = Math.max(Math.abs(proj.pos.x - target.pos.x) - target.halfW, 0);
  const dy = Math.max(Math.abs(proj.pos.y - target.pos.y) - target.halfH, 0);
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * 近战攻击命中判定（纯函数版）。
 * atk 攻击方位置 + 朝向 + 攻击范围；def 防守方位置 + 身高范围。
 * 规则：防守方必须在攻击方正前方（同号）、水平距离 <= range、高度差 <= vertTol。
 */
export function meleeHits(
  atk: { pos: Vec2; facing: 1 | -1; range: number },
  def: { pos: Vec2; halfW: number; halfH: number },
  vertTol = 60,
): boolean {
  const dx = def.pos.x - atk.pos.x;
  const dy = def.pos.y - atk.pos.y;
  if (Math.sign(dx) !== atk.facing) return false;
  if (Math.abs(dx) - def.halfW > atk.range) return false;
  if (Math.abs(dy) > vertTol + def.halfH) return false;
  return true;
}
