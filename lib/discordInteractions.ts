import { createPublicKey, verify } from 'node:crypto';

// 디스코드 상호작용(버튼·모달) 공용 도우미.

export const PULL_VOICE_ROSTER_BUTTON_ID = 'scrim:pull-voice-roster';

export const InteractionType = { PING: 1, MESSAGE_COMPONENT: 3 } as const;
export const InteractionResponseType = {
  PONG: 1,
  CHANNEL_MESSAGE: 4,
  DEFERRED_CHANNEL_MESSAGE: 5,
} as const;
export const EPHEMERAL = 1 << 6; // 누른 사람에게만 보이는 답

// Ed25519 공개키(hex 32바이트)를 node:crypto 가 읽는 SPKI DER 로 감싼다.
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/** 디스코드가 보낸 요청이 맞는지 서명으로 확인한다(아니면 디스코드가 엔드포인트 등록을 거절한다). */
export function verifyDiscordSignature(
  publicKeyHex: string,
  signatureHex: string | null,
  timestamp: string | null,
  rawBody: string,
): boolean {
  if (!signatureHex || !timestamp) return false;
  try {
    const key = createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKeyHex, 'hex')]),
      format: 'der',
      type: 'spki',
    });
    return verify(null, Buffer.from(timestamp + rawBody), key, Buffer.from(signatureHex, 'hex'));
  } catch {
    return false;
  }
}

/** "처리 중…"으로 먼저 답해둔 메시지를 결과로 바꾼다. */
export async function editOriginalResponse(applicationId: string, interactionToken: string, content: string) {
  const response = await fetch(
    `https://discord.com/api/v10/webhooks/${applicationId}/${interactionToken}/messages/@original`,
    { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content }) },
  );
  if (!response.ok) throw new Error(`디스코드 답장 수정 실패 ${response.status}: ${await response.text()}`);
}
