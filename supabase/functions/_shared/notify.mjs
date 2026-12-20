// 03 내전 시트의 "폴링" 버튼 결과를 디스코드로 알린다.
// 웹훅 URL 하나면 되고 봇은 필요 없다.
//
// 내전 도중에는 매 라운드가 끝날 때마다 이 버튼을 누른다. 눌러놓고 다른 걸
// 보고 있어도 "몇 초 만에 들어왔는지"가 남아야, 다음에 언제쯤 누르면 되는지
// 감이 잡힌다.

// 한국시간으로 보여준다 — 내전이 한국시간 저녁에 열리므로 UTC 로 적으면 헷갈린다.
function toKstTime(isoString) {
  const d = new Date(new Date(isoString).getTime() + 9 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

// 밀리초를 사람이 읽는 길이로. 1분을 넘기는 일이 잦아서 분까지 쓴다.
function formatDuration(ms) {
  if (ms < 1000) return `${ms}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}초`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}분 ${Math.round(seconds - minutes * 60)}초`;
}

// 한 세션은 4라운드다. 이 수를 채우면 리더보드 갱신과 우승 확정이 열린다.
const ROUNDS_PER_SESSION = 4;

/**
 * 새로 기록된 라운드 하나를 알리는 문구.
 *
 * **라운드 하나에 알림 하나다.** 한 세션이면 4번 온다. 한 번 폴링에 매치가
 * 둘 이상 잡히면(늦게 눌렀을 때) 그만큼 여러 번 부른다 — 라운드 하나가
 * 조용히 넘어가면 어디까지 들어왔는지 세기 어렵다.
 *
 * 못 잡은 시도는 부르지 않는다 — 버튼 한 번에 최대 수십 번 두드리므로
 * 매번 보내면 알림이 무뎌져서 정작 볼 것이 안 보인다.
 */
export function formatManualPollMessage({
  scrimDate,
  roundNo,
  attempt,
  pressedAt,
  finishedAt,
  pollingMs,
  persistMs,
}) {
  const totalMs = new Date(finishedAt).getTime() - new Date(pressedAt).getTime();
  const lines = [
    `**폴링 완료!** ${scrimDate} 내전 — ${roundNo}라운드 기록`,
    `· 버튼 누름 ${toKstTime(pressedAt)} → 매치 발견 ${toKstTime(finishedAt)}`,
    `· 총 걸린 시간 **${formatDuration(totalMs)}** (${attempt}번째 시도에서 발견)`,
    // 아래 둘은 매치를 잡은 마지막 시도만의 시간이다. 총 시간에는 그 앞의
    // 헛시도와 시도 사이 대기가 다 들어 있어서, 둘을 더해도 총합이 안 된다.
    `   └ 마지막 시도: PUBG 조회 ${formatDuration(pollingMs)} + 저장·시트 반영 ${formatDuration(persistMs)}`,
  ];

  // 마지막 라운드까지 차면 등수 스냅샷과 리더보드 갱신도 이때 일어난다.
  if (roundNo >= ROUNDS_PER_SESSION) {
    lines.push('');
    lines.push(
      `${ROUNDS_PER_SESSION}라운드가 다 찼다 — 리더보드를 갱신했다. 우승 확정을 누르면 된다.`,
    );
  }

  return lines.join('\n');
}

// 명단에 있는데 members 에서 못 찾은 디스코드 ID 를 한 번에 몇 명까지 적을지.
// 디스코드 메시지는 2000자 제한이 있고, 스무 명을 넘겼다면 목록을 다 읽는 것보다
// "뭔가 크게 어긋났다"는 사실이 먼저 전해져야 한다.
const MAX_LISTED_MISSING = 20;

/**
 * 디스코드 "대기방 명단 뽑기" 버튼 결과(버튼 답장)를 만든다.
 *
 * **못 찾은 ID 를 이름으로 적는 것이 이 답장의 핵심이다.** 화면은 못 찾은 사람을
 * 회색 줄로 보여주지만, 관리자는 명단을 뽑은 직후 팀을 짜느라 그 줄을 지나치기 쉽고
 * 나중에 누구를 등록해야 했는지 되짚기 어렵다. 그래서 ID 를 남긴다 — members 에
 * 등록할 때 그대로 복사해 쓸 수 있어야 하므로 코드 서식으로 감싼다.
 *
 * missing 은 대기방에는 있는데 members 에 없는 사람들이다. 닉네임은 디스코드
 * 서버 닉네임이라 비어 있을 수 있지만, 못 찾은 사람에게는 그것이 유일한 단서다.
 */
export function formatRosterUploadMessage({ totalCount, matchedCount, missing }) {
  const missingCount = totalCount - matchedCount;
  const lines = [`**내전 명단 뽑기 완료** — ${totalCount}명 중 ${matchedCount}명 확인`];

  if (missingCount === 0) {
    lines.push('전원 클랜원 명단에서 찾았다.');
    return lines.join('\n');
  }

  lines.push(`**${missingCount}명은 디스코드 ID 를 못 찾았다.**`);
  lines.push('');
  for (const person of missing.slice(0, MAX_LISTED_MISSING)) {
    const hint = person.discordNickname ? ` (파일 속 닉네임: ${person.discordNickname})` : '';
    lines.push(`· \`${person.discordUsername}\`${hint}`);
  }
  if (missing.length > MAX_LISTED_MISSING) {
    lines.push(`· … 외 ${missing.length - MAX_LISTED_MISSING}명`);
  }
  lines.push('');
  lines.push('클랜원 명단에 discord_username 을 등록하면 다음에 뽑을 때부터 잡힌다.');

  return lines.join('\n');
}

