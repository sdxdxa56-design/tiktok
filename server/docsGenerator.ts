import fs from 'node:fs';
import path from 'node:path';
import {
  renderPrivacyPolicyHtml,
  renderTermsOfServiceHtml,
} from './legalPages.ts';

const DOCS_DIR = path.resolve(process.cwd(), 'docs');
const PUBLIC_ICON = path.resolve(process.cwd(), 'public', 'tikflow-icon-1024.png');
const SAFE_VERIFICATION_FILENAME = /^tiktok[A-Za-z0-9_-]{3,64}\.txt$/;
const DEFAULT_PUBLIC_TIKTOK_VERIFICATION =
  'tiktok-developers-site-verification=XobOGRRy77soyTykLE1CqhFnCbrUcLsX';

export function resolveTikTokSiteVerification(): string {
  const envVal = process.env['TIKTOK_SITE_VERIFICATION']?.trim();
  const clientSecret = process.env['TIKTOK_CLIENT_SECRET']?.trim();
  if (
    envVal &&
    envVal !== clientSecret &&
    envVal.startsWith('tiktok-developers-site-verification=')
  ) {
    return envVal;
  }
  return DEFAULT_PUBLIC_TIKTOK_VERIFICATION;
}

function renderDocsHomeHtml(pagesBaseUrl: string, repoUrl: string): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>تيك فلو (TikFlow) — منصة إدارة حساب تيك توك</title>
    <meta name="description" content="تطبيق تيك فلو لإدارة حساب تيك توك، فرز من يتابعك ومن لا يتابعك، مؤقت المتابعة التلقائي، وحملات الرسائل الجماعية." />
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; line-height: 1.7; margin: 0; padding: 32px 16px; }
      main { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; }
      .header { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; border-bottom: 1px solid #f1f5f9; padding-bottom: 20px; }
      .icon { width: 64px; height: 64px; border-radius: 14px; border: 1px solid #e2e8f0; }
      h1 { font-size: 1.5rem; margin: 0; }
      .sub { color: #475569; font-size: 0.9rem; margin: 4px 0 0; }
      .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin: 24px 0; }
      .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; }
      .card h2 { font-size: 1rem; margin: 0 0 6px; }
      .card p { font-size: 0.875rem; color: #475569; margin: 0; }
      .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
      .btn { display: inline-block; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 0.875rem; }
      .primary { background: #fe2c55; color: #ffffff; }
      .secondary { background: #0f172a; color: #ffffff; }
      .outline { border: 1px solid #cbd5e1; color: #0f172a; background: #ffffff; }
      .en { direction: ltr; text-align: left; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px; margin-top: 24px; color: #334155; font-size: 0.9rem; }
      code { font-family: ui-monospace, SFMono-Regular, monospace; background: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-size: 0.8rem; }
    </style>
  </head>
  <body>
    <main>
      <div class="header">
        <img src="./tikflow-icon-1024.png" alt="TikFlow App Icon" class="icon" />
        <div>
          <h1>تيك فلو (TikFlow) — إدارة وتحليل حساب تيك توك</h1>
          <p class="sub">الموقع الرسمي والوثائق القانونية المعتمدة لبوابة TikTok Login Kit</p>
        </div>
      </div>

      <div class="grid">
        <div class="card">
          <h2>الربط الرسمي (Login Kit v2)</h2>
          <p>تسجيل دخول آمن عبر بوابة تيك توك الرسمية لعرض الإحصائيات والملف الشخصي دون طلب كلمة المرور.</p>
        </div>
        <div class="card">
          <h2>فرز المتابعين ومؤقت 3 أيام</h2>
          <p>كشف من لا يتابعونك، متابعة الحسابات الجديدة بمؤقت 3 أيام، والتنبيه بالإشارة الحمراء على المكررين.</p>
        </div>
        <div class="card">
          <h2>حملات الرسائل المنظمة</h2>
          <p>قوالب رسائل قابلة للتخصيص مع طابور إرسال متدرج يحترم إرشادات مجتمع تيك توك.</p>
        </div>
      </div>

      <div class="actions">
        <a href="https://tiktok-cczv.onrender.com" class="btn primary" target="_blank" rel="noopener noreferrer">فتح التطبيق المباشر (TikFlow Live)</a>
        <a href="./terms/" class="btn secondary">شروط الخدمة (Terms of Service)</a>
        <a href="./privacy/" class="btn outline">سياسة الخصوصية (Privacy Policy)</a>
        <a href="${repoUrl}" class="btn outline" target="_blank" rel="noopener noreferrer">مستودع GitHub</a>
      </div>

      <div class="en">
        <h2 style="margin-top:0;font-size:1rem;">TikFlow Official Website &amp; Legal Verification</h2>
        <p>TikFlow is a creator analytics and relationship management web application built for TikTok Login Kit (<code>user.info.basic</code>, <code>user.info.profile</code>, <code>user.info.stats</code>). Users authenticate via official TikTok OAuth 2.0 and analyze their follower exports locally.</p>
        <p>Official Live &amp; Legal URLs:</p>
        <ul>
          <li>Live Web App (Render): <code>https://tiktok-cczv.onrender.com</code></li>
          <li>OAuth Redirect URI: <code>https://tiktok-cczv.onrender.com/auth/callback</code></li>
          <li>Website (GitHub Pages): <code>${pagesBaseUrl}</code></li>
          <li>Terms of Service: <code>${pagesBaseUrl}/terms/</code></li>
          <li>Privacy Policy: <code>${pagesBaseUrl}/privacy/</code></li>
        </ul>
      </div>
    </main>
  </body>
</html>`;
}

export function syncGitHubPagesDocs(pagesBaseUrl: string, repoUrl: string): string[] {
  const cleanBase = pagesBaseUrl.replace(/\/+$/, '');
  const termsDir = path.join(DOCS_DIR, 'terms');
  const privacyDir = path.join(DOCS_DIR, 'privacy');
  const wellKnownDir = path.join(DOCS_DIR, '.well-known');

  fs.mkdirSync(DOCS_DIR, { recursive: true });
  fs.mkdirSync(termsDir, { recursive: true });
  fs.mkdirSync(privacyDir, { recursive: true });
  fs.mkdirSync(wellKnownDir, { recursive: true });

  const writtenFiles: string[] = [];

  const nojekyllPath = path.join(DOCS_DIR, '.nojekyll');
  fs.writeFileSync(nojekyllPath, '', 'utf8');
  writtenFiles.push('docs/.nojekyll');

  const homeHtml = renderDocsHomeHtml(cleanBase, repoUrl);
  fs.writeFileSync(path.join(DOCS_DIR, 'index.html'), homeHtml, 'utf8');
  writtenFiles.push('docs/index.html');

  const termsHtml = renderTermsOfServiceHtml(cleanBase)
    .replace(/href="\/"/g, 'href="../"')
    .replace(/href="\/privacy"/g, 'href="../privacy/"');
  fs.writeFileSync(path.join(termsDir, 'index.html'), termsHtml, 'utf8');
  fs.writeFileSync(
    path.join(DOCS_DIR, 'terms.html'),
    renderTermsOfServiceHtml(cleanBase)
      .replace(/href="\/"/g, 'href="./"')
      .replace(/href="\/privacy"/g, 'href="./privacy.html"'),
    'utf8'
  );
  writtenFiles.push('docs/terms/index.html', 'docs/terms.html');

  const privacyHtml = renderPrivacyPolicyHtml(cleanBase)
    .replace(/href="\/"/g, 'href="../"')
    .replace(/href="\/terms"/g, 'href="../terms/"');
  fs.writeFileSync(path.join(privacyDir, 'index.html'), privacyHtml, 'utf8');
  fs.writeFileSync(
    path.join(DOCS_DIR, 'privacy.html'),
    renderPrivacyPolicyHtml(cleanBase)
      .replace(/href="\/"/g, 'href="./"')
      .replace(/href="\/terms"/g, 'href="./terms.html"'),
    'utf8'
  );
  writtenFiles.push('docs/privacy/index.html', 'docs/privacy.html');

  if (fs.existsSync(PUBLIC_ICON)) {
    fs.copyFileSync(PUBLIC_ICON, path.join(DOCS_DIR, 'tikflow-icon-1024.png'));
    writtenFiles.push('docs/tikflow-icon-1024.png');
  }

  const verificationToken = resolveTikTokSiteVerification();
  const wellKnownVerifyFile = path.join(
    wellKnownDir,
    'tiktok-developers-site-verification.txt'
  );
  const rootVerifyFile = path.join(
    DOCS_DIR,
    'tiktok-developers-site-verification.txt'
  );

  fs.writeFileSync(wellKnownVerifyFile, verificationToken, 'utf8');
  fs.writeFileSync(rootVerifyFile, verificationToken, 'utf8');
  writtenFiles.push(
    'docs/.well-known/tiktok-developers-site-verification.txt',
    'docs/tiktok-developers-site-verification.txt'
  );

  const tokenSuffix = verificationToken
    .slice('tiktok-developers-site-verification='.length)
    .trim();
  if (/^[A-Za-z0-9_-]{3,64}$/.test(tokenSuffix)) {
    const namedFile = `tiktok${tokenSuffix}.txt`;
    fs.writeFileSync(path.join(DOCS_DIR, namedFile), verificationToken, 'utf8');
    fs.writeFileSync(path.join(termsDir, namedFile), verificationToken, 'utf8');
    fs.writeFileSync(path.join(privacyDir, namedFile), verificationToken, 'utf8');
    writtenFiles.push(
      `docs/${namedFile}`,
      `docs/terms/${namedFile}`,
      `docs/privacy/${namedFile}`
    );
  }

  const customFile = process.env['TIKTOK_VERIFICATION_FILENAME']?.trim();
  if (customFile && SAFE_VERIFICATION_FILENAME.test(customFile)) {
    fs.writeFileSync(path.join(DOCS_DIR, customFile), verificationToken, 'utf8');
    writtenFiles.push(`docs/${customFile}`);
  }

  return writtenFiles;
}
