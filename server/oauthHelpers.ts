import crypto from 'node:crypto';
import type { Request } from 'express';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

export type OAuthFlowMode = 'popup' | 'redirect';

export interface PendingStateEntry {
  nonceHash: string;
  redirectUri: string;
  mode: OAuthFlowMode;
  expiresAt: number;
}

interface SessionEntry {
  accessToken: string;
  openId?: string;
  scope?: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __tiktokPendingStates?: Map<string, PendingStateEntry>;
  __tiktokSessions?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__tiktokPendingStates ??= new Map());
const sessions = (globalStore.__tiktokSessions ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

const SAFE_HOST_REGEX =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*(?::\d{1,5})?$/i;

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getRequestBaseUrl(req: Request): string {
  const rawHostHeader = req.headers['x-forwarded-host'] || req.headers['host'];
  const rawHost = Array.isArray(rawHostHeader)
    ? rawHostHeader[0]
    : rawHostHeader;
  const host = rawHost?.split(',')[0]?.trim();

  if (host && SAFE_HOST_REGEX.test(host)) {
    const hostnameOnly = host.split(':')[0].toLowerCase();
    const isLocal =
      hostnameOnly === 'localhost' ||
      hostnameOnly === '127.0.0.1' ||
      hostnameOnly === '0.0.0.0';

    if (isLocal && process.env['APP_URL']) {
      return getAppUrl();
    }

    const protoHeader = req.headers['x-forwarded-proto'];
    const protoRaw = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
    const proto = isLocal && protoRaw?.split(',')[0]?.trim() === 'http' ? 'http' : 'https';
    return `${proto}://${host}`;
  }

  return getAppUrl();
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(
  originHeader: string | undefined,
  req?: Request
): boolean {
  let candidateOrigin = originHeader;
  if (!candidateOrigin && req?.headers.referer) {
    try {
      candidateOrigin = new URL(req.headers.referer).origin;
    } catch {
      return false;
    }
  }
  if (!candidateOrigin) return false;
  if (candidateOrigin === getExpectedOrigin()) return true;
  if (req) {
    try {
      return candidateOrigin === new URL(getRequestBaseUrl(req)).origin;
    } catch {
      return false;
    }
  }
  return false;
}

export function getRedirectUri(callbackPath = '/auth/callback', req?: Request): string {
  const base = req ? getRequestBaseUrl(req) : getAppUrl();
  return `${base}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(
  redirectUri: string,
  mode: OAuthFlowMode = 'popup'
): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    redirectUri,
    mode,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): PendingStateEntry | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return null;
  }
  return entry;
}

export function peekOAuthStateMode(incomingState: string | undefined): OAuthFlowMode {
  if (!incomingState) return 'popup';
  return pendingStates.get(incomingState)?.mode ?? 'popup';
}

export function saveSessionToken(
  sessionId: string,
  accessToken: string,
  openId?: string,
  scope?: string,
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, {
    accessToken,
    openId,
    scope,
    expiresAt: now + SESSION_TTL_MS,
  });
}

export function getSessionToken(sessionId: string | undefined): SessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteSessionToken(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'فشل تسجيل الدخول عبر تيك توك' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const safeErrorText = (errorMessage || 'تعذر إتمام الربط.')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const statusTitle = success
    ? 'تم ربط حساب تيك توك بنجاح'
    : 'تعذر إكمال تسجيل الدخول عبر تيك توك';
  const statusDetail = success
    ? 'يمكنك الآن إغلاق هذه النافذة والعودة إلى تطبيق تيك فلو.'
    : safeErrorText;

  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>حالة ربط تيك توك — تيك فلو</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 32px 16px; display: flex; align-items: center; justify-content: center; min-height: 100vh; box-sizing: border-box; }
      .box { max-width: 420px; width: 100%; background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 24px; text-align: center; }
      h1 { font-size: 1.125rem; margin: 0 0 10px; color: ${success ? '#4ade80' : '#fda4af'}; }
      p { font-size: 0.875rem; color: #cbd5e1; line-height: 1.6; margin: 0 0 20px; }
      .btn { display: inline-block; padding: 10px 18px; border-radius: 8px; background: #fe2c55; color: #fff; font-weight: 700; font-size: 0.875rem; border: none; cursor: pointer; text-decoration: none; }
      .link { display: block; margin-top: 12px; color: #94a3b8; font-size: 0.8rem; text-decoration: none; }
    </style>
  </head>
  <body>
    <div class="box">
      <h1>${statusTitle}</h1>
      <p>${statusDetail}</p>
      <button type="button" class="btn" onclick="window.close()">إغلاق والعودة للتطبيق</button>
      <a href="/" class="link">أو اضغط هنا لفتح التطبيق مباشرة</a>
    </div>
    <script>
      (function () {
        var msg = ${safeJson};
        try {
          if (typeof BroadcastChannel !== 'undefined') {
            var ch = new BroadcastChannel('tikflow_oauth');
            ch.postMessage(msg);
            ch.close();
          }
        } catch (e) {}
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage(msg, window.location.origin);
          }
        } catch (e) {}
        if (msg.type === 'OAUTH_AUTH_SUCCESS') {
          setTimeout(function () {
            window.close();
          }, 350);
        }
      })();
    </script>
  </body>
</html>`;
}
