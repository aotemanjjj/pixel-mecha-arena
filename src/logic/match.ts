import { MATCH_CONFIG } from '../config';

export interface ScoreState { p1: number; p2: number; }

/** 系列赛状态：是否结束 + 冠军。 */
export interface MatchStatus {
  over: boolean;
  winner: 0 | 1 | 2; // 0 = 进行中
  winsNeeded: number;
}

/**
 * 纯函数：根据当前比分判定系列赛状态。
 * 规则：先达到 winsToVictory 胜者夺冠。
 */
export function getMatchStatus(scores: ScoreState): MatchStatus {
  const winsNeeded = MATCH_CONFIG.winsToVictory;
  if (scores.p1 >= winsNeeded) return { over: true, winner: 1, winsNeeded };
  if (scores.p2 >= winsNeeded) return { over: true, winner: 2, winsNeeded };
  return { over: false, winner: 0, winsNeeded };
}

/** 记录一局胜利后返回新比分 (不可变)。 */
export function recordWin(scores: ScoreState, winner: 1 | 2): ScoreState {
  return winner === 1 ? { p1: scores.p1 + 1, p2: scores.p2 } : { p1: scores.p1, p2: scores.p2 + 1 };
}

/** 当前已进行的局数。 */
export function roundsPlayed(scores: ScoreState): number {
  return scores.p1 + scores.p2;
}
