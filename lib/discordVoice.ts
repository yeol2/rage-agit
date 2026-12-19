import type { ParsedRosterRow } from '@/lib/scrimRoster';

// 디스코드 음성방에 지금 누가 있는지 읽는다.
//
// REST API 에는 "이 음성방에 있는 사람 목록" 조회가 없어서, 봇이 게이트웨이(웹소켓)에
// 잠깐 접속해 서버 정보(GUILD_CREATE — 음성 상태 포함)를 받고 바로 끊는다.
// 음성방 사람 중 GUILD_CREATE 에 멤버 정보가 안 딸려 온 사람은 user_ids 로
// 멤버 정보를 따로 요청한다(op 8 — user_ids 로 묻는 건 특수 권한(GUILD_MEMBERS)이 필요 없다).
// 하트비트 주기(약 41초)보다 훨씬 빨리 끝나므로 하트비트는 보내지 않는다.

const GATEWAY_URL = 'wss://gateway.discord.gg/?v=10&encoding=json';
const INTENT_GUILDS = 1 << 0;
const INTENT_GUILD_VOICE_STATES = 1 << 7;
const CHANNEL_TYPE_VOICE = 2;
export const SCRIM_VOICE_CHANNEL_KEYWORD = '내전대기방';

interface DiscordUser {
  id: string;
  username: string;
  global_name?: string | null;
  bot?: boolean;
}
interface DiscordMember {
  user: DiscordUser;
  nick?: string | null;
}
interface GatewayPayload {
  op: number;
  t?: string | null;
  d?: any;
}

export type VoiceCollectorStep =
  | { kind: 'send'; payload: GatewayPayload }
  | { kind: 'done'; channelName: string; rows: ParsedRosterRow[] }
  | { kind: 'error'; message: string }
  | { kind: 'wait' };

/**
 * 게이트웨이 메시지를 하나씩 받아 다음에 할 일을 돌려주는 순수 상태 기계.
 * 네트워크와 분리해 두어 테스트에서 가짜 메시지로 그대로 돌려볼 수 있다.
 */
export class VoiceRosterCollector {
  private channelName = '';
  private userIds: string[] = [];
  private members = new Map<string, DiscordMember>();

  constructor(
    private readonly token: string,
    private readonly guildId: string,
    private readonly channelId?: string,
  ) {}

  handle(payload: GatewayPayload): VoiceCollectorStep {
    if (payload.op === 10) {
      return {
        kind: 'send',
        payload: {
          op: 2,
          d: {
            token: this.token,
            intents: INTENT_GUILDS | INTENT_GUILD_VOICE_STATES,
            properties: { os: 'linux', browser: 'rageclan', device: 'rageclan' },
          },
        },
      };
    }
    if (payload.op === 9) return { kind: 'error', message: '디스코드 봇 로그인이 거절됐습니다(토큰·권한 확인).' };
    if (payload.op !== 0) return { kind: 'wait' };

    if (payload.t === 'GUILD_CREATE' && payload.d?.id === this.guildId) return this.onGuildCreate(payload.d);
    if (payload.t === 'GUILD_MEMBERS_CHUNK' && payload.d?.guild_id === this.guildId) return this.onMembersChunk(payload.d);
    return { kind: 'wait' };
  }

  private onGuildCreate(guild: {
    channels?: { id: string; name: string; type: number }[];
    voice_states?: { user_id: string; channel_id: string | null }[];
    members?: DiscordMember[];
  }): VoiceCollectorStep {
    const channel = (guild.channels ?? []).find((c) =>
      this.channelId ? c.id === this.channelId : c.type === CHANNEL_TYPE_VOICE && c.name.includes(SCRIM_VOICE_CHANNEL_KEYWORD),
    );
    if (!channel) return { kind: 'error', message: `음성방(${this.channelId ?? SCRIM_VOICE_CHANNEL_KEYWORD})을 찾지 못했습니다.` };
    this.channelName = channel.name;

    this.userIds = (guild.voice_states ?? []).filter((v) => v.channel_id === channel.id).map((v) => v.user_id);
    for (const member of guild.members ?? []) this.members.set(member.user.id, member);

    const missing = this.userIds.filter((id) => !this.members.has(id));
    if (missing.length === 0) return this.finish();
    return {
      kind: 'send',
      payload: { op: 8, d: { guild_id: this.guildId, user_ids: missing, limit: 0, nonce: 'scrim-voice' } },
    };
  }

  private onMembersChunk(chunk: { members?: DiscordMember[]; chunk_index: number; chunk_count: number }): VoiceCollectorStep {
    for (const member of chunk.members ?? []) this.members.set(member.user.id, member);
    return chunk.chunk_index + 1 >= chunk.chunk_count ? this.finish() : { kind: 'wait' };
  }

  private finish(): VoiceCollectorStep {
    const rows: ParsedRosterRow[] = [];
    for (const id of this.userIds) {
      const member = this.members.get(id);
      if (!member || member.user.bot) continue;
      rows.push({ username: member.user.username, nickname: member.nick || member.user.global_name || null });
    }
    return { kind: 'done', channelName: this.channelName, rows };
  }
}

/** 실제로 게이트웨이에 접속해 음성방 인원을 읽는다. */
export function fetchVoiceChannelRoster(options: {
  token: string;
  guildId: string;
  channelId?: string;
  timeoutMs?: number;
}): Promise<{ channelName: string; rows: ParsedRosterRow[] }> {
  const collector = new VoiceRosterCollector(options.token, options.guildId, options.channelId);

  return new Promise((resolve, reject) => {
    const socket = new WebSocket(GATEWAY_URL);
    const finish = (fn: () => void) => {
      clearTimeout(timer);
      socket.close();
      fn();
    };
    const timer = setTimeout(
      () => finish(() => reject(new Error('디스코드 응답이 너무 늦습니다.'))),
      options.timeoutMs ?? 10_000,
    );

    socket.addEventListener('message', (event) => {
      const step = collector.handle(JSON.parse(String(event.data)));
      if (step.kind === 'send') socket.send(JSON.stringify(step.payload));
      else if (step.kind === 'done') finish(() => resolve({ channelName: step.channelName, rows: step.rows }));
      else if (step.kind === 'error') finish(() => reject(new Error(step.message)));
    });
    socket.addEventListener('error', () => finish(() => reject(new Error('디스코드 접속에 실패했습니다.'))));
    socket.addEventListener('close', (event) => {
      // 정상 종료(우리가 닫음)가 아니면 원인을 알려준다 — 4004 = 토큰 오류, 4014 = 허용 안 된 intent.
      if (event.code >= 4000) finish(() => reject(new Error(`디스코드가 접속을 끊었습니다(${event.code}).`)));
    });
  });
}
