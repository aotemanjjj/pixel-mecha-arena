import { describe, it, expect } from 'vitest';
import { getMatchStatus, recordWin, roundsPlayed } from '../src/logic/match';
import { MATCH_CONFIG } from '../src/config';

describe('match · 回合制系列赛', () => {
  it('初始比分 0-0 时比赛未结束', () => {
    const s = getMatchStatus({ p1: 0, p2: 0 });
    expect(s.over).toBe(false);
    expect(s.winner).toBe(0);
    expect(s.winsNeeded).toBe(MATCH_CONFIG.winsToVictory);
  });

  it('P1 先达 2 胜夺冠', () => {
    const s = getMatchStatus({ p1: 2, p2: 0 });
    expect(s.over).toBe(true);
    expect(s.winner).toBe(1);
  });

  it('P2 先达 2 胜夺冠', () => {
    const s = getMatchStatus({ p1: 1, p2: 2 });
    expect(s.over).toBe(true);
    expect(s.winner).toBe(2);
  });

  it('1-1 时比赛仍未结束', () => {
    const s = getMatchStatus({ p1: 1, p2: 1 });
    expect(s.over).toBe(false);
    expect(s.winner).toBe(0);
  });

  it('recordWin 正确累加且不修改原对象', () => {
    const before = { p1: 1, p2: 0 };
    const after = recordWin(before, 1);
    expect(after).toEqual({ p1: 2, p2: 0 });
    expect(before).toEqual({ p1: 1, p2: 0 }); // 不可变
  });

  it('recordWin 记录 P2 胜利', () => {
    const after = recordWin({ p1: 0, p2: 1 }, 2);
    expect(after).toEqual({ p1: 0, p2: 2 });
  });

  it('roundsPlayed 统计已进行局数', () => {
    expect(roundsPlayed({ p1: 0, p2: 0 })).toBe(0);
    expect(roundsPlayed({ p1: 1, p2: 1 })).toBe(2);
    expect(roundsPlayed({ p1: 2, p2: 1 })).toBe(3);
  });

  it('三局两胜最多 3 局结束', () => {
    // 模拟完整系列赛流程
    let scores = { p1: 0, p2: 0 };
    scores = recordWin(scores, 1); // 1-0
    expect(getMatchStatus(scores).over).toBe(false);
    scores = recordWin(scores, 2); // 1-1
    expect(getMatchStatus(scores).over).toBe(false);
    scores = recordWin(scores, 1); // 2-1
    expect(getMatchStatus(scores).over).toBe(true);
    expect(getMatchStatus(scores).winner).toBe(1);
    expect(roundsPlayed(scores)).toBe(3);
  });
});
