import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  GitBranch,
  KeyRound,
  Lock,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';

interface GitHubStatusResponse {
  repoUrl: string;
  webRepoUrl: string;
  pagesUrl: string;
  termsUrl: string;
  privacyUrl: string;
  branch: string;
  tokenConfigured: boolean;
  gitInitialized: boolean;
  lastCommit: string | null;
}

interface AdminStatusResponse {
  setupRequired: boolean;
  unlocked: boolean;
}

interface GitHubDeployPanelProps {
  onPushSuccess?: (msg: string) => void;
}

export function GitHubDeployPanel({ onPushSuccess }: GitHubDeployPanelProps) {
  const [status, setStatus] = useState<GitHubStatusResponse | null>(null);
  const [setupRequired, setSetupRequired] = useState<boolean>(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [commitMessage, setCommitMessage] = useState(
    'تحديث تطبيق تيك فلو وصفحات GitHub Pages'
  );
  const [unlocking, setUnlocking] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const [ghRes, adminRes] = await Promise.all([
        fetch('/api/github/status', { credentials: 'include' }),
        fetch('/api/admin/status', {
          credentials: 'include',
          headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
        }),
      ]);
      if (ghRes.ok) {
        const ghData = (await ghRes.json()) as GitHubStatusResponse;
        setStatus(ghData);
      }
      if (adminRes.ok) {
        const adData = (await adminRes.json()) as AdminStatusResponse;
        setSetupRequired(adData.setupRequired);
        if (!adData.unlocked && adminToken) {
          setAdminToken(null);
        }
      }
    } catch {
      // Ignore transient load errors
    }
  }, [adminToken]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleAdminUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const clean = passcodeInput.trim();
    if (clean.length < 4) {
      setErrorMsg('أدخل رمزاً لا يقل عن 4 أحرف.');
      return;
    }

    setUnlocking(true);
    try {
      const endpoint = setupRequired ? '/api/admin/claim' : '/api/admin/login';
      const resp = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: clean }),
      });
      const data = (await resp.json()) as { token?: string; error?: string };
      if (!resp.ok || !data.token) {
        throw new Error(data.error || 'تعذر فتح قفل الدفع التلقائي');
      }
      setAdminToken(data.token);
      setSetupRequired(false);
      setPasscodeInput('');
      setSuccessMsg('تم فتح قفل المسؤول بنجاح. يمكنك الآن الدفع إلى GitHub بضغطة واحدة.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر التحقق من الرمز');
    } finally {
      setUnlocking(false);
    }
  };

  const handlePushToGitHub = async () => {
    if (!adminToken) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setPushing(true);

    try {
      const resp = await fetch('/api/github/push', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ commitMessage }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        commitHash?: string;
        committedChanges?: boolean;
        docsSynced?: number;
        error?: string;
      };
      if (!resp.ok || !data.ok) {
        if (resp.status === 401) setAdminToken(null);
        throw new Error(data.error || 'فشل الدفع إلى GitHub');
      }

      const msg = data.committedChanges
        ? `تم حفظ ودفع التغييرات إلى GitHub بنجاح (${data.commitHash}) وتحديث ${data.docsSynced ?? 0} ملف في docs/.`
        : `المستودع محدّث بالفعل على GitHub (${data.commitHash}).`;
      setSuccessMsg(msg);
      onPushSuccess?.(msg);
      await loadStatus();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطأ أثناء الرفع إلى GitHub');
    } finally {
      setPushing(false);
    }
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setCopiedKey(null);
    }
  };

  const pagesUrls = status
    ? [
        { key: 'gh-web', label: 'رابط الموقع الرسمي (GitHub Pages)', value: `${status.pagesUrl}/` },
        { key: 'gh-terms', label: 'رابط شروط الخدمة (GitHub Pages)', value: status.termsUrl },
        { key: 'gh-privacy', label: 'رابط سياسة الخصوصية (GitHub Pages)', value: status.privacyUrl },
      ]
    : [];

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-[#0F172A]" />
            <h2 className="text-base font-display font-bold text-slate-900">
              النشر والمزامنة التلقائية مع GitHub Pages
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            يدفع هذا الزر كامل المشروع ومجلد <code className="font-mono text-slate-900">docs/</code> (الصفحة الرسمية، الشروط، الخصوصية، وملف التحقق) إلى مستودعك بضغطة واحدة دون أي روابط <code className="font-mono">403</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {status?.webRepoUrl && (
            <>
              <a
                href={`https://render.com/deploy?repo=${encodeURIComponent(status.webRepoUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-lg bg-[#FE2C55] text-white hover:bg-[#E11D48] inline-flex items-center gap-1.5"
              >
                <span>تشغيل مجاني مستقل (Render)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={status.webRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <span>فتح المستودع</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </>
          )}

          {adminToken && (
            <button
              type="button"
              onClick={handlePushToGitHub}
              disabled={pushing}
              className="min-h-[44px] px-5 py-2.5 text-xs font-bold rounded-lg bg-[#0F172A] text-white hover:bg-slate-800 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
            >
              <UploadCloud className={`w-4 h-4 ${pushing ? 'animate-pulse' : ''}`} />
              <span>
                {pushing ? 'جاري الدفع إلى GitHub...' : 'دفع التغييرات إلى GitHub بضغطة واحدة'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Repo + Token Status Strip */}
      {status && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div>
            <span className="text-slate-500 block">المستودع المستهدف</span>
            <span className="font-mono font-semibold text-slate-900 break-all" dir="ltr">
              {status.webRepoUrl} ({status.branch})
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">مفتاح الرفع (GITHUB_TOKEN)</span>
            <span
              className={`font-semibold ${
                status.tokenConfigured ? 'text-[#16A34A]' : 'text-amber-700'
              }`}
            >
              {status.tokenConfigured
                ? 'محفوظ في Settings > Secrets'
                : 'يرجى إضافة GITHUB_TOKEN في Settings > Secrets'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">آخر نسخة مرفوعة</span>
            <span className="font-mono text-slate-800">
              {status.lastCommit || 'جاهز لأول رفع'}
            </span>
          </div>
        </div>
      )}

      {/* Admin Unlock OR Push Commit Message Controls */}
      {!adminToken ? (
        <form
          onSubmit={handleAdminUnlock}
          className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="flex items-center gap-2 text-xs text-slate-700 flex-1">
            {setupRequired ? (
              <KeyRound className="w-4 h-4 text-[#FE2C55] shrink-0" />
            ) : (
              <Lock className="w-4 h-4 text-slate-700 shrink-0" />
            )}
            <span>
              {setupRequired
                ? 'أول تشغيل: أنشئ رمز حماية خاص بك (4 أحرف فأكثر) لحماية زر الدفع إلى GitHub عند نشر التطبيق:'
                : 'أدخل رمز المسؤول لفتح زر الدفع التلقائي إلى GitHub في هذه الجلسة:'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder={setupRequired ? 'رمز حماية جديد...' : 'رمز المسؤول...'}
              className="w-44 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-500"
            />
            <button
              type="submit"
              disabled={unlocking}
              className="min-h-[36px] px-4 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {unlocking ? 'جاري التحقق...' : setupRequired ? 'حفظ وفتح القفل' : 'فتح القفل'}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <label className="text-xs font-semibold text-slate-700 shrink-0" htmlFor="gh-commit-msg">
            رسالة التحديث (اختياري):
          </label>
          <input
            id="gh-commit-msg"
            type="text"
            value={commitMessage}
            onChange={(e) => setCommitMessage(e.target.value)}
            maxLength={120}
            className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-400"
          />
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تحديث الحالة</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div role="status" className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
          {successMsg}
        </div>
      )}

      {/* Copyable GitHub Pages URLs for TikTok Developer Portal */}
      {pagesUrls.length > 0 && (
        <div className="pt-4 border-t border-slate-200 space-y-2.5 text-xs">
          <p className="font-bold text-slate-900">
            روابط GitHub Pages الجاهزة لبوابة مطوري تيك توك (بدون خطأ 403):
          </p>
          <p className="text-slate-600">
            من إعدادات مستودع GitHub: <span className="font-semibold">Settings &gt; Pages &gt; Branch: main &gt; Folder: /docs</span> ثم انسخ هذه الروابط:
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {pagesUrls.map((item) => (
              <div key={item.key} className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-700 block">
                  {item.label}
                </span>
                <div className="flex items-center gap-1.5">
                  <code
                    dir="ltr"
                    className="flex-1 px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-800 truncate text-left"
                  >
                    {item.value}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.key, item.value)}
                    className="px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedKey === item.key ? (
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
