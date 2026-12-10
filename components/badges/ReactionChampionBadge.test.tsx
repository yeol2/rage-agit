import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ReactionChampionBadge } from './ReactionChampionBadge';
import { REACTION_CHAMPION, REACTION_WINNERS } from '@/lib/reactionResults';

afterEach(cleanup);

describe('ReactionChampionBadge', () => {
  it('shows the badge and its tooltip for the reaction test winner', () => {
    render(<ReactionChampionBadge memberId={REACTION_CHAMPION.memberId} />);
    expect(screen.getByTestId('reaction-champion-badge')).toBeInTheDocument();
    const tooltip = screen.getByTestId('badge-tooltip-reactionChampion');
    expect(tooltip).toHaveTextContent('[빨강! 초록! 노랑!]');
    expect(tooltip).toHaveTextContent('3...2...1...');
    expect(tooltip).toHaveTextContent(`${REACTION_CHAMPION.name} · 5회 평균 ${REACTION_CHAMPION.avgMs}ms`);
  });

  it('renders nothing for anyone else, including 2nd and 3rd place', () => {
    const { container } = render(
      <>
        <ReactionChampionBadge memberId={REACTION_WINNERS[1].memberId} />
        <ReactionChampionBadge memberId={REACTION_WINNERS[2].memberId} />
        <ReactionChampionBadge memberId="someone-else" />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
