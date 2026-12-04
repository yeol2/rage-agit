'use client';

import { useState } from 'react';
import type { ReactionRankEntry } from '@/lib/reaction';
import { ReactionRanking } from './ReactionRanking';

// 반응속도 이벤트 종료 안내(2026-12-04). 뒤 페이지는 흐리게 막아 두고, 가운데 박스에서
// "순위 보러가기"를 누르면 그 자리에 TOP 20 랭킹을 띄운다. 랭킹은 누를 때 처음 받아온다.
export function ReactionClosedOverlay() {
  const [open, setOpen] = useState(false);
  const [ranking, setRanking] = useState<ReactionRankEntry[] | null>(null);

  const showRanking = () => {
    setOpen(true);
    if (ranking) return;
    fetch('/api/reaction')
      .then((response) => response.json())
      .then((data) => setRanking(Array.isArray(data.ranking) ? data.ranking : []))
      .catch(() => setRanking([]));
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center px-5 pb-6 pt-20">
      {open ? (
        <div className="flex max-h-full w-full max-w-shell flex-col gap-3">
          <div className="min-h-0 overflow-y-auto rounded-2xl shadow-2xl">
            <ReactionRanking ranking={ranking} highlightMemberId={null} />
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mx-auto shrink-0 rounded-xl border border-white/15 bg-black/70 px-6 py-2.5 text-sm font-bold backdrop-blur hover:bg-black/80"
          >
            닫기
          </button>
        </div>
      ) : (
        <div
          role="status"
          className="w-full max-w-sm rounded-2xl border border-white/15 bg-black/70 px-8 py-10 text-center shadow-2xl backdrop-blur"
        >
          <p className="text-2xl font-bold tracking-tight">참가해주셔서 감사합니다!</p>
          <p className="mt-3 text-lg font-bold text-accent">집계중!</p>
          <button
            type="button"
            onClick={showRanking}
            className="mt-8 rounded-xl bg-accent px-6 py-2.5 text-sm font-bold text-black hover:brightness-110"
          >
            순위 보러가기
          </button>
        </div>
      )}
    </div>
  );
}
