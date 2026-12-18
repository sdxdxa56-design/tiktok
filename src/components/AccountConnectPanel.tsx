import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flag,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { isTrustedOAuthOrigin } from '../lib/oauthOrigin';
import { GitHubDeployPanel } from './GitHubDeployPanel';
import {
  DataSourceMode,
  FollowRecord,
  TikTokUserProfile,
  WorkspaceTab,
} from '../types/tiktok';

interface AuthDiagMeta {
  clientSecretConfigured: boolean;
  clientKeyStatus:
    | 'missing'
    | 'numeric_app_id'
    | 'matches_secret'
    | 'invalid_prefix'
    | 'sandbox'
    | 'production';
  clientKeyPrefix: string | null;
  clientKeyIssue: string | null;
}

interface AccountConnectPanelProps {
  connected: boolean;
  oauthConfigured: boolean;
  authDiag: AuthDiagMeta;
  siteVerificationConfigured: boolean;
  isPrivateDevHost: boolean;
  initialAuthError: string | null;
  profile: TikTokUserProfile | null;
  profileError: string | null;
  loadingProfile: boolean;
  records: FollowRecord[];
  expiredTimerCount: number;
  historyCount: number;
  queueCount: number;
  dataSource: DataSourceMode;
  lastImportedFileName: string | null;
  onAuthSuccess: () => void;
  onRefreshProfile: () => void;
  onLogout: () => void;
  onOpenImportModal: () => void;
  onLoadSampleData: () => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

export function AccountConnectPanel({
  connected,
  oauthConfigured,
  authDiag,
  siteVerificationConfigured,
  isPrivateDevHost,
  initialAuthError,
  profile,
  profileError,
  loadingProfile,
  records,
  expiredTimerCount,
  historyCount,
  queueCount,
  dataSource,
  lastImportedFileName,
  onAuthSuccess,
  onRefreshProfile,
  onLogout,
  onOpenImportModal,
  onLoadSampleData,
  onNavigateTab,
}: AccountConnectPanelProps) {
  const [connecting, setConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(initialAuthError);
  const [cookieBlockedHint, setCookieBlockedHint] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const connectingRef = useRef(false);

  useEffect(() => {
    if (initialAuthError) setAuthError(initialAuthError);
  }, [initialAuthError]);

  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;
  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const verifyServerSession = useCallback(
    async (showBlockedWarningIfMissing: boolean) => {
      try {
        const statusRes = await fetch('/api/auth/status', {
          credentials: 'include',
        });
        if (!statusRes.ok) return false;
        const statusJson = (await statusRes.json()) as { connected: boolean };
        if (statusJson.connected) {
          stopPolling();
          popupRef.current = null;
          connectingRef.current = false;
          setConnecting(false);
          setAuthError(null);
          setCookieBlockedHint(false);
          onAuthSuccess();
          return true;
        }
        if (showBlockedWarningIfMissing) {
          setCookieBlockedHint(true);
          setAuthError(
            'أكملت الموافقة في تيك توك لكن المتصفح حظر حفظ جلسة الدخول داخل نافذة المعاينة. افتح التطبيق في نافذة متصفح مستقلة لإتمام الدخول بنجاح.'
          );
        }
      } catch {
        // Ignore transient network check error
      }
      return false;
    },
    [onAuthSuccess, stopPolling]
  );

  useEffect(() => {
    const handleAuthMessage = (data: { type?: string; error?: string } | null) => {
      if (!data || typeof data !== 'object') return;
      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        connectingRef.current = false;
        setConnecting(false);
        void verifyServerSession(true);
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        connectingRef.current = false;
        setConnecting(false);
        setAuthError(data.error || 'تعذر ربط حساب تيك توك');
      }
    };

    const handleWindowMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      handleAuthMessage(event.data);
    };

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('tikflow_oauth');
        channel.onmessage = (event) => {
          handleAuthMessage(event.data);
        };
      }
    } catch {
      channel = null;
    }

    const handleReturnFocus = () => {
      if (!connectingRef.current) return;
      void verifyServerSession(false);
    };

