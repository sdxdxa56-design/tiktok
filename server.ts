import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getRequestBaseUrl,
  getSessionToken,
  isAllowedRequestOrigin,
  peekOAuthStateMode,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from './server/oauthHelpers.ts';
import {
  renderPrivacyPolicyHtml,
  renderTermsOfServiceHtml,
} from './server/legalPages.ts';
import {
  claimInitialAdminPasscode,
  createAdminSessionToken,
  isAdminSetupRequired,
  requireAdminAuth,
  verifyAdminBearerToken,
  verifyAdminPasscode,
} from './server/adminAuth.ts';
import {
  getGitHubStatus,
  pushWorkspaceToGitHub,
} from './server/githubSync.ts';

const TIKTOK_AUTHORIZE_URL = 'https://www.tiktok.com/v2/auth/authorize/';
const TIKTOK_TOKEN_URL = 'https://open.tiktokapis.com/v2/oauth/token/';
const TIKTOK_USER_INFO_URL =
  'https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name,username,bio_description,profile_deep_link,is_verified,follower_count,following_count,likes_count,video_count';
const TIKTOK_SCOPES = 'user.info.basic,user.info.profile,user.info.stats';

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

app.get(['/terms', '/terms/'], (req, res) => {
  res.type('html').send(renderTermsOfServiceHtml(getRequestBaseUrl(req)));
});

app.get(['/privacy', '/privacy/'], (req, res) => {
  res.type('html').send(renderPrivacyPolicyHtml(getRequestBaseUrl(req)));
});

app.get(
  [
    /.*\/tiktok([A-Za-z0-9_-]{3,64})\.txt$/,
    '/.well-known/tiktok-developers-site-verification.txt',
  ],
  (_req, res) => {
    const verificationToken = process.env['TIKTOK_SITE_VERIFICATION']?.trim();
    if (!verificationToken) {
      res
        .status(404)
        .type('text/plain; charset=utf-8')
        .send('TIKTOK_SITE_VERIFICATION is not set in Settings > Secrets.');
      return;
    }
    res.type('text/plain; charset=utf-8').send(verificationToken);
  }
);

app.get('/api/auth/config', (req, res) => {
  const clientKey = process.env['TIKTOK_CLIENT_KEY'];
  const clientSecret = process.env['TIKTOK_CLIENT_SECRET'];
  const siteVerification = process.env['TIKTOK_SITE_VERIFICATION']?.trim();
  const appUrl = getRequestBaseUrl(req);
  res.json({
    configured: Boolean(clientKey && clientSecret),
    siteVerificationConfigured: Boolean(siteVerification),
    websiteUrl: appUrl,
    termsUrl: `${appUrl}/terms`,
    privacyUrl: `${appUrl}/privacy`,
    redirectUri: getRedirectUri('/auth/callback', req),
    isPrivateDevHost: new URL(appUrl).hostname.startsWith('ais-dev-'),
  });
});

app.get('/api/auth/url', (req, res) => {
  const clientKey = process.env['TIKTOK_CLIENT_KEY'];
  if (!clientKey) {
    res.status(500).json({
      error: 'لم يتم إعداد TIKTOK_CLIENT_KEY بعد في Settings > Secrets.',
    });
    return;
  }

  const redirectUri = getRedirectUri('/auth/callback', req);
  const { state, nonce } = createOAuthState(redirectUri, 'popup');
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_key: clientKey,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: TIKTOK_SCOPES,
    state,
  });
  res.json({ url: `${TIKTOK_AUTHORIZE_URL}?${params.toString()}` });
});

app.get('/api/auth/login', (req, res) => {
  const clientKey = process.env['TIKTOK_CLIENT_KEY'];
  if (!clientKey) {
    res.redirect(
      `/?tiktok_auth=error&auth_msg=${encodeURIComponent('لم يتم إعداد TIKTOK_CLIENT_KEY بعد في Settings > Secrets.')}`
    );
    return;
  }

  const redirectUri = getRedirectUri('/auth/callback', req);
  const { state, nonce } = createOAuthState(redirectUri, 'redirect');
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_key: clientKey,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: TIKTOK_SCOPES,
    state,
  });
  res.redirect(`${TIKTOK_AUTHORIZE_URL}?${params.toString()}`);
});

