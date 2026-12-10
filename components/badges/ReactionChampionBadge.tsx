import { BadgeTooltip } from '@/components/badges/BadgeTooltip';
import { BADGE_COPY } from '@/components/badges/badgeCatalog';
import { BADGE_SIZE, HexFrame } from '@/components/badges/HexFrame';
import { REACTION_CHAMPION, isReactionChampion } from '@/lib/reactionResults';

/**
 * 반응속도 테스트 1등 뱃지 [빨강! 초록! 노랑!] — 회색 신호등, 초록불만 켜짐.
 *
 * 모든 뱃지는 리더보드·클랜원 화면에 같이 붙는다(2026-12-10 사용자 규칙). 이 뱃지는 한 사람만
 * 받으므로 memberId 를 받아서 1등이 아니면 아무것도 그리지 않는다 — 부르는 쪽은 다른 뱃지
 * 옆에 그냥 놓으면 된다. 결과는 확정이라 DB 를 읽지 않는다(lib/reactionResults).
 */

// 신호등과 육각 테두리 모두 회색 — 검정·짙은 회색은 사이트 배경에 묻혀서 안 보였다(2026-12-10 사용자 결정).
const FRAME_STROKE = '#9A9AA6';

export function ReactionChampionArt({ alt = '' }: { alt?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- 작은 아이콘이라 next/image 최적화가 이득이 없다
  return <img src="/badges/reaction-champion.svg" alt={alt} aria-hidden={alt ? undefined : true} className="h-full w-full" />;
}

export function ReactionChampionBadge({
  memberId,
  size = BADGE_SIZE,
  placement = 'top',
  className = '',
  frameClassName = '',
}: {
  memberId: string;
  /** 뱃지 한 변. 같은 줄의 다른 뱃지와 같은 값을 써야 크기가 안 어긋난다. */
  size?: string;
  /** 설명표를 펴는 방향. 위가 잘리는 상자 맨 위(반응속도 시상대)에서는 'bottom'. */
  placement?: 'top' | 'bottom';
  className?: string;
  /** 육각 뱃지에만 줄 효과(시상대의 금빛 번짐 등). 설명표까지 번지지 않게 따로 받는다. */
  frameClassName?: string;
}) {
  if (!isReactionChampion(memberId)) return null;
  const copy = BADGE_COPY.reactionChampion;

  return (
    <span
      className={`group relative inline-flex w-fit shrink-0 items-center justify-center ${className}`}
      data-testid="reaction-champion-badge"
    >
      <span className={`inline-flex ${frameClassName}`}>
        <HexFrame size={size} stroke={FRAME_STROKE}>
          <ReactionChampionArt alt="반응속도 1등 뱃지" />
        </HexFrame>
      </span>
      <BadgeTooltip
        testId="badge-tooltip-reactionChampion"
        placement={placement}
        name={copy.name}
        quip={copy.quip}
        description={copy.description}
        statLine={`${REACTION_CHAMPION.name} · 5회 평균 ${REACTION_CHAMPION.avgMs}ms`}
        artwork={
          <HexFrame size="6rem" stroke={FRAME_STROKE}>
            <ReactionChampionArt />
          </HexFrame>
        }
      />
    </span>
  );
}
