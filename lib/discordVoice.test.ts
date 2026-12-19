import { describe, expect, it } from 'vitest';
import { VoiceRosterCollector } from './discordVoice';

const GUILD = 'g1';
const channels = [
  { id: 'text', name: '운영진-봇', type: 0 },
  { id: 'wait', name: '🤟ㅣ내전대기방', type: 2 },
  { id: 'other', name: '잡담방', type: 2 },
];
const member = (id: string, username: string, nick: string | null = null, bot = false) => ({
  user: { id, username, global_name: null, bot },
  nick,
});

describe('VoiceRosterCollector', () => {
  it('HELLO 를 받으면 GUILDS + 음성 상태 intent 로 로그인한다', () => {
    const step = new VoiceRosterCollector('tok', GUILD).handle({ op: 10, d: { heartbeat_interval: 41250 } });
    expect(step).toEqual({
      kind: 'send',
      payload: expect.objectContaining({ op: 2, d: expect.objectContaining({ token: 'tok', intents: 129 }) }),
    });
  });

  it('이름에 내전대기방이 들어간 음성방 사람만 고르고 봇은 뺀다', () => {
    const collector = new VoiceRosterCollector('tok', GUILD);
    const step = collector.handle({
      op: 0,
      t: 'GUILD_CREATE',
      d: {
        id: GUILD,
        channels,
        voice_states: [
          { user_id: 'u1', channel_id: 'wait' },
          { user_id: 'u2', channel_id: 'other' },
          { user_id: 'b1', channel_id: 'wait' },
        ],
        members: [member('u1', 'alice', 'Ez_Alice'), member('u2', 'bob'), member('b1', 'musicbot', null, true)],
      },
    });
    expect(step).toEqual({ kind: 'done', channelName: '🤟ㅣ내전대기방', rows: [{ username: 'alice', nickname: 'Ez_Alice' }] });
  });

  it('멤버 정보가 없는 사람은 user_ids 로 요청하고, 마지막 조각에서 끝낸다', () => {
    const collector = new VoiceRosterCollector('tok', GUILD);
    const ask = collector.handle({
      op: 0,
      t: 'GUILD_CREATE',
      d: {
        id: GUILD,
        channels,
        voice_states: [
          { user_id: 'u1', channel_id: 'wait' },
          { user_id: 'u3', channel_id: 'wait' },
        ],
        members: [member('u1', 'alice')],
      },
    });
    expect(ask).toEqual({ kind: 'send', payload: expect.objectContaining({ op: 8, d: expect.objectContaining({ user_ids: ['u3'] }) }) });

    const done = collector.handle({
      op: 0,
      t: 'GUILD_MEMBERS_CHUNK',
      d: { guild_id: GUILD, chunk_index: 0, chunk_count: 1, members: [member('u3', 'carol', 'Ez_Carol')] },
    });
    expect(done).toEqual({
      kind: 'done',
      channelName: '🤟ㅣ내전대기방',
      rows: [
        { username: 'alice', nickname: null },
        { username: 'carol', nickname: 'Ez_Carol' },
      ],
    });
  });

  it('채널 ID 를 주면 이름 대신 그 채널을 쓴다', () => {
    const step = new VoiceRosterCollector('tok', GUILD, 'other').handle({
      op: 0,
      t: 'GUILD_CREATE',
      d: { id: GUILD, channels, voice_states: [{ user_id: 'u2', channel_id: 'other' }], members: [member('u2', 'bob')] },
    });
    expect(step).toMatchObject({ kind: 'done', channelName: '잡담방', rows: [{ username: 'bob' }] });
  });

  it('음성방이 없거나 로그인이 거절되면 에러', () => {
    const collector = new VoiceRosterCollector('tok', GUILD);
    expect(collector.handle({ op: 0, t: 'GUILD_CREATE', d: { id: GUILD, channels: [channels[0]] } }).kind).toBe('error');
    expect(collector.handle({ op: 9, d: false }).kind).toBe('error');
  });

  it('다른 서버 GUILD_CREATE 는 무시한다', () => {
    expect(new VoiceRosterCollector('tok', GUILD).handle({ op: 0, t: 'GUILD_CREATE', d: { id: 'other' } })).toEqual({ kind: 'wait' });
  });
});
