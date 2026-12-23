import { getSupabaseServer } from '@/lib/supabaseServer';
import { buildRosterEntries, type MemberForMatching, type ParsedRosterRow, type RosterEntryInput } from '@/lib/scrimRoster';
import { formatRosterUploadMessage } from '@/supabase/functions/_shared/notify.mjs';

// 내전 명단 한 벌을 새로 만든다 — 디스코드 "대기방 명단 뽑기" 버튼
// (/api/discord/interactions)이 쓴다. 들어오는 건 대기방 인원의 디스코드
// username(+서버 닉네임) 목록이다. 결과 요약은 버튼 답장으로 보여준다.

export class RosterImportError extends Error {}

export interface RosterImportResult {
  rosterId: string;
  entries: RosterEntryInput[];
  matchedCount: number;
  totalCount: number;
}

export function rosterSummaryMessage(entries: RosterEntryInput[]): string {
  return formatRosterUploadMessage({
    totalCount: entries.length,
    matchedCount: entries.filter((entry) => entry.matched).length,
    missing: entries.filter((entry) => !entry.matched),
  });
}

export async function importRoster(rows: ParsedRosterRow[]): Promise<RosterImportResult> {
  if (rows.length === 0) throw new RosterImportError('명단이 비어 있습니다.');

  const supabase = getSupabaseServer();

  const { data: clanRow, error: clanError } = await supabase.from('clans').select('id').limit(1).single();
  if (clanError || !clanRow) throw new RosterImportError('클랜 정보를 찾지 못했습니다.');

  const { data: membersData, error: membersError } = await supabase
    .from('members')
    .select('id, discord_username, discord_nickname, tier')
    .not('discord_username', 'is', null);
  if (membersError) throw new RosterImportError('클랜원 명단을 불러오지 못했습니다.');

  const members: MemberForMatching[] = (membersData ?? []).map((m) => ({
    id: m.id,
    discordUsername: m.discord_username as string,
    discordNickname: m.discord_nickname as string | null,
    tier: m.tier as number,
  }));
  const entries = buildRosterEntries(rows, members);

  const { data: rosterRow, error: rosterError } = await supabase
    .from('scrim_rosters')
    .insert({ clan_id: clanRow.id })
    .select('id')
    .single();
  if (rosterError || !rosterRow) throw new RosterImportError('명단 저장에 실패했습니다.');

  const { error: entriesError } = await supabase.from('scrim_roster_entries').insert(
    entries.map((entry) => ({
      roster_id: rosterRow.id,
      discord_username: entry.discordUsername,
      discord_nickname: entry.discordNickname,
      member_id: entry.memberId,
      tier: entry.tier,
      tier_slot: entry.tierSlot,
      matched: entry.matched,
    })),
  );
  if (entriesError) throw new RosterImportError('명단 저장에 실패했습니다.');

  return {
    rosterId: rosterRow.id as string,
    entries,
    matchedCount: entries.filter((e) => e.matched).length,
    totalCount: entries.length,
  };
}
