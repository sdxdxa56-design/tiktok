import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccountConnectPanel } from './components/AccountConnectPanel';
import { BulkCampaignsPanel } from './components/BulkCampaignsPanel';
import { BusinessApiPanel } from './components/BusinessApiPanel';
import { ImportTikTokModal } from './components/ImportTikTokModal';
import { LegalFooterModal } from './components/LegalFooterModal';
import { RelationshipListsPanel } from './components/RelationshipListsPanel';
import { TikTokFollowFeedPanel } from './components/TikTokFollowFeedPanel';
import { TopBar } from './components/TopBar';
import {
  DEFAULT_MESSAGE_TEMPLATES,
  SAMPLE_FOLLOW_RECORDS,
  SAMPLE_UNFOLLOWED_HISTORY,
} from './data/tiktokDefaults';
import {
  DispatchRecipient,
  FollowRecord,
  TikFlowPersistedState,
  TikTokUserProfile,
  UnfollowedHistoryEntry,
  WorkspaceTab,
} from './types/tiktok';

const STORAGE_KEY = 'tikflow_workspace_state_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

function buildInitialState(): TikFlowPersistedState {
  const defaultTemplate = DEFAULT_MESSAGE_TEMPLATES[0];
  return {
    records: SAMPLE_FOLLOW_RECORDS,
    unfollowedHistory: SAMPLE_UNFOLLOWED_HISTORY,
    defaultGraceDays: 3,
    dataSource: 'sample',
    lastImportedFileName: null,
    lastImportedAt: null,
    templates: DEFAULT_MESSAGE_TEMPLATES,
    activeTemplateId: defaultTemplate.id,
    customMessageBody: defaultTemplate.body,
    dispatchQueue: [],
    cooldownSeconds: 60,
  };
}

