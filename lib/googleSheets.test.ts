import { generateKeyPairSync, createVerify } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildServiceAccountJwt,
  teamSheetRange,
  teamSheetValues,
  writeTeamSheet,
} from './googleSheets';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

function decode(part: string) {
  return JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
}

describe('buildServiceAccountJwt', () => {
  it('시트 권한 claim 을 담고 RS256 으로 서명한다', () => {
    // Vercel 에 넣을 때처럼 줄바꿈을 "\n" 글자로 바꿔도 동작해야 한다.
    const jwt = buildServiceAccountJwt({ email: 'bot@x.iam.gserviceaccount.com', privateKey: pem.replace(/\n/g, '\\n') }, 1000);
    const [header, claims, signature] = jwt.split('.');

    expect(decode(header)).toEqual({ alg: 'RS256', typ: 'JWT' });
    expect(decode(claims)).toMatchObject({
      iss: 'bot@x.iam.gserviceaccount.com',
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      iat: 1000,
      exp: 4600,
    });
    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${header}.${claims}`);
    expect(verifier.verify(publicKey, Buffer.from(signature.replace(/-/g, '+').replace(/_/g, '/'), 'base64'))).toBe(true);
  });
});

describe('teamSheetValues', () => {
  it('17줄까지 채우고 남는 줄은 빈칸으로 둔다', () => {
    const values = teamSheetValues([
      ['a', 'b', 'c', 'd'],
      ['e', 'f', 'g', 'h'],
    ]);
    expect(values).toHaveLength(17);
    expect(values[0]).toEqual(['a', 'b', 'c', 'd']);
    expect(values[1]).toEqual(['e', 'f', 'g', 'h']);
    expect(values[16]).toEqual(['', '', '', '']);
    expect(teamSheetRange()).toBe("'팀(랜덤)'!B2:E18");
  });
});

describe('writeTeamSheet', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('설정이 없으면 아무 요청도 안 보내고 false', async () => {
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await writeTeamSheet([['a', 'b', 'c', 'd']])).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('토큰을 받아 팀(랜덤) 탭 범위에 PUT 한다', async () => {
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL', 'bot@x.iam.gserviceaccount.com');
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY', pem);
    vi.stubEnv('TEAM_SHEET_SPREADSHEET_ID', 'SHEET123');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'tok' })))
      .mockResolvedValueOnce(new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);

    expect(await writeTeamSheet([['a', 'b', 'c', 'd']])).toBe(true);

    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe(
      `https://sheets.googleapis.com/v4/spreadsheets/SHEET123/values/${encodeURIComponent("'팀(랜덤)'!B2:E18")}?valueInputOption=RAW`,
    );
    expect(init.method).toBe('PUT');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body).values[0]).toEqual(['a', 'b', 'c', 'd']);
  });

  it('시트가 거절하면 에러를 던진다', async () => {
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL', 'bot@x.iam.gserviceaccount.com');
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY', pem);
    vi.stubEnv('TEAM_SHEET_SPREADSHEET_ID', 'SHEET123');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'tok' })))
        .mockResolvedValueOnce(new Response('no permission', { status: 403 })),
    );
    await expect(writeTeamSheet([])).rejects.toThrow('403');
  });
});
