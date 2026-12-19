// 운영진-봇 채널에 "내전대기방 명단 뽑기" 버튼 메시지를 올린다(한 번만 하면 된다).
// 버튼은 봇이 직접 보낸 메시지에만 달 수 있어서 웹훅이 아니라 봇 토큰으로 보낸다.
//
//   node scripts/post-roster-button.mjs <채널ID>
//
// .env.local 의 DISCORD_BOT_TOKEN 을 쓴다. 올린 뒤 디스코드에서 메시지를 고정해 두면 된다.
import { readFileSync } from 'node:fs';

const channelId = process.argv[2];
if (!channelId) {
  console.error('사용법: node scripts/post-roster-button.mjs <채널ID>');
  process.exit(1);
}

const env = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
const token = env.match(/^DISCORD_BOT_TOKEN=(.*)$/m)?.[1]?.replace(/^"|"$/g, '').trim();
if (!token) {
  console.error('.env.local 에 DISCORD_BOT_TOKEN 이 없습니다.');
  process.exit(1);
}

const response = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
  method: 'POST',
  headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
  // 안내 글 없이 버튼만 둔다 — 운영진 채널에 깔끔하게 고정해 두는 용도.
  body: JSON.stringify({
    components: [
      {
        type: 1,
        components: [{ type: 2, style: 1, label: '대기방 명단 뽑기', emoji: { name: '🎧' }, custom_id: 'scrim:pull-voice-roster' }],
      },
    ],
  }),
});

if (!response.ok) {
  console.error('실패', response.status, await response.text());
  process.exit(1);
}
const message = await response.json();
console.log(`버튼 메시지를 올렸어요(메시지 ID ${message.id}). 디스코드에서 메시지를 고정해 두세요.`);