function loadSavedState(): TikFlowPersistedState {
  if (typeof window === 'undefined') return buildInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<TikFlowPersistedState>;
    const defaults = buildInitialState();
    const isSample = (parsed.dataSource ?? 'sample') === 'sample';
    return {
      ...defaults,
      ...parsed,
      records: Array.isArray(parsed.records) ? parsed.records : defaults.records,
      unfollowedHistory: Array.isArray(parsed.unfollowedHistory)
        ? parsed.unfollowedHistory
        : isSample
          ? defaults.unfollowedHistory
          : [],
      defaultGraceDays:
        typeof parsed.defaultGraceDays === 'number' && parsed.defaultGraceDays > 0
          ? parsed.defaultGraceDays
          : 3,
      templates:
        Array.isArray(parsed.templates) && parsed.templates.length > 0
          ? parsed.templates
          : defaults.templates,
      dispatchQueue: Array.isArray(parsed.dispatchQueue)
        ? parsed.dispatchQueue
        : [],
    };
  } catch {
    return buildInitialState();
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [state, setState] = useState<TikFlowPersistedState>(loadSavedState);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<'terms' | 'privacy' | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [authDiag, setAuthDiag] = useState<{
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
  }>({
    clientSecretConfigured: false,
    clientKeyStatus: 'missing',
    clientKeyPrefix: null,
    clientKeyIssue: null,
  });
  const [siteVerificationConfigured, setSiteVerificationConfigured] = useState(false);
  const [isPrivateDevHost, setIsPrivateDevHost] = useState(false);
  const [initialAuthError, setInitialAuthError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [profile, setProfile] = useState<TikTokUserProfile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  useEffect(() => {
    const tick = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const fetchProfile = useCallback(async () => {
    setLoadingProfile(true);
    setProfileError(null);
    try {
      const resp = await fetch('/api/tiktok/profile', { credentials: 'include' });
      const data = (await resp.json()) as {
        connected: boolean;
        user?: TikTokUserProfile;
        error?: string;
      };
      setConnected(data.connected);
      if (data.user) {
        setProfile(data.user);
      } else if (data.error && data.connected) {
        setProfileError(data.error);
      }
    } catch {
      setProfileError('تعذر الاتصال بالخادم لجلب بيانات حساب تيك توك.');
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const redirectResult = params.get('tiktok_auth');
    const redirectMsg = params.get('auth_msg');
    if (redirectResult) {
      window.history.replaceState({}, '', window.location.pathname);
      if (redirectResult === 'success') {
        showToast('تم تسجيل الدخول وربط حساب تيك توك بنجاح.');
      } else if (redirectResult === 'error') {
        setInitialAuthError(redirectMsg || 'تعذر ربط حساب تيك توك');
      }
    }

    (async () => {
      try {
        const [configRes, statusRes] = await Promise.all([
          fetch('/api/auth/config', { credentials: 'include' }),
          fetch('/api/auth/status', { credentials: 'include' }),
        ]);
        if (!active) return;
        if (configRes.ok) {
          const cfg = (await configRes.json()) as {
            configured: boolean;
            clientSecretConfigured?: boolean;
            clientKeyStatus?:
              | 'missing'
              | 'numeric_app_id'
              | 'matches_secret'
              | 'invalid_prefix'
              | 'sandbox'
              | 'production';
            clientKeyPrefix?: string | null;
            clientKeyIssue?: string | null;
            siteVerificationConfigured?: boolean;
            isPrivateDevHost?: boolean;
          };
          setOauthConfigured(cfg.configured);
          setAuthDiag({
            clientSecretConfigured: Boolean(cfg.clientSecretConfigured),
            clientKeyStatus: cfg.clientKeyStatus ?? 'missing',
            clientKeyPrefix: cfg.clientKeyPrefix ?? null,
            clientKeyIssue: cfg.clientKeyIssue ?? null,
          });
          setSiteVerificationConfigured(Boolean(cfg.siteVerificationConfigured));
          setIsPrivateDevHost(Boolean(cfg.isPrivateDevHost));
        }
        if (statusRes.ok) {
          const st = (await statusRes.json()) as { connected: boolean };
          setConnected(st.connected);
          if (st.connected) {
            fetchProfile();
          }
        }
      } catch {
        // Ignore startup check failure
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchProfile, showToast]);

  const handleAuthSuccess = useCallback(() => {
    setConnected(true);
    fetchProfile();
    showToast('تم تسجيل الدخول وربط حساب تيك توك بنجاح.');
  }, [fetchProfile, showToast]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
    } catch {
      // Clear local connected state anyway
    }
    setConnected(false);
    setProfile(null);
    setProfileError(null);
    showToast('تم فصل حساب تيك توك.');
  };

  const existingWhitelist = useMemo(
    () => new Set(state.records.filter((r) => r.whitelisted).map((r) => r.username)),
    [state.records]
  );

  const expiredTimerCount = useMemo(() => {
    return state.records.filter((rec) => {
      if (!rec.youFollow || !rec.timerActive || rec.followsYou || !rec.followedAt) {
        return false;
      }
      const grace = rec.graceDays ?? state.defaultGraceDays;
      const startMs = Date.parse(rec.followedAt);
      if (Number.isNaN(startMs)) return false;
      return nowMs - startMs >= grace * DAY_MS;
    }).length;
  }, [state.records, state.defaultGraceDays, nowMs]);

  const handleImportSuccess = (
    records: FollowRecord[],
    source: 'export' | 'manual',
    fileName: string | null
  ) => {
    setState((prev) => {
      const prevMap = new Map(
        prev.records.map((r) => [r.username.toLowerCase(), r])
      );
      const merged = records.map((rec) => {
        const old = prevMap.get(rec.username.toLowerCase());
        if (!old || !old.timerActive) return rec;
        if (!rec.youFollow || rec.followsYou) {
          return { ...rec, timerActive: false };
        }
        return {
          ...rec,
          timerActive: true,
          followedAt: old.followedAt,
          graceDays: old.graceDays ?? prev.defaultGraceDays,
        };
      });

      return {
        ...prev,
        records: merged,
        dataSource: source,
        lastImportedFileName: fileName,
        lastImportedAt: new Date().toISOString(),
      };
    });
    showToast(`تم تحليل ${records.length} حساب بنجاح مع حفظ المؤقتات النشطة.`);
    setActiveTab('tiktoklist');
  };

  const handleLoadSampleData = () => {
    setState((prev) => ({
      ...prev,
      records: SAMPLE_FOLLOW_RECORDS,
      unfollowedHistory: SAMPLE_UNFOLLOWED_HISTORY,
      dataSource: 'sample',
      lastImportedFileName: null,
    }));
    showToast('تم تحميل بيانات المعاينة التجريبية مع أمثلة المؤقت والسجل الأحمر.');
  };

  const handleToggleWhitelist = (recordId: string) => {
    setState((prev) => ({
      ...prev,
      records: prev.records.map((r) =>
        r.id === recordId ? { ...r, whitelisted: !r.whitelisted } : r
      ),
    }));
  };

  const handleFollowWithTimer = (usernames: string[], graceDays: number) => {
    const cleanList = Array.from(
      new Set(usernames.map((u) => u.trim().replace(/^@+/, '').toLowerCase()).filter(Boolean))
    );
    if (cleanList.length === 0) return;

    const nowIso = new Date().toISOString();
    const todayDate = nowIso.slice(0, 10);
    const repeatFound: string[] = [];

    setState((prev) => {
      const historySet = new Set(prev.unfollowedHistory.map((h) => h.username.toLowerCase()));
      for (const handle of cleanList) {
        if (historySet.has(handle)) repeatFound.push(handle);
      }

      const nextHistory = prev.unfollowedHistory.map((h) =>
        cleanList.includes(h.username.toLowerCase())
          ? { ...h, repeatAttempts: (h.repeatAttempts || 1) + 1 }
          : h
      );

      const recordMap = new Map(prev.records.map((r) => [r.username.toLowerCase(), r]));
      for (const handle of cleanList) {
        const existing = recordMap.get(handle);
        if (existing) {
          recordMap.set(handle, {
            ...existing,
            youFollow: true,
            timerActive: !existing.followsYou,
            graceDays,
            followedAt: nowIso,
          });
        } else {
          recordMap.set(handle, {
            id: `rel_${handle}`,
            username: handle,
            dateAdded: todayDate,
            followsYou: false,
            youFollow: true,
            whitelisted: false,
            source: 'manual_follow',
            timerActive: true,
            graceDays,
            followedAt: nowIso,
          });
        }
      }

      return {
        ...prev,
        records: Array.from(recordMap.values()),
        unfollowedHistory: nextHistory,
      };
    });

    if (repeatFound.length > 0) {
      showToast(
        `إشارة حمراء: تمت متابعة ${cleanList.length} حساب، ومنهم ${repeatFound.length} سبق أن لم يردوا المتابعة!`
      );
    } else {
      showToast(
        `تمت متابعة ${cleanList.length} حساب وبدأ مؤقت ${graceDays} ${graceDays === 1 ? 'يوم' : 'أيام'}.`
      );
    }
  };

  const handleSimulateTimerExpiry = (recordId: string) => {
    setState((prev) => ({
      ...prev,
      records: prev.records.map((rec) => {
        if (rec.id !== recordId) return rec;
        const grace = rec.graceDays ?? prev.defaultGraceDays;
        return {
          ...rec,
          timerActive: true,
          followedAt: new Date(Date.now() - (grace + 1) * DAY_MS).toISOString(),
        };
      }),
    }));
    showToast('تم تقديم المؤقت لاختبار انتهاء مهلة الـ 3 أيام فوراً.');
  };

  const handleUnfollowAndLog = (recordId: string, reason?: string) => {
    const nowIso = new Date().toISOString();
    let targetUsername = '';

    setState((prev) => {
      const target = prev.records.find((r) => r.id === recordId);
      if (!target) return prev;
      targetUsername = target.username;

      const updatedRecords = prev.records
        .map((r) =>
          r.id === recordId
            ? { ...r, youFollow: false, timerActive: false }
            : r
        )
        .filter((r) => r.youFollow || r.followsYou);

      const cleanHandle = target.username.toLowerCase();
      const existingHistory = prev.unfollowedHistory.find(
        (h) => h.username.toLowerCase() === cleanHandle
      );

      const nextEntry: UnfollowedHistoryEntry = {
        username: target.username,
        followedAt: target.followedAt,
        unfollowedAt: nowIso,
        reason:
          reason ||
          `مرت ${target.graceDays ?? prev.defaultGraceDays} أيام ولم يرد المتابعة`,
        repeatAttempts: existingHistory ? existingHistory.repeatAttempts : 1,
      };

      const nextHistory = [
        nextEntry,
        ...prev.unfollowedHistory.filter(
          (h) => h.username.toLowerCase() !== cleanHandle
        ),
      ];

      return {
        ...prev,
        records: updatedRecords,
        unfollowedHistory: nextHistory,
      };
    });

    if (targetUsername) {
      showToast(`تم إلغاء متابعة @${targetUsername} وتسجيله بالإشارة الحمراء.`);
    }
  };

  const handleBatchUnfollowExpired = () => {
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    let unfollowedCount = 0;

    setState((prev) => {
      const expiredIds = new Set<string>();
      const newHistoryEntries: UnfollowedHistoryEntry[] = [];
      const historyMap = new Map(
        prev.unfollowedHistory.map((h) => [h.username.toLowerCase(), h])
      );

      for (const rec of prev.records) {
        if (!rec.youFollow || !rec.timerActive || rec.followsYou || !rec.followedAt) {
          continue;
        }
        const grace = rec.graceDays ?? prev.defaultGraceDays;
        const startMs = Date.parse(rec.followedAt);
        if (!Number.isNaN(startMs) && now - startMs >= grace * DAY_MS) {
          expiredIds.add(rec.id);
          const clean = rec.username.toLowerCase();
          const prevEntry = historyMap.get(clean);
          newHistoryEntries.push({
            username: rec.username,
            followedAt: rec.followedAt,
            unfollowedAt: nowIso,
            reason: `مرت ${grace} أيام ولم يرد المتابعة`,
            repeatAttempts: prevEntry ? prevEntry.repeatAttempts : 1,
          });
        }
      }

      unfollowedCount = expiredIds.size;
      if (unfollowedCount === 0) return prev;

      const updatedRecords = prev.records
        .map((r) =>
          expiredIds.has(r.id) ? { ...r, youFollow: false, timerActive: false } : r
        )
        .filter((r) => r.youFollow || r.followsYou);

      const replacedHandles = new Set(
        newHistoryEntries.map((e) => e.username.toLowerCase())
      );
      const nextHistory = [
        ...newHistoryEntries,
        ...prev.unfollowedHistory.filter(
          (h) => !replacedHandles.has(h.username.toLowerCase())
        ),
      ];

      return {
        ...prev,
        records: updatedRecords,
        unfollowedHistory: nextHistory,
      };
    });

    if (unfollowedCount > 0) {
      showToast(
        `تم إلغاء متابعة ${unfollowedCount} حساب انتهت مهلتهم وتسجيلهم في سجل الإشارة الحمراء.`
      );
    }
  };

  const handleRemoveHistoryEntry = (username: string) => {
    const clean = username.toLowerCase();
    setState((prev) => ({
      ...prev,
      unfollowedHistory: prev.unfollowedHistory.filter(
        (h) => h.username.toLowerCase() !== clean
      ),
    }));
    showToast(`تمت إزالة @${username} من سجل الإشارة الحمراء.`);
  };

  const personalize = (templateText: string, username: string) =>
    templateText.replace(/\{username\}/g, username);

  const handleAddToCampaign = (usernames: string[]) => {
    setState((prev) => {
      const existingHandles = new Set(prev.dispatchQueue.map((d) => d.username));
      const additions: DispatchRecipient[] = usernames
        .filter((u) => !existingHandles.has(u))
        .map((username) => ({
          id: `msg_${username}`,
          username,
          personalizedMessage: personalize(prev.customMessageBody, username),
          status: 'pending',
        }));

      return {
        ...prev,
        dispatchQueue: [...additions, ...prev.dispatchQueue],
      };
    });
    showToast(`تمت إضافة ${usernames.length} حساب إلى طابور الرسائل الجماعية.`);
    setActiveTab('campaigns');
  };

  const handlePopulateGroup = (group: 'non_followers' | 'mutual' | 'fans') => {
    const targets = state.records
      .filter((r) => {
        if (group === 'non_followers') return r.youFollow && !r.followsYou && !r.whitelisted;
        if (group === 'mutual') return r.youFollow && r.followsYou;
        return !r.youFollow && r.followsYou;
      })
      .map((r) => r.username);

    if (targets.length === 0) return;
    handleAddToCampaign(targets);
  };

  const handleSelectTemplate = (templateId: string, body: string) => {
    setState((prev) => ({
      ...prev,
      activeTemplateId: templateId,
      customMessageBody: body,
      dispatchQueue: prev.dispatchQueue.map((item) =>
        item.status === 'pending'
          ? { ...item, personalizedMessage: personalize(body, item.username) }
          : item
      ),
    }));
  };

  const handleChangeMessageBody = (body: string) => {
    setState((prev) => ({
      ...prev,
      customMessageBody: body,
      dispatchQueue: prev.dispatchQueue.map((item) =>
        item.status === 'pending'
          ? { ...item, personalizedMessage: personalize(body, item.username) }
          : item
      ),
    }));
  };

  const handleUpdateRecipientStatus = (
    id: string,
    status: DispatchRecipient['status']
  ) => {
    setState((prev) => ({
      ...prev,
      dispatchQueue: prev.dispatchQueue.map((item) =>
        item.id === id
          ? { ...item, status, updatedAt: new Date().toISOString() }
          : item
      ),
    }));
  };

  const handleRemoveRecipient = (id: string) => {
    setState((prev) => ({
      ...prev,
      dispatchQueue: prev.dispatchQueue.filter((item) => item.id !== id),
    }));
  };

  const handleClearQueue = () => {
    setState((prev) => ({
      ...prev,
      dispatchQueue: [],
    }));
  };

  return (
    <div id="top" className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      <TopBar
        activeTab={activeTab}
        expiredTimerCount={expiredTimerCount}
        onSelectTab={setActiveTab}
        onOpenImportModal={() => setImportModalOpen(true)}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-40 px-4 py-2.5 rounded-lg bg-[#0F172A] text-white text-xs font-medium shadow-md"
        >
          {toastMessage}
        </div>
      )}

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'overview' && (
          <AccountConnectPanel
            connected={connected}
            oauthConfigured={oauthConfigured}
            authDiag={authDiag}
            siteVerificationConfigured={siteVerificationConfigured}
            isPrivateDevHost={isPrivateDevHost}
            initialAuthError={initialAuthError}
            profile={profile}
            profileError={profileError}
            loadingProfile={loadingProfile}
            records={state.records}
            expiredTimerCount={expiredTimerCount}
            historyCount={state.unfollowedHistory.length}
            queueCount={state.dispatchQueue.length}
            dataSource={state.dataSource}
            lastImportedFileName={state.lastImportedFileName}
            onAuthSuccess={handleAuthSuccess}
            onRefreshProfile={fetchProfile}
            onLogout={handleLogout}
            onOpenImportModal={() => setImportModalOpen(true)}
            onLoadSampleData={handleLoadSampleData}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'tiktoklist' && (
          <TikTokFollowFeedPanel
            profile={profile}
            records={state.records}
            unfollowedHistory={state.unfollowedHistory}
            defaultGraceDays={state.defaultGraceDays}
            onChangeDefaultGraceDays={(days) =>
              setState((prev) => ({ ...prev, defaultGraceDays: days }))
            }
            onFollowWithTimer={handleFollowWithTimer}
            onSimulateTimerExpiry={handleSimulateTimerExpiry}
            onUnfollowAndLog={handleUnfollowAndLog}
            onBatchUnfollowExpired={handleBatchUnfollowExpired}
            onAddToCampaign={handleAddToCampaign}
            onRemoveHistoryEntry={handleRemoveHistoryEntry}
          />
        )}

        {activeTab === 'nonfollowers' && (
          <RelationshipListsPanel
            records={state.records}
            unfollowedHistory={state.unfollowedHistory}
            onToggleWhitelist={handleToggleWhitelist}
            onUnfollowAndLog={handleUnfollowAndLog}
            onRemoveHistoryEntry={handleRemoveHistoryEntry}
            onAddToCampaign={handleAddToCampaign}
            onOpenImportModal={() => setImportModalOpen(true)}
          />
        )}

        {activeTab === 'campaigns' && (
          <BulkCampaignsPanel
            records={state.records}
            templates={state.templates}
            activeTemplateId={state.activeTemplateId}
            customMessageBody={state.customMessageBody}
            dispatchQueue={state.dispatchQueue}
            cooldownSeconds={state.cooldownSeconds}
            onSelectTemplate={handleSelectTemplate}
            onChangeMessageBody={handleChangeMessageBody}
            onChangeCooldown={(seconds) =>
              setState((prev) => ({ ...prev, cooldownSeconds: seconds }))
            }
            onPopulateGroup={handlePopulateGroup}
            onUpdateRecipientStatus={handleUpdateRecipientStatus}
            onRemoveRecipient={handleRemoveRecipient}
            onClearQueue={handleClearQueue}
          />
        )}

        {activeTab === 'api' && <BusinessApiPanel />}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>تيك فلو — إدارة وتحليل حساب تيك توك</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              شروط الخدمة
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              سياسة الخصوصية
            </button>
          </div>
        </div>
      </footer>

      <ImportTikTokModal
        open={importModalOpen}
        existingWhitelist={existingWhitelist}
        onClose={() => setImportModalOpen(false)}
        onImportSuccess={handleImportSuccess}
      />

      <LegalFooterModal
        doc={legalDoc}
        onClose={() => setLegalDoc(null)}
      />
    </div>
  );
}
