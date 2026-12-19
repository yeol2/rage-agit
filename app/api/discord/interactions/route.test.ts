import { generateKeyPairSync, sign } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { waitUntil, fetchVoiceChannelRoster, importRoster } = vi.hoisted(() => ({
  waitUntil: vi.fn(),
  fetchVoiceChannelRoster: vi.fn(),
  importRoster: vi.fn(),
}));
vi.mock('@vercel/functions', () => ({ waitUntil }));
vi.mock('@/lib/discordVoice', () => ({ fetchVoiceChannelRoster }));
vi.mock('@/lib/rosterImport', () => ({
  importRoster,
  rosterSummaryMessage: () => '**내전 명단 업로드 완료** — 2명 중 2명 확인',
}));

import { POST } from './route';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
// SPKI DER 의 마지막 32바이트가 디스코드 포털에 보이는 hex 공개키다.
const publicKeyHex = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('hex');

function signedRequest(body: object, { tamper = false } = {}) {
  const raw = JSON.stringify(body);
  const timestamp = '1700000000';
  const signature = sign(null, Buffer.from(timestamp + raw), privateKey).toString('hex');
  return new Request('http://localhost/api/discord/interactions', {
    method: 'POST',
    headers: { 'x-signature-ed25519': signature, 'x-signature-timestamp': timestamp },
    body: tamper ? raw.replace('}', ',"x":1}') : raw,
  });
}

const button = {
  type: 3,
  application_id: 'app1',
  token: 'itok',
  guild_id: 'g1',
  channel_id: 'staff',
  data: { custom_id: 'scrim:pull-voice-roster' },
};

describe('POST /api/discord/interactions', () => {
  beforeEach(() => {
    vi.stubEnv('DISCORD_PUBLIC_KEY', publicKeyHex);
    vi.stubEnv('DISCORD_BOT_TOKEN', 'bot-token');
    vi.stubEnv('DISCORD_GUILD_ID', 'g1');
    vi.stubEnv('DISCORD_STAFF_CHANNEL_ID', 'staff');
  });

  it.each([
    ['다른 서버', { guild_id: 'g2' }],
    ['다른 채널', { channel_id: 'general' }],
  ])('%s에서 온 버튼은 아무것도 안 하고 거절한다', async (_, override) => {
    const response = await POST(signedRequest({ ...button, ...override }));
    expect((await response.json()).data.content).toContain('운영진 채널에서만');
    expect(waitUntil).not.toHaveBeenCalled();
  });

  it('서버 ID 설정이 없으면 모든 버튼을 거절한다', async () => {
    vi.stubEnv('DISCORD_GUILD_ID', '');
    const response = await POST(signedRequest(button));
    expect((await response.json()).data.content).toContain('운영진 채널에서만');
    expect(waitUntil).not.toHaveBeenCalled();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('서명이 틀리면 401', async () => {
    const response = await POST(signedRequest({ type: 1 }, { tamper: true }));
    expect(response.status).toBe(401);
  });

  it('PING 에는 PONG', async () => {
    const response = await POST(signedRequest({ type: 1 }));
    expect(await response.json()).toEqual({ type: 1 });
  });

  it('버튼을 누르면 바로 "처리 중"(나만 보기)으로 답하고, 이어서 명단을 만들어 답장을 고친다', async () => {
    const discordFetch = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', discordFetch);
    fetchVoiceChannelRoster.mockResolvedValue({
      channelName: '🤟ㅣ내전대기방',
      rows: [
        { username: 'alice', nickname: null },
        { username: 'bob', nickname: null },
      ],
    });
    importRoster.mockResolvedValue({ entries: [] });

    const response = await POST(signedRequest(button));
    expect(await response.json()).toEqual({ type: 5, data: { flags: 64 } });

    await waitUntil.mock.calls[0][0];
    expect(fetchVoiceChannelRoster).toHaveBeenCalledWith({ token: 'bot-token', guildId: 'g1', channelId: undefined });
    expect(importRoster).toHaveBeenCalledWith([
      { username: 'alice', nickname: null },
      { username: 'bob', nickname: null },
    ]);
    const [url, init] = discordFetch.mock.calls[0];
    expect(url).toBe('https://discord.com/api/v10/webhooks/app1/itok/messages/@original');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body).content).toContain('2명을 읽어');
  });

  it('대기방이 비어 있으면 명단을 건드리지 않는다', async () => {
    const discordFetch = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', discordFetch);
    fetchVoiceChannelRoster.mockResolvedValue({ channelName: '🤟ㅣ내전대기방', rows: [] });

    await POST(signedRequest(button));
    await waitUntil.mock.calls[0][0];

    expect(importRoster).not.toHaveBeenCalled();
    expect(JSON.parse(discordFetch.mock.calls[0][1].body).content).toContain('아무도 없어요');
  });

  it('실패하면 이유를 답장에 적는다', async () => {
    const discordFetch = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', discordFetch);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchVoiceChannelRoster.mockRejectedValue(new Error('디스코드 응답이 너무 늦습니다.'));

    await POST(signedRequest(button));
    await waitUntil.mock.calls[0][0];

    expect(JSON.parse(discordFetch.mock.calls[0][1].body).content).toBe('⚠️ 명단 뽑기 실패: 디스코드 응답이 너무 늦습니다.');
  });
});
