import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import {
  EPHEMERAL,
  InteractionResponseType,
  InteractionType,
  PULL_VOICE_ROSTER_BUTTON_ID,
  editOriginalResponse,
  verifyDiscordSignature,
} from '@/lib/discordInteractions';
import { fetchVoiceChannelRoster } from '@/lib/discordVoice';
import { importRoster, rosterSummaryMessage } from '@/lib/rosterImport';

const SITE_URL = 'https://www.rageclan.site';

// 디스코드 개발자 포털의 "Interactions Endpoint URL" 이 여기를 가리킨다.
// 버튼을 누르면 디스코드가 이 주소로 POST 한다.

interface Interaction {
  type: number;
  application_id: string;
  token: string;
  guild_id?: string;
  data?: { custom_id?: string };
}

// 운영진-봇 채널의 "내전대기방 명단 뽑기" 버튼.
// 채널 자체가 운영진만 보이는 곳이라 누른 사람 권한은 따로 따지지 않는다.
async function pullVoiceRoster(interaction: Interaction) {
  const reply = (content: string) => editOriginalResponse(interaction.application_id, interaction.token, content);

  try {
    const token = process.env.DISCORD_BOT_TOKEN;
    if (!token || !interaction.guild_id) throw new Error('봇 설정(DISCORD_BOT_TOKEN)이 없습니다.');

    const { channelName, rows } = await fetchVoiceChannelRoster({
      token,
      guildId: interaction.guild_id,
      channelId: process.env.DISCORD_SCRIM_VOICE_CHANNEL_ID || undefined,
    });
    if (rows.length === 0) {
      await reply(`🔇 **${channelName}** 에 지금 아무도 없어요. 사이트 명단은 그대로예요.`);
      return;
    }

    const { entries } = await importRoster(rows);
    await reply(
      [`🎧 **${channelName}** 에서 ${rows.length}명을 읽어 사이트 명단을 새로 만들었어요.`, '', rosterSummaryMessage(entries), '', `${SITE_URL}/team-builder`].join('\n'),
    );
  } catch (error) {
    console.error('[discord] 대기방 명단 뽑기 실패', error);
    await reply(`⚠️ 명단 뽑기 실패: ${error instanceof Error ? error.message : String(error)}`).catch(() => {});
  }
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const publicKey = process.env.DISCORD_PUBLIC_KEY ?? '';
  const valid = verifyDiscordSignature(
    publicKey,
    request.headers.get('x-signature-ed25519'),
    request.headers.get('x-signature-timestamp'),
    rawBody,
  );
  if (!valid) return new NextResponse('invalid request signature', { status: 401 });

  const interaction = JSON.parse(rawBody) as Interaction;

  if (interaction.type === InteractionType.PING) {
    return NextResponse.json({ type: InteractionResponseType.PONG });
  }

  if (interaction.type === InteractionType.MESSAGE_COMPONENT && interaction.data?.custom_id === PULL_VOICE_ROSTER_BUTTON_ID) {
    // 디스코드는 3초 안에 답을 받아야 한다 — "생각 중…"으로 먼저 답하고,
    // 음성방 읽기·명단 저장은 응답을 보낸 뒤에 이어서 한다.
    waitUntil(pullVoiceRoster(interaction));
    return NextResponse.json({ type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE, data: { flags: EPHEMERAL } });
  }

  return NextResponse.json({
    type: InteractionResponseType.CHANNEL_MESSAGE,
    data: { content: '알 수 없는 버튼이에요.', flags: EPHEMERAL },
  });
}