function sendCallbackResult(
  res: express.Response,
  mode: 'popup' | 'redirect',
  success: boolean,
  errorMessage?: string
) {
  if (mode === 'redirect') {
    if (success) {
      res.redirect('/?tiktok_auth=success');
    } else {
      res.redirect(
        `/?tiktok_auth=error&auth_msg=${encodeURIComponent(errorMessage || 'تعذر ربط حساب تيك توك')}`
      );
    }
    return;
  }

  res
    .status(success ? 200 : 400)
    .type('html')
    .send(renderOAuthCallbackHtml(success, errorMessage));
}

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const errorDesc =
    typeof req.query['error_description'] === 'string'
      ? req.query['error_description']
      : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;
  const detectedMode = peekOAuthStateMode(state);

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code) {
    sendCallbackResult(
      res,
      detectedMode,
      false,
      errorDesc || error || 'لم يرسل تيك توك رمز التفويض'
    );
    return;
  }

  if (!stateNonce) {
    sendCallbackResult(
      res,
      detectedMode,
      false,
      'حجب المتصفح ملف تعريف التحقق داخل الإطار؛ افتح التطبيق من الرابط العام أو في متصفح مستقل.'
    );
    return;
  }

  const stateEntry = consumeOAuthState(state, stateNonce);
  if (!stateEntry) {
    sendCallbackResult(
      res,
      detectedMode,
      false,
      'انتهت صلاحية جلسة التفويض (Invalid OAuth state)؛ أعد المحاولة.'
    );
    return;
  }

  try {
    const tokenResp = await fetch(TIKTOK_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_key: process.env['TIKTOK_CLIENT_KEY'] || '',
        client_secret: process.env['TIKTOK_CLIENT_SECRET'] || '',
        code,
        grant_type: 'authorization_code',
        redirect_uri: stateEntry.redirectUri,
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      open_id?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(sessionId, tokenData.access_token, tokenData.open_id);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    sendCallbackResult(res, stateEntry.mode, true);
  } catch (err) {
    console.error('TikTok OAuth callback error:', err);
    const detail = err instanceof Error ? err.message : '';
    sendCallbackResult(
      res,
      stateEntry.mode,
      false,
      detail
        ? `تعذر إتمام الربط مع تيك توك: ${detail}`
        : 'تعذر إتمام تبادل رمز الوصول مع خوادم تيك توك'
    );
  }
});

app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSessionToken(sid);
  res.json({ connected: Boolean(session) });
});

app.get('/api/tiktok/profile', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSessionToken(sid);
  if (!session) {
    res.status(401).json({ connected: false, error: 'غير متصل بحساب تيك توك' });
    return;
  }

  try {
    const apiResp = await fetch(TIKTOK_USER_INFO_URL, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        Accept: 'application/json',
      },
    });
    const payload = (await apiResp.json()) as {
      data?: { user?: Record<string, unknown> };
      error?: { code?: string; message?: string };
    };

    if (!apiResp.ok || !payload.data?.user) {
      res.status(400).json({
        connected: true,
        error: payload.error?.message || 'تعذر جلب بيانات الملف الشخصي من TikTok API',
      });
      return;
    }

    res.json({ connected: true, user: payload.data.user });
  } catch (err) {
    console.error('TikTok user info error:', err);
    res.status(500).json({
      connected: true,
      error: 'حدث خطأ أثناء الاتصال بخوادم TikTok API',
    });
  }
});

app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionToken(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

app.get('/api/admin/status', (req, res) => {
  res.json({
    setupRequired: isAdminSetupRequired(),
    unlocked: verifyAdminBearerToken(req.headers.authorization),
  });
});

app.post('/api/admin/claim', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  if (!isAdminSetupRequired()) {
    res.status(409).json({ error: 'تم إعداد رمز المسؤول مسبقاً.' });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  if (passcode.trim().length < 4) {
    res.status(400).json({ error: 'أدخل رمز مسؤول من 4 أحرف على الأقل.' });
    return;
  }
  const claimed = claimInitialAdminPasscode(passcode);
  if (!claimed) {
    res.status(409).json({ error: 'تعذر تعيين رمز المسؤول.' });
    return;
  }
  const token = createAdminSessionToken();
  res.json({ token });
});

app.post('/api/admin/login', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  if (!verifyAdminPasscode(passcode)) {
    res.status(401).json({ error: 'رمز المسؤول غير صحيح.' });
    return;
  }
  const token = createAdminSessionToken();
  res.json({ token });
});

app.get('/api/github/status', async (_req, res) => {
  try {
    const status = await getGitHubStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'تعذر قراءة حالة GitHub',
    });
  }
});

app.post('/api/github/push', requireAdminAuth, async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const commitMessage =
    typeof req.body?.commitMessage === 'string' ? req.body.commitMessage : undefined;
  try {
    const result = await pushWorkspaceToGitHub(commitMessage);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'تعذر دفع التغييرات إلى GitHub',
    });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  const httpServer = http.createServer(app);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`TikFlow server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
