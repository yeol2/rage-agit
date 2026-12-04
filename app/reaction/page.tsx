import type { Metadata } from 'next';
import { Nav } from '@/components/Nav';
import { Footer } from '@/components/Footer';
import { ReactionPlayground } from '@/components/reaction/ReactionPlayground';
import { ReactionClosedOverlay } from '@/components/reaction/ReactionClosedOverlay';
import { siteConfig } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: `${siteConfig.reaction.heading} | ${siteConfig.siteName}`,
};

// 예전엔 랭킹 때문에 접속마다 새로 그렸다(force-dynamic) — 무료 CPU 한도를 넘긴 원인 중 하나(2026-11-19).
// 이제 랭킹은 브라우저가 따로 받고(ReactionPlayground), 이 페이지는 1시간에 한 번만 그린다.
// 상금 배너는 마감(prize.endsAt)이 지나면 다음 번 그릴 때(최대 1시간 뒤) 사라진다.
export const revalidate = 3600;

export default function ReactionPage() {
  const copy = siteConfig.reaction;

  return (
    <main className="min-h-screen">
      <Nav />
      {/* 반응속도 이벤트 종료(2026-12-04): 본문 전체를 흐리게 덮고 클릭·키보드 포커스를 막는다(inert).
          메뉴바는 그대로 둬서 다른 페이지로 나갈 수 있게 한다. React 18 은 inert={true} 를 그리지 않아서 빈 문자열로 넘긴다(타입은 boolean 이라 우회). */}
      <div {...({ inert: '' } as object)} aria-hidden="true" className="pointer-events-none select-none blur-md">
      {/* 모든 칸(제목·배너·설명·경기장·랭킹)을 사이트 폭(max-w-shell, 메뉴바와 같은 좌우선)에 맞춘다(2026-11-16 사용자 요청). */}
      <div className="mx-auto max-w-shell px-5 pb-16 pt-16 sm:px-8">
      <section>
        <div className="flex items-center gap-4">
          <p className="hud shrink-0 text-[11px] text-accent sm:text-xs">{copy.eyebrow}</p>
          <span aria-hidden="true" className="h-px flex-1 bg-white/10" />
        </div>
        <h1 className="mt-6 text-3xl font-bold tracking-tight md:text-4xl">{copy.heading}</h1>
        <p className="mt-3 text-sm text-menu">
          적이 보이는 순간 몇 ms 만에 반응하나요? 아무나 해볼 수 있고, 랭킹은 클랜원만 올라갑니다.
        </p>

        {Date.now() < Date.parse(copy.prize.endsAt) && (
          <p className="mt-6 flex items-center gap-3 rounded-xl border border-[rgba(255,224,77,0.5)] bg-[linear-gradient(90deg,rgba(255,224,77,0.16),rgba(255,224,77,0.03))] px-4 py-3 text-sm font-bold text-foreground">
            <span aria-hidden="true" className="text-lg">🏆</span>
            {copy.prize.text}
          </p>
        )}

      </section>

      <div className="mt-10">
        <ReactionPlayground closed />
      </div>
      </div>
      <Footer />
      </div>

      <ReactionClosedOverlay />
    </main>
  );
}
