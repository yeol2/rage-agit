import type { Metadata } from 'next';
import { Nav } from '@/components/Nav';
import { Footer } from '@/components/Footer';
import { TierBadge } from '@/components/TierBadge';
import { BadgeTooltip } from '@/components/badges/BadgeTooltip';
import { BADGE_COPY } from '@/components/badges/badgeCatalog';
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
  // 기둥 안 내용(등수·기록·5회·날짜)이 PC 약 13rem, 폰 약 15rem 이다. 가장 낮은 3등도 그보다 커야
  // 높이 차이가 그대로 보인다 — 내용보다 작게 잡으면 2·3등이 내용 높이로 늘어나 같아진다.
  1: 'min-h-[21rem] sm:min-h-[19.5rem]',
  2: 'min-h-[18rem] sm:min-h-[16rem]',
  3: 'min-h-[15.5rem] sm:min-h-[13.5rem]',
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

// 육각 테두리는 신호등 테두리와 같은 짙은 회색 — 검정은 사이트 배경에 묻혀서 안 보였다(2026-12-10 사용자 결정).
const CHAMPION_FRAME = "#6E6E7A";

// 반응속도 1등 뱃지 그림 — 검정 신호등, 빨강·노랑은 꺼지고 초록불만 켜짐(2026-12-10 사용자 선택).
function ChampionArt({ alt = '반응속도 1등 뱃지' }: { alt?: string }) {
  return <img src="/badges/reaction-champion.svg" alt={alt} className="h-full w-full" />;
}