/**
 * 그 내전에서 아직 클랜원과 안 묶인 참가자를 알린다.
 *
 * 폴링은 매치 참가자를 **전원** 저장하지만, 그중 어느 PUBG 계정이 누구인지는
 * `member_pubg_accounts` 에 등록돼 있어야만 안다. 안 묶인 사람은 시트에 PUBG
 * 닉네임 그대로 뜨고 팀 킬 합계에는 들어가지만, **그 사람 개인 기록에는 아무것도
 * 안 남는다** — 리더보드도 깐부도 맵 기록도 통째로 빠진다.
 *
 * 2026-09-03 내전이 그랬다. Ez_2pan4pan 이 부계정으로 뛰었는데 계정이 안 묶여
 * 있어서 4경기가 통째로 사라졌고, 다음 날 시트를 눈으로 보다가 "9번 팀이 3명이네"
 * 하고 발견했다. 그래서 그날 바로 알도록 한다.
 *
 * 대개는 외부인이 아니라 우리 클랜원의 부계정이다. 묶는 방법까지 같이 적어둔다.
 *
 * 닉네임만 적으면 시트에서 그 사람을 눈으로 찾는 데 시간이 걸린다. 그래서
 * **몇 번 팀 몇 번째 칸**인지 같이 적는다 — 02 표에서 바로 그 자리를 짚을 수
 * 있고, 그 자리의 명단 이름이 곧 "누구의 부계정인지"에 대한 답이기 때문이다.
 * 그 값은 호출부가 명단(로스터)에서 구해 넘긴다 — 명단에 있는데 그날 기록이
 * 없는 사람이 곧 안 묶인 계정의 주인이다. 명단이 없으면 PUBG 닉만 적는다.
 *
 * accounts 는 실제로 뛴 PUBG 닉 목록이다. 묶을 때 복사해 쓰라고 따로 적는다 —
 * 한 줄에 붙이려면 누가 어느 계정인지 짝을 지어야 하는데, 명단 팀 번호와
 * PUBG 가 매긴 팀 번호가 자주 어긋나서 그 짝짓기를 믿을 수 없다.
 */
export function formatUnlinkedPlayersMessage(args) {
  return [
    formatUnlinkedSummary(args),
    '',
    '시트에는 이 닉네임 그대로 뜨고 팀 점수에도 들어간다.',
    '다만 개인 기록(리더보드·깐부·맵)에는 안 남으니, 부계정이면 묶어줄 것:',
    '`node scripts/link-alt-account.mjs <본계정> <부계정>` → `node scripts/relink-participants.mjs`',
  ].join('\n');
}

/**
 * 미등록 참가자 알림의 본문(제목 · 누가 어디 · 안 묶인 계정)만. 자동 확정 알림이
 * 따로 보내지 않고 자기 메시지 안에 끼워 넣을 때 쓴다 — 자동화가 돌 때는 DM 이
 * 한 번만 와야 한다(사용자 요청, 2026-11-14).
 */
