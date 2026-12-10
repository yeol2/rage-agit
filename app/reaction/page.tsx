import type { Metadata } from 'next';
import { Nav } from '@/components/Nav';
import { Footer } from '@/components/Footer';
import { TierBadge } from '@/components/TierBadge';
import { HexFrame } from '@/components/badges/HexFrame';
import { Fireworks } from '@/components/reaction/Fireworks';
import { MEDAL_BADGE, MEDAL_BORDER, MEDAL_GRADIENT } from '@/lib/medalStyles';
import { REACTION_WINNERS, type ReactionWinner } from '@/lib/reactionResults';
import { siteConfig } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: `${siteConfig.reaction.heading} 결과 | ${siteConfig.siteName}`,
};

// 반응속도 테스트는 끝났다(2026-11-30 마감). 게임은 지우고 1·2·3등 시상대만 남긴다(2026-12-10).
// 결과가 고정이라 DB 를 안 읽는 완전 정적 페이지다.

// 시상대 배치: 왼쪽 2등, 가운데 1등, 오른쪽 3등. 기둥 높이로 등수를 보여준다.
const PODIUM_ORDER: ReactionWinner['rank'][] = [2, 1, 3];

const PILLAR_HEIGHT: Record<ReactionWinner['rank'], string> = {
  // 폰에선 5회 기록이 두세 줄로 접혀 기둥 안 내용이 길다 — 그래서 폰 높이가 더 크다.
  1: 'min-h-[20rem] sm:min-h-[17rem]',
  2: 'min-h-[17.5rem] sm:min-h-[13.5rem]',
  3: 'min-h-[15.5rem] sm:min-h-[11rem]',
};

const MEDAL_TEXT: Record<ReactionWinner['rank'], string> = {
  1: 'text-[#FFE04D]',
  2: 'text-[#CDCDCD]',
  3: 'text-[#B38A48]',
};

function formatDate(iso: string) {
  const d = new Date(iso);
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일`;
}

function PodiumColumn({ winner }: { winner: ReactionWinner }) {
  const { rank } = winner;
  const fastest = Math.min(...winner.times);

  return (
    <div className="flex min-w-0 flex-col items-center">
      {/* 받침대 위 — 1등만 뱃지, 그 아래 이름·티어·한 줄 평 */}
      {rank === 1 && (
        <div className="mb-3 drop-shadow-[0_0_18px_rgba(255,224,77,0.55)]">
          <HexFrame size="5.5rem">
            {/* 그림은 뱃지 시안 중 사용자가 고른 것으로 바꿀 자리(지금은 1안 번개). */}
            <img src="/badges/reaction-champion.svg" alt="반응속도 1등 뱃지" className="h-full w-full" />
          </HexFrame>
        </div>
      )}
      <p className={`max-w-full truncate text-center font-bold ${rank === 1 ? 'text-lg sm:text-2xl' : 'text-base sm:text-xl'}`}>
        {winner.name}
      </p>
      <TierBadge tier={winner.tier} className="mt-1.5" />
      {winner.comment && (
        <p className="mt-2 max-w-full truncate text-center text-xs text-menu sm:text-sm">“{winner.comment}”</p>
      )}

      {/* 기둥 — 등수와 우승 기록 */}
      <div
        className={`mt-4 flex w-full flex-col items-center rounded-t-2xl border border-b-0 px-2 pb-5 pt-4 sm:px-4 ${MEDAL_BORDER[rank]} ${MEDAL_GRADIENT[rank]} ${PILLAR_HEIGHT[rank]}`}
      >
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-black sm:h-11 sm:w-11 sm:text-xl ${MEDAL_BADGE[rank]}`}
        >
          {rank}
        </span>
        <p className={`mt-3 font-black tabular-nums leading-none ${MEDAL_TEXT[rank]} ${rank === 1 ? 'text-4xl sm:text-5xl' : 'text-3xl sm:text-4xl'}`}>
          {winner.avgMs}
          <span className="ml-0.5 text-base font-bold sm:text-lg">ms</span>
        </p>
        <p className="mt-1.5 text-[11px] text-menu sm:text-xs">5회 평균</p>

        <ul className="mt-4 flex flex-wrap justify-center gap-1">
          {winner.times.map((ms, i) => (
            <li
              key={i}
              className={`rounded-md px-1.5 py-0.5 text-[11px] tabular-nums sm:px-2 sm:text-xs ${
                ms === fastest ? 'bg-white/15 font-bold text-foreground' : 'bg-black/25 text-menu'
              }`}
            >
              {ms}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-menu sm:text-xs">{formatDate(winner.achievedAt)} 기록</p>
      </div>
    </div>
  );
}

export default function ReactionPage() {
  const copy = siteConfig.reaction;
  const byRank = new Map(REACTION_WINNERS.map((w) => [w.rank, w]));

  return (
    <main className="min-h-screen">
      <Nav />
      <div className="mx-auto max-w-shell px-5 pb-16 pt-16 sm:px-8">
        <section>
          <div className="flex items-center gap-4">
            <p className="hud shrink-0 text-[11px] text-accent sm:text-xs">{copy.eyebrow}</p>
            <span aria-hidden="true" className="h-px flex-1 bg-white/10" />
          </div>
          <h1 className="mt-6 text-3xl font-bold tracking-tight md:text-4xl">{copy.heading} 결과 발표</h1>
          <p className="mt-3 text-sm text-menu">참가해주셔서 감사합니다! 5회 평균 반응속도가 가장 빨랐던 세 명입니다.</p>
        </section>

        {/* 시상대 — 뒤에 은은한 광채, 위로 폭죽 */}
        <section aria-label="반응속도 1·2·3등" className="relative mt-10 overflow-hidden rounded-3xl border border-white/[0.06] bg-[#15151C] px-3 pt-16 sm:px-10 sm:pt-20">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="podium-rays absolute left-1/2 top-[42%] h-[64rem] w-[64rem]" />
            <div className="podium-glow absolute left-1/2 top-[42%] h-[34rem] w-[34rem] rounded-full" />
          </div>
          <Fireworks />

          <div className="relative mx-auto grid max-w-3xl grid-cols-3 items-end gap-2 sm:gap-4">
            {PODIUM_ORDER.map((rank) => {
              const winner = byRank.get(rank);
              return winner ? <PodiumColumn key={rank} winner={winner} /> : null;
            })}
          </div>
        </section>
      </div>
      <Footer />
    </main>
  );
}
