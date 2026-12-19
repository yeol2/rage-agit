import { createSign } from 'node:crypto';

// 구글 시트에 값을 쓰는 최소 클라이언트.
// googleapis 패키지는 무겁고(번들·콜드스타트 CPU) 우리가 쓰는 건 "값 쓰기" 하나라서,
// 서비스 계정 JWT 서명 → 액세스 토큰 → values.update 호출만 직접 한다.

export type ServiceAccount = { email: string; privateKey: string };

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

// Vercel 환경변수에 넣으면 줄바꿈이 "\n" 글자로 들어오는 경우가 많아 되돌린다.
export function normalizePrivateKey(raw: string): string {
  return raw.replace(/\\n/g, '\n');
}

export function buildServiceAccountJwt(account: ServiceAccount, nowSeconds: number): string {
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({
      iss: account.email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const signature = base64url(signer.sign(normalizePrivateKey(account.privateKey)));
  return `${header}.${claims}.${signature}`;
}

async function fetchAccessToken(account: ServiceAccount): Promise<string> {
  const assertion = buildServiceAccountJwt(account, Math.floor(Date.now() / 1000));
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!response.ok) throw new Error(`구글 토큰 발급 실패 (${response.status}): ${await response.text()}`);
  return ((await response.json()) as { access_token: string }).access_token;
}

/** range(A1 표기, 예: "'팀(랜덤)'!B2:E18") 에 values 를 그대로 덮어쓴다. */
export async function writeSheetValues(
  account: ServiceAccount,
  spreadsheetId: string,
  range: string,
  values: string[][],
): Promise<void> {
  const token = await fetchAccessToken(account);
  const url =
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}` +
    `/values/${encodeURIComponent(range)}?valueInputOption=RAW`;
  const response = await fetch(url, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ range, majorDimension: 'ROWS', values }),
  });
  if (!response.ok) throw new Error(`시트 쓰기 실패 (${response.status}): ${await response.text()}`);
}

// ── 내전 시트 "팀(랜덤)" 탭 ─────────────────────────────────────────────
// A열 = (#01)…, B~E열 = 팀원1~4, 2행부터 팀. 17팀 내전도 있어서 17행까지 비워 쓴다 —
// 이전 내전보다 팀이 적으면 아래 남은 줄이 지워져야 하기 때문이다.
export const TEAM_SHEET_TAB = '팀(랜덤)';
export const TEAM_SHEET_MAX_TEAMS = 17;

export function teamSheetRange(): string {
  return `'${TEAM_SHEET_TAB}'!B2:E${1 + TEAM_SHEET_MAX_TEAMS}`;
}

/** teams[i] = i+1번 팀의 [1티어, 2티어, 3티어, 4티어] 이름. 모자란 줄은 빈칸으로 채운다. */
export function teamSheetValues(teams: string[][]): string[][] {
  return Array.from({ length: TEAM_SHEET_MAX_TEAMS }, (_, i) => {
    const members = teams[i] ?? [];
    return [0, 1, 2, 3].map((slot) => members[slot] ?? '');
  });
}

/** 환경변수가 다 있으면 시트에 쓰고 true, 설정이 없으면 아무것도 안 하고 false. */
export async function writeTeamSheet(teams: string[][]): Promise<boolean> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  const spreadsheetId = process.env.TEAM_SHEET_SPREADSHEET_ID;
  if (!email || !privateKey || !spreadsheetId) return false;
  await writeSheetValues({ email, privateKey }, spreadsheetId, teamSheetRange(), teamSheetValues(teams));
  return true;
}