export function formatUnlinkedSummary({ scrimDate, players, accounts = [] }) {
  const lines = [`**미등록 참가자** ${scrimDate} 내전 — ${players.length}명이 클랜원과 안 묶였다.`, ''];
  for (const player of players.slice(0, MAX_LISTED_MISSING)) {
    // 예전 호출부는 닉네임 문자열만 넘겼다 — 둘 다 받는다.
    const { ign, teamNumber = null, tierSlot = null } =
      typeof player === 'string' ? { ign: player } : player;
    const where = [
      teamNumber === null ? null : `${teamNumber}번팀`,
      // 칸 번호는 "티어"가 아니라 "몇 번째 칸"으로 적는다 — 3번째 칸에 3.5티어가
      // 앉기도 해서, 티어로 읽으면 그 사람 티어로 오해한다.
      tierSlot === null ? null : `${tierSlot}번째 칸`,
    ].filter(Boolean);
    lines.push(where.length ? `· ${where.join(' ')} 미연결 — ${ign}` : `· \`${ign}\``);
  }
  if (players.length > MAX_LISTED_MISSING) {
    lines.push(`· … 외 ${players.length - MAX_LISTED_MISSING}명`);
  }
  if (accounts.length > 0) {
    lines.push('');
    lines.push(`안 묶인 계정: ${accounts.map((ign) => `\`${ign}\``).join(', ')}`);
  }
  return lines.join('\n');
}

// 자동 확정 알림에 우승팀 말고 몇 위까지 적을지.
const AUTO_CONFIRM_LISTED_TEAMS = 3;

/**
 * 목·일 자동 폴링(크론)이 4경기를 다 잡고 우승을 확정·저장한 결과.
 *
 * 사람이 버튼을 누르지 않았으므로 "언제 저장됐는지"와 "무엇이 저장됐는지"가
 * 이 알림 하나로 다 전해져야 한다. 저장된 인원(savedMembers)을 같이 적는 건
 * 미연결 참가자가 있으면 64명보다 적게 저장되기 때문이다 — 정리한 뒤 03 시트에서
 * 우승 확정을 다시 누르면 덮어쓴다.
 *
 * teams 는 standing 순으로 정렬된 팀 목록이다.
 */
export function formatAutoConfirmMessage({
  scrimDate,
  confirmedAt,
  lowTier,
  teams,
  savedTeams,
  savedMembers,
  // { players, accounts } — formatUnlinkedSummary 와 같은 모양. 없거나 비었으면 안 적는다.
  unlinked = null,
}) {
  const medals = ['🥇', '🥈', '🥉'];
  const lines = [
    `**자동 저장 완료** ${scrimDate} ${lowTier ? '저티어 ' : ''}내전 — ${toKstTime(confirmedAt)} 확정`,
    '',
  ];
  for (const [i, team] of teams.slice(0, AUTO_CONFIRM_LISTED_TEAMS).entries()) {
    const label = medals[i] ?? `${team.standing}위`;
    lines.push(
      `${label} ${team.teamNumber}번팀 **${team.totalScore}점** (순위 ${team.totalPlacementPoints} + 킬 ${team.totalKills})`,
    );
    // 이름 속 _ * ~ ` | 를 그대로 두면 디스코드가 서식으로 먹는다 —
    // Ez_ZiDe-_-v 가 EzZiDe--v 로 보였다(2026-11-14 테스트).
    if (i === 0 && team.players?.length) {
      const escaped = team.players.map((name) => name.replace(/([_*~`|\\])/g, '\\$1'));
      lines.push(`   └ ${escaped.join(', ')}`);
    }
  }
  lines.push('');
  lines.push(`리더보드 저장: ${savedTeams}팀 · ${savedMembers}명`);
  if (lowTier) lines.push('저티어 내전이라 우승팀은 꽃게들의 왕, 리더보드 집계에는 안 들어간다.');
  // 자동화가 돌 때는 DM 이 한 번만 와야 한다 — 미연결 명단을 따로 보내지 않고
  // 여기 끼운다. 미연결이 없으면 재확정 안내도 필요 없다.
  if (unlinked && unlinked.players.length > 0) {
    lines.push('');
    lines.push(formatUnlinkedSummary({ scrimDate, ...unlinked }));
    lines.push('');
    lines.push('미연결 참가자를 정리했다면 03 시트에서 우승 확정을 다시 누르면 덮어쓴다.');
  }
  return lines.join('\n');
}

export async function sendDiscord(webhookUrl, content) {
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) throw new Error(`디스코드 전송 실패 ${res.status}: ${await res.text()}`);
}