    window.addEventListener('message', handleWindowMessage);
    window.addEventListener('focus', handleReturnFocus);
    document.addEventListener('visibilitychange', handleReturnFocus);
    return () => {
      window.removeEventListener('message', handleWindowMessage);
      window.removeEventListener('focus', handleReturnFocus);
      document.removeEventListener('visibilitychange', handleReturnFocus);
      channel?.close();
      stopPolling();
    };
  }, [stopPolling, verifyServerSession]);

  const handleConnectTikTok = async () => {
    setAuthError(null);
    setCookieBlockedHint(false);

    // Outside iframe (e.g. standalone published tab on mobile Chrome), use direct first-party navigation
    // so mobile browsers never block popup windows or third-party OAuth cookies.
    if (!isInIframe) {
      setConnecting(true);
      window.location.assign('/api/auth/login');
      return;
    }

    setConnecting(true);
    connectingRef.current = true;
    try {
      const resp = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'تعذر إنشاء رابط تفويض تيك توك');
      }

      const popup = window.open(data.url, 'tiktok_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setConnecting(false);
        connectingRef.current = false;
        setAuthError('يرجى السماح بالنوافذ المنبثقة (Popups) أو فتح الرابط المنشور العام لإتمام تسجيل الدخول عبر تيك توك.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        connectingRef.current = false;
        setConnecting(false);
        await verifyServerSession(false);
      }, 600);
    } catch (err) {
      setConnecting(false);
      connectingRef.current = false;
      setAuthError(err instanceof Error ? err.message : 'خطأ أثناء بدء الربط');
    }
  };

  const portalUrls = [
    { key: 'render-callback', label: 'رابط العودة المعتمد على Render (Redirect URI)', value: 'https://tiktok-cczv.onrender.com/auth/callback' },
    { key: 'web', label: 'عنوان URL للويب/سطح المكتب (الحالي)', value: originUrl || '/' },
    { key: 'terms', label: 'رابط شروط الخدمة', value: `${originUrl}/terms` },
    { key: 'privacy', label: 'رابط سياسة الخصوصية', value: `${originUrl}/privacy` },
    { key: 'callback', label: 'رابط العودة للنطاق الحالي (Redirect URI)', value: `${originUrl}/auth/callback` },
  ];

  const handleCopyField = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const youFollowCount = records.filter((r) => r.youFollow).length;
  const followersCount = records.filter((r) => r.followsYou).length;
  const mutualCount = records.filter((r) => r.youFollow && r.followsYou).length;
  const nonFollowersCount = records.filter((r) => r.youFollow && !r.followsYou).length;

  return (
    <div className="space-y-6">
      {/* Main Account Connection & Status Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h1 className="text-2xl font-display font-bold text-slate-900 text-balance">
              لوحة تيك فلو لإدارة حساب تيك توك
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              سجّل دخولك عبر بوابة <span className="font-semibold text-slate-800">TikTok Login Kit</span> الرسمية، وتابع القوائم بأسلوب تيك توك مع مؤقت الـ 3 أيام التلقائي، واكشف المكررين بالإشارة الحمراء، ونظّم حملات الرسائل الجماعية.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {connected ? (
              <>
                <button
                  type="button"
                  onClick={onRefreshProfile}
                  disabled={loadingProfile}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingProfile ? 'animate-spin' : ''}`} />
                  <span>تحديث الحساب</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg border border-red-200 text-red-700 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>فصل الحساب</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleConnectTikTok}
                  disabled={connecting}
                  className="min-h-[44px] px-5 py-2.5 text-xs font-bold rounded-lg bg-[#FE2C55] text-white hover:bg-[#E11D48] disabled:opacity-60 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>
                    {connecting ? 'جاري إتمام الدخول من تيك توك...' : 'تسجيل الدخول بحساب تيك توك'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void verifyServerSession(true)}
                  className="min-h-[44px] px-3.5 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>تحقق من الدخول</span>
                </button>
              </>
            )}
          </div>
        </div>

        {!connected && isPrivateDevHost && (
          <div className="p-4 rounded-lg bg-red-50 border border-red-200 space-y-2 text-xs text-red-900 leading-relaxed">
            <div className="flex items-start gap-2 font-bold text-red-800">
              <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              <span>
                سبب ظهور خطأ 403 ورسالة تيك توك «هذا الرابط غير متحقق منه»:
              </span>
            </div>
            <p>
              الرابط الحالي (<code dir="ltr" className="font-mono bg-white px-1 rounded">ais-dev-...</code>) هو رابط معاينة خاص محمي بحسابك في AI Studio، ولذلك تمنع جوجل خوادم تيك توك (أو أي متصفح آخر) من الوصول إلى <code dir="ltr" className="font-mono">/terms</code> و <code dir="ltr" className="font-mono">/privacy</code> وتعطي خطأ <strong>403</strong>.
            </p>
            <p className="font-semibold">
              الحل النهائي: اضغط زر <strong>Publish (نشر)</strong> في أعلى AI Studio للحصول على رابط عام مفتوح للجميع، ثم افتح ذلك الرابط المنشور وانسخ روابطه إلى TikTok Developer Portal وأضفه في «خصائص عنوان URL».
            </p>
          </div>
        )}

        {!connected && !isPrivateDevHost && (isInIframe || cookieBlockedHint) && (
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-start gap-2 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                افتح التطبيق في نافذة متصفح مستقلة لإتمام تسجيل الدخول عبر تيك توك مباشرة دون قيود الإطار:
              </span>
            </div>
            <a
              href={originUrl || '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-lg bg-[#0F172A] text-white font-semibold inline-flex items-center gap-1.5 shrink-0 hover:bg-slate-800"
            >
              <span>فتح في نافذة مستقلة</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {(authError || profileError) && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
          >
            {authError || profileError}
          </div>
        )}

        {/* Connected TikTok Profile Card OR OAuth Developer Setup Guide */}
        {connected && profile ? (
          <div className="pt-4 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name || 'صورة حساب تيك توك'}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                  <Users className="w-6 h-6 text-slate-500" />
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    {profile.display_name || 'مستخدم تيك توك'}
                  </h2>
                  {profile.is_verified && (
                    <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                  )}
                </div>
                <p className="text-xs font-mono text-slate-600" dir="ltr">
                  @{profile.username || profile.open_id?.slice(0, 12) || 'tiktok_user'}
                </p>
                {profile.bio_description && (
                  <p className="text-xs text-slate-500 max-w-xl">
                    {profile.bio_description}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-right">
              <div>
                <p className="text-[11px] text-slate-500">المتابعون (API)</p>
                <p className="text-base font-mono font-bold text-slate-900 tabular-nums">
                  {(profile.follower_count ?? 0).toLocaleString('en-US')}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">تتابعهم (API)</p>
                <p className="text-base font-mono font-bold text-slate-900 tabular-nums">
                  {(profile.following_count ?? 0).toLocaleString('en-US')}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">الإعجابات</p>
                <p className="text-base font-mono font-bold text-slate-900 tabular-nums">
                  {(profile.likes_count ?? 0).toLocaleString('en-US')}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">الفيديوهات</p>
                <p className="text-base font-mono font-bold text-slate-900 tabular-nums">
                  {(profile.video_count ?? 0).toLocaleString('en-US')}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">
                  حالة الربط الرسمي (TikTok Login Kit v2)
                </span>
                <span
                  className={`font-semibold ${
                    oauthConfigured ? 'text-[#16A34A]' : 'text-amber-700'
                  }`}
                >
                  {oauthConfigured ? 'مفاتيح الربط محفوظة' : 'يتطلب مفاتيح التطبيق'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">مفتاح العميل (TIKTOK_CLIENT_KEY)</span>
                <span
                  dir="ltr"
                  className={`font-mono font-semibold ${
                    authDiag.clientKeyIssue ? 'text-[#DC2626]' : 'text-slate-900'
                  }`}
                >
                  {authDiag.clientKeyIssue
                    ? authDiag.clientKeyStatus === 'matches_secret'
                      ? 'خطأ: يطابق السر'
                      : authDiag.clientKeyStatus === 'numeric_app_id'
                        ? 'خطأ: App ID رقمي'
                        : authDiag.clientKeyStatus === 'invalid_prefix'
                          ? 'خطأ: لا يبدأ بـ aw أو sb'
                          : 'غير مضبوط'
                    : `${authDiag.clientKeyPrefix || 'OK'} (${authDiag.clientKeyStatus === 'sandbox' ? 'Sandbox' : 'Production'})`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">المفتاح السري (TIKTOK_CLIENT_SECRET)</span>
                <span
                  className={`font-semibold ${
                    authDiag.clientSecretConfigured ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  {authDiag.clientSecretConfigured ? 'محفوظ' : 'غير مضاف'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">التحقق من النطاق (TIKTOK_SITE_VERIFICATION)</span>
                <span
                  className={`font-semibold ${
                    siteVerificationConfigured ? 'text-[#16A34A]' : 'text-amber-700'
                  }`}
                >
                  {siteVerificationConfigured ? 'مُفعّل' : 'أضف كود التحقق عند تفعيل URL Properties'}
                </span>
              </div>
              {authDiag.clientKeyIssue && (
                <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-800 leading-relaxed">
                  {authDiag.clientKeyIssue}
                </div>
              )}
              <div className="p-2.5 rounded bg-white border border-slate-200 space-y-1.5 text-[11px] text-slate-700 leading-relaxed">
                <p className="font-bold text-slate-900">
                  حل خطأ <code className="font-mono">client_key</code> أو <code className="font-mono">unauthorized_client</code> على Render:
                </p>
                <p>
                  1. في Render ← <strong>Environment</strong> تأكد أن <code dir="ltr" className="font-mono bg-slate-100 px-1 rounded">TIKTOK_CLIENT_KEY</code> و{' '}
                  <code dir="ltr" className="font-mono bg-slate-100 px-1 rounded">TIKTOK_CLIENT_SECRET</code> مأخوذان معاً من نفس التبويب (كلاهما من <strong>Sandbox</strong> أو كلاهما من <strong>إنتاج</strong>، بدون خلط أو مسافات).
                </p>
                <p>
                  2. في بوابة مطوري تيك توك (داخل <strong>Sandbox</strong>): فعّل منتج <strong>Login Kit</strong>، أضف حسابك في <strong>Target Users</strong>، وضع رابط العودة أدناه في <strong>Web Redirect URI</strong>. وإذا ظلت مشكلة الصلاحيات قائمة اجعل <code dir="ltr" className="font-mono bg-slate-100 px-1 rounded">TIKTOK_SCOPES=user.info.basic</code>.
                </p>
              </div>
              <p className="text-slate-600 leading-relaxed">
                انسخ الروابط التالية إلى بوابة مطوري تيك توك:
              </p>
              <div className="space-y-2 pt-1">
                {portalUrls.map((item) => (
                  <div key={item.key} className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700 block">
                      {item.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <code
                        dir="ltr"
                        className="flex-1 px-2.5 py-1.5 rounded bg-white border border-slate-200 font-mono text-[11px] text-slate-800 truncate text-left"
                      >
                        {item.value}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyField(item.key, item.value)}
                        className="px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedKey === item.key ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                            <span>نُسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>نسخ</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    الوصف المختصر الجاهز (أقل من 120 حرف)
                  </span>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 px-2.5 py-1.5 rounded bg-white border border-slate-200 text-[11px] text-slate-800 truncate">
                      منصة لإدارة حساب تيك توك وتحليل قوائم المتابعين ومن لا يتابعونك وتنظيم حملات التواصل.
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyField(
                          'desc',
                          'منصة لإدارة حساب تيك توك وتحليل قوائم المتابعين ومن لا يتابعونك وتنظيم حملات التواصل.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedKey === 'desc' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                          <span>نُسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href="/tikflow-icon-1024.png"
                      download="tikflow-icon-1024.png"
                      className="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#FE2C55]" />
                      <span>تنزيل أيقونة التطبيق (1024×1024 PNG)</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <p className="font-bold text-slate-900">
                استخراج القوائم الفعلية (من تتابع ومن لا يتابعك)
              </p>
              <p className="text-slate-600 leading-relaxed">
                لا تسمح واجهة TikTok القياسية بتنزيل أسماء جميع المتابعين تلقائياً لحماية الخصوصية. للحصول على قائمتك الحقيقية بالكامل دون حظر، اطلب ملف بياناتك من داخل تطبيق تيك توك ثم ارفعه هنا بالمحلل المدمج:
              </p>
              <p className="text-slate-700 font-medium">
                تطبيق تيك توك · الإعدادات والخصوصية · الحساب · تنزيل بياناتك (JSON أو ZIP)
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenImportModal}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F172A] text-white hover:bg-slate-800 font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع ملف تيك توك أو لصق الأسماء</span>
                </button>
                <a
                  href="https://developers.tiktok.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1"
                >
                  <span>بوابة مطوري تيك توك</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('tiktoklist')}
          className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 text-right transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 flex items-center justify-between">
            <span>قائمة المتابعة (تيك توك)</span>
            <Clock className="w-3.5 h-3.5 text-amber-600" />
          </p>
          <p className="text-2xl font-mono font-bold text-slate-900 tabular-nums mt-1.5">
            {youFollowCount.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            متبادل: {mutualCount.toLocaleString('en-US')} · يتابعونك: {followersCount.toLocaleString('en-US')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('tiktoklist')}
          className={`bg-white border rounded-xl p-5 text-right transition-colors cursor-pointer ${
            expiredTimerCount > 0
              ? 'border-[#FE2C55]/60 bg-red-50/30 hover:border-[#FE2C55]'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-xs text-slate-500 flex items-center justify-between">
            <span>انتهت مهلة الـ 3 أيام</span>
            <Clock className="w-3.5 h-3.5 text-[#FE2C55]" />
          </p>
          <p className="text-2xl font-mono font-bold text-[#FE2C55] tabular-nums mt-1.5">
            {expiredTimerCount.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            حسابات جاهزة لإلغاء المتابعة
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('nonfollowers')}
          className="bg-white border border-slate-200 hover:border-red-300 rounded-xl p-5 text-right transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 flex items-center justify-between">
            <span>لا يتابعونك / السجل الأحمر</span>
            <Flag className="w-3.5 h-3.5 text-[#DC2626]" />
          </p>
          <p className="text-2xl font-mono font-bold text-[#DC2626] tabular-nums mt-1.5">
            {nonFollowersCount.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            مراقبون بالإشارة الحمراء: {historyCount.toLocaleString('en-US')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('campaigns')}
          className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 text-right transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500">قائمة الرسائل الجماعية</p>
          <p className="text-2xl font-mono font-bold text-slate-900 tabular-nums mt-1.5">
            {queueCount.toLocaleString('en-US')}
          </p>
          <p className="text-xs text-slate-600 mt-1">مستلم جاهز في طابور الإرسال</p>
        </button>
      </section>

      <GitHubDeployPanel />

      {/* Active Dataset Summary Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <UserCheck className="w-4 h-4 text-[#0F766E]" />
            <span>
              مصدر القوائم الحالي:{' '}
              {dataSource === 'export'
                ? `ملف تيك توك رسمي (${lastImportedFileName || 'بيانات مستوردة'})`
                : dataSource === 'manual'
                  ? 'إدخال يدوي مخصص'
                  : dataSource === 'sample'
                    ? 'بيانات تجريبية للمعاينة'
                    : 'لا توجد قوائم محملة'}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            تُحفظ جميع عمليات الفرز والاستثناءات محلياً في متصفحك فقط ولا يتم رفع قوائم حساباتك إلى أي طرف ثالث.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {dataSource !== 'sample' && (
            <button
              type="button"
              onClick={onLoadSampleData}
              className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              تحميل مثال تجريبي
            </button>
          )}
          <button
            type="button"
            onClick={onOpenImportModal}
            className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0F172A] text-white hover:bg-slate-800 cursor-pointer"
          >
            تحديث القوائم من ملف
          </button>
        </div>
      </section>
    </div>
  );
}