function PodiumColumn({ winner }: { winner: ReactionWinner }) {
  const { rank } = winner;
  const fastest = Math.min(...winner.times);

  return (
    <div className="flex min-w-0 flex-col items-center">
      {/* 받침대 위 — 1등만 뱃지, 그 아래 이름·티어·한 줄 평 */}
      {rank === 1 && (
        // 마우스를 올리면 다른 뱃지처럼 설명표가 뜬다. 시상대 상자가 위를 잘라서 아래로 편다.
        <div className="group relative mb-3 cursor-help">
          <span className="block drop-shadow-[0_0_18px_rgba(255,224,77,0.55)]">
            <HexFrame size="5.5rem" stroke={CHAMPION_FRAME}>
              <ChampionArt />
            </HexFrame>
          </span>
          <BadgeTooltip
            testId="badge-tooltip-reactionChampion"
            placement="bottom"
            name={BADGE_COPY.reactionChampion.name}
            quip={BADGE_COPY.reactionChampion.quip}
            description={BADGE_COPY.reactionChampion.description}
            statLine={`${winner.name} · 5회 평균 ${winner.avgMs}ms`}
            artwork={
              <HexFrame size="6rem" stroke={CHAMPION_FRAME}>
                <ChampionArt alt="" />
              </HexFrame>
            }
          />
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
        className={`mt-4 flex w-full flex-col items-center rounded-t-2xl border border-b-0 px-2 pb-4 pt-4 sm:px-4 ${MEDAL_BORDER[rank]} ${MEDAL_GRADIENT[rank]} ${PILLAR_HEIGHT[rank]}`}
      >
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-black sm:h-11 sm:w-11 sm:text-xl ${MEDAL_BADGE[rank]}`}
        >
          {rank}
        </span>
        <p className={`mt-2.5 font-black tabular-nums leading-none ${MEDAL_TEXT[rank]} ${rank === 1 ? 'text-4xl sm:text-5xl' : 'text-3xl sm:text-4xl'}`}>
          {winner.avgMs}
          <span className="ml-0.5 text-base font-bold sm:text-lg">ms</span>
        </p>
        <p className="mt-1.5 text-[11px] text-menu sm:text-xs">5회 평균</p>

        <ul className="mt-3 flex flex-wrap justify-center gap-1">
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
        <p className="mt-2.5 text-[11px] text-menu sm:text-xs">{formatDate(winner.achievedAt)} 기록</p>
      </div>
    </div>
  );
}

// 조명을 매다는 철골 — 위아래 두 줄 사이에 사선 보강재.
function Truss() {
  return (
    <div className="absolute inset-x-0 top-0 h-3.5 border-y border-[#4A4A58] bg-[repeating-linear-gradient(60deg,transparent_0_9px,#3A3A47_9px_11px)] shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
  );
}

// 스포트라이트 한 대: 철골에 매단 걸쇠(U자) + 원통 몸체 + 빛나는 렌즈, 그 아래로 빛줄기.
// 기구와 빛줄기를 한 덩어리(.podium-spot)로 묶어서 매단 점을 축으로 같이 흔들린다.
function Spotlight({
  left,
  angle,
  beamWidth,
  delay = 0,
  dim = false,
}: {
  left: string;
  angle: number;
  beamWidth: string;
  delay?: number;
  dim?: boolean;
}) {
  return (
    <div
      className="podium-spot absolute top-2 h-[115%] w-0"
      style={{ left, ['--beam-angle' as string]: `${angle}deg`, animationDelay: `${delay}s` }}
    >
      <div
        className={`podium-beam absolute left-1/2 top-[46px] h-full -translate-x-1/2 ${dim ? 'opacity-70' : ''}`}
        style={{ width: beamWidth }}
      />
      <svg viewBox="0 0 48 56" className="absolute left-1/2 top-0 h-[56px] w-[48px] -translate-x-1/2">
        <defs>
          <linearGradient id="spot-body" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#1C1C24" />
            <stop offset="0.45" stopColor="#4A4A5A" />
            <stop offset="1" stopColor="#1C1C24" />
          </linearGradient>
          <radialGradient id="spot-lens">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="0.6" stopColor="#FFF2B8" />
            <stop offset="1" stopColor="#FFC94D" />
          </radialGradient>
          <radialGradient id="spot-bloom">
            <stop offset="0" stopColor="#FFF2B8" stopOpacity="0.9" />
            <stop offset="1" stopColor="#FFC94D" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* 걸쇠 */}
        <path d="M10 2 H38 M10 2 V22 M38 2 V22" stroke="#6E6E80" strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="10" cy="22" r="2.5" fill="#8A8A9C" />
        <circle cx="38" cy="22" r="2.5" fill="#8A8A9C" />
        {/* 몸체: 위는 좁고 렌즈 쪽이 넓은 원통 */}
        <path d="M16 8 H32 L36 42 H12 Z" fill="url(#spot-body)" stroke="#5A5A6C" strokeWidth="1" />
        <rect x="15" y="14" width="18" height="2" fill="#2A2A33" />
        <rect x="14" y="20" width="20" height="2" fill="#2A2A33" />
        {/* 렌즈 + 번짐 */}
        <ellipse cx="24" cy="44" rx="20" ry="10" fill="url(#spot-bloom)" />
        <ellipse cx="24" cy="43" rx="13" ry="4.5" fill="#2A2A33" />
        <ellipse cx="24" cy="43" rx="10.5" ry="3.4" fill="url(#spot-lens)" />
      </svg>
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
        <section aria-label="반응속도 1·2·3등" className="relative mt-10 overflow-hidden rounded-3xl border border-white/[0.06] bg-[#15151C] px-3 pt-24 sm:px-10 sm:pt-28">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {/* 1등 뒤 후광 */}
            <div className="podium-halo absolute left-1/2 top-[38%] h-[26rem] w-[26rem] rounded-full" />
          </div>
          <Fireworks />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {/* 무대 조명: 위 철골(트러스)에 매단 스포트라이트 셋. 가운데(1등)는 곧게, 양옆은 2·3등 쪽으로
                기울여 비춘다. 흔들리는 박자를 엇갈리게. */}
            <Spotlight left="50%" angle={0} beamWidth="22rem" />
            <Spotlight left="18%" angle={-14} beamWidth="16rem" delay={-3} dim />
            <Spotlight left="82%" angle={14} beamWidth="16rem" delay={-6} dim />
            <Truss />
          </div>

          <div className="relative mx-auto grid max-w-3xl grid-cols-3 items-end gap-2 sm:gap-4">
            {PODIUM_ORDER.map((rank) => {
              const winner = byRank.get(rank);
              return winner ? <PodiumColumn key={rank} winner={winner} /> : null;
            })}
          </div>

          {/* 무대 발판 — 시상대가 상자 아래 끝에서 잘린 것처럼 보이지 않게, 그 위에 서 있는 바닥을 깐다.
              윗면(밝은 테두리) + 앞면(아래로 어두워짐), 조명이 떨어지는 자리엔 빛이 고인다. */}
          <div aria-hidden="true" className="relative -mx-3 sm:-mx-10">
            <div className="h-3 border-t border-white/20 bg-[linear-gradient(180deg,#34343F,#23232C)] sm:h-4" />
            <div className="h-12 bg-[linear-gradient(180deg,#1C1C24,#15151C)] sm:h-16" />
            <div className="absolute left-1/2 top-0 h-10 w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,224,120,0.35),transparent)] blur-md" />
            <div className="absolute left-[18%] top-0 h-6 w-[30%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,224,120,0.2),transparent)] blur-md" />
            <div className="absolute left-[82%] top-0 h-6 w-[30%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,224,120,0.2),transparent)] blur-md" />
          </div>
        </section>
      </div>
      <Footer />
    </main>
  );
}
