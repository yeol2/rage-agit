/**
 * 반응속도 테스트 최종 결과(2026-11-30 마감). 테스트는 끝났고 게임·API 는 지웠다(2026-12-10).
 *
 * 결과는 더 바뀌지 않으므로 DB(reaction_*)를 매번 읽지 않고 마감 때 랭킹을 그대로 옮겨 둔다 —
 * 페이지가 완전히 정적이라 서버 계산(CPU)이 들지 않는다. 기록 테이블은 DB 에 그대로 남아 있다.
 * 순위 기준은 테스트 때와 같다: 5회 평균이 빠른 순, 같으면 먼저 낸 사람.
 */
export interface ReactionWinner {
  rank: 1 | 2 | 3;
  /** members.id — 리더보드·클랜원 화면에서 뱃지를 붙일 사람을 찾는다. */
  memberId: string;
  name: string;
  tier: number;
  /** 우승 기록 — 그 판 5회 평균(ms). */
  avgMs: number;
  /** 그 판 5회 각각(ms). */
  times: number[];
  /** 그 판에서 가장 빨랐던 한 번(ms). */
  bestSingleMs: number;
  /** 기록을 낸 때(KST 표기용 ISO). */
  achievedAt: string;
  comment: string | null;
}

export const REACTION_WINNERS: ReactionWinner[] = [
  {
    rank: 1,
    memberId: '1cdc63f7-2ec8-43a8-b44b-2563bcc2b03a',
    name: 'Ez_Gimli',
    tier: 2,
    avgMs: 134,
    times: [141, 140, 132, 126, 133],
    bestSingleMs: 125,
    achievedAt: '2026-11-25T18:53:26+09:00',
    comment: '이지',
  },
  {
    rank: 2,
    memberId: 'dfea7ae2-42f3-43af-b53d-57c36164e1d5',
    name: 'Ez_Jimin',
    tier: 3,
    avgMs: 135,
    times: [142, 134, 135, 131, 134],
    bestSingleMs: 112,
    achievedAt: '2026-11-30T00:26:40+09:00',
    comment: 'GG',
  },
  {
    rank: 3,
    memberId: 'e23c0e9d-b4e6-4b53-90c9-2c91ce949818',
    name: 'Ez_Arakis',
    tier: 3,
    avgMs: 144,
    times: [137, 155, 141, 136, 152],
    bestSingleMs: 135,
    achievedAt: '2026-11-17T22:49:09+09:00',
    comment: '144hz',
  },
];

/** 반응속도 1등 — 뱃지(빨강! 초록! 노랑!)를 받는 사람. */
export const REACTION_CHAMPION = REACTION_WINNERS[0];

export function isReactionChampion(memberId: string): boolean {
  return memberId === REACTION_CHAMPION.memberId;
}
