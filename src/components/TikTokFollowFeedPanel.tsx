import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FastForward,
  Flag,
  Search,
  Send,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import {
  FollowRecord,
  TikTokUserProfile,
  UnfollowedHistoryEntry,
} from '../types/tiktok';

interface TikTokFollowFeedPanelProps {
  profile: TikTokUserProfile | null;
  records: FollowRecord[];
  unfollowedHistory: UnfollowedHistoryEntry[];
  defaultGraceDays: number;
  onChangeDefaultGraceDays: (days: number) => void;
  onFollowWithTimer: (usernames: string[], graceDays: number) => void;
  onSimulateTimerExpiry: (recordId: string) => void;
  onUnfollowAndLog: (recordId: string, reason?: string) => void;
  onBatchUnfollowExpired: () => void;
  onAddToCampaign: (usernames: string[]) => void;
  onRemoveHistoryEntry: (username: string) => void;
}

type FeedTab = 'all_following' | 'followers' | 'active_timers' | 'expired_timers' | 'red_history';

const DAY_MS = 24 * 60 * 60 * 1000;

function formatRemainingTime(followedAt: string | undefined, graceDays: number, nowMs: number) {
  if (!followedAt) return { expired: false, label: `${graceDays} أيام` };
  const startMs = Date.parse(followedAt);
  if (Number.isNaN(startMs)) return { expired: false, label: `${graceDays} أيام` };
  const endMs = startMs + graceDays * DAY_MS;
  const diff = endMs - nowMs;
  if (diff <= 0) {
    const overdueDays = Math.max(1, Math.floor(Math.abs(diff) / DAY_MS));
    return {
      expired: true,
      label: `انتهت المهلة (منذ ${overdueDays} يوم)`,
    };
  }
  const days = Math.floor(diff / DAY_MS);
  const hours = Math.floor((diff % DAY_MS) / (60 * 60 * 1000));
  const mins = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
  return {
    expired: false,
    label: `متبقي ${days}ي ${hours}س ${mins}د`,
  };
}

function formatArabicDate(isoString: string | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function parseUsernamesInput(raw: string): string[] {
  const parts = raw
    .split(/[\s,،;\n]+/)
    .map((s) => s.trim().replace(/^@+/, '').toLowerCase())
    .filter((s) => s.length >= 2);
  return Array.from(new Set(parts));
}

export function TikTokFollowFeedPanel({
  profile,
  records,
  unfollowedHistory,
  defaultGraceDays,
  onChangeDefaultGraceDays,
  onFollowWithTimer,
  onSimulateTimerExpiry,
  onUnfollowAndLog,
  onBatchUnfollowExpired,
  onAddToCampaign,
  onRemoveHistoryEntry,
}: TikTokFollowFeedPanelProps) {
  const [feedTab, setFeedTab] = useState<FeedTab>('all_following');
  const [newHandlesInput, setNewHandlesInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const historyMap = useMemo(() => {
    const map = new Map<string, UnfollowedHistoryEntry>();
    for (const item of unfollowedHistory) {
      map.set(item.username.toLowerCase(), item);
    }
    return map;
  }, [unfollowedHistory]);

  const parsedInputHandles = useMemo(
    () => parseUsernamesInput(newHandlesInput),
    [newHandlesInput]
  );

  const matchedRepeatWarnings = useMemo(() => {
    return parsedInputHandles
      .map((handle) => historyMap.get(handle))
      .filter((entry): entry is UnfollowedHistoryEntry => Boolean(entry));
  }, [parsedInputHandles, historyMap]);

  const stats = useMemo(() => {
    let followingCount = 0;
    let followersCount = 0;
    let activeTimersCount = 0;
    let expiredCount = 0;

    for (const rec of records) {
      if (rec.youFollow) followingCount += 1;
      if (rec.followsYou) followersCount += 1;
      if (rec.youFollow && rec.timerActive && !rec.followsYou) {
        const grace = rec.graceDays ?? defaultGraceDays;
        const status = formatRemainingTime(rec.followedAt, grace, nowMs);
        if (status.expired) expiredCount += 1;
        else activeTimersCount += 1;
      }
    }

    return {
      followingCount,
      followersCount,
      activeTimersCount,
      expiredCount,
      historyCount: unfollowedHistory.length,
    };
  }, [records, defaultGraceDays, nowMs, unfollowedHistory.length]);

  const visibleRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@/, '');
    return records.filter((rec) => {
      if (q && !rec.username.toLowerCase().includes(q)) return false;

      if (feedTab === 'all_following') return rec.youFollow;
      if (feedTab === 'followers') return rec.followsYou;
      if (feedTab === 'active_timers') {
        if (!rec.youFollow || !rec.timerActive || rec.followsYou) return false;
        const grace = rec.graceDays ?? defaultGraceDays;
        return !formatRemainingTime(rec.followedAt, grace, nowMs).expired;
      }
      if (feedTab === 'expired_timers') {
        if (!rec.youFollow || !rec.timerActive || rec.followsYou) return false;
        const grace = rec.graceDays ?? defaultGraceDays;
        return formatRemainingTime(rec.followedAt, grace, nowMs).expired;
      }
      return false;
    });
  }, [records, feedTab, searchQuery, defaultGraceDays, nowMs]);

  const visibleHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@/, '');
    return unfollowedHistory.filter((entry) =>
      q ? entry.username.toLowerCase().includes(q) : true
    );
  }, [unfollowedHistory, searchQuery]);

  const handleSubmitNewFollows = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedInputHandles.length === 0) return;
    onFollowWithTimer(parsedInputHandles, defaultGraceDays);
    setNewHandlesInput('');
  };

  return (
    <div className="space-y-6">
      {/* TikTok-Style Profile Header & Follow + 3-Day Timer Control */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-[#0F172A] text-white px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.display_name || 'صورة الحساب'}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border border-white/20 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#FE2C55] text-white font-mono font-bold text-base flex items-center justify-center shrink-0">
                {(profile?.username || profile?.display_name || 'TF')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="text-lg font-display font-bold">
                {profile?.display_name || 'قائمة المتابعة بأسلوب تيك توك'}
              </h1>
              <p className="text-xs text-slate-300 font-mono" dir="ltr">
                @{profile?.username || 'tikflow_account'}
              </p>
            </div>
          </div>

          {/* TikTok-style numeric counters */}
          <div className="grid grid-cols-4 gap-4 text-center">
            <div>
              <p className="text-lg font-mono font-bold tabular-nums">
                {stats.followingCount}
              </p>
              <p className="text-[11px] text-slate-300">أتابعه</p>
            </div>
            <div>
              <p className="text-lg font-mono font-bold tabular-nums">
                {stats.followersCount}
              </p>
              <p className="text-[11px] text-slate-300">المتابعون</p>
            </div>
            <div>
              <p className="text-lg font-mono font-bold text-amber-300 tabular-nums">
                {stats.activeTimersCount}
              </p>
              <p className="text-[11px] text-slate-300">تحت المؤقت</p>
            </div>
            <div>
              <p className="text-lg font-mono font-bold text-[#FE2C55] tabular-nums">
                {stats.expiredCount}
              </p>
              <p className="text-[11px] text-slate-300">انتهت المهلة</p>
            </div>
          </div>
        </div>

        {/* New Follow + Timer Composer */}
        <form onSubmit={handleSubmitNewFollows} className="p-6 space-y-4 border-b border-slate-200">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#FE2C55]" />
                <span>متابعة شخص جديد أو عدة أشخاص بمؤقت 3 أيام</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                أدخل اسم مستخدم واحد أو عدة أسماء لمتابعتهم وبدء مؤقت المهلة؛ وإذا سبق أن ألغيت متابعتهم لعدم ردهم ستظهر <strong className="text-red-700">إشارة حمراء تحذيرية</strong> فوراً.
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs text-slate-600">مدة المؤقت:</span>
              {[1, 3, 7].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => onChangeDefaultGraceDays(days)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                    defaultGraceDays === days
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {days === 1 ? 'يوم واحد' : `${days} أيام`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <textarea
              rows={2}
              value={newHandlesInput}
              onChange={(e) => setNewHandlesInput(e.target.value)}
              placeholder="اكتب اسم مستخدم أو أكثر (مثال: @tariq.ghost, @ali.media, @sara_vlog)..."
              className="flex-1 px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-500"
            />
            <button
              type="submit"
              disabled={parsedInputHandles.length === 0}
              className="sm:w-56 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#FE2C55] text-white text-xs font-bold hover:bg-[#E11D48] disabled:opacity-50 flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>
                متابعة + بدء مؤقت {defaultGraceDays}{' '}
                {defaultGraceDays === 1 ? 'يوم' : 'أيام'}
              </span>
            </button>
          </div>

          {/* Instant Red Warning Flag for Repeat Non-Followers */}
          {matchedRepeatWarnings.length > 0 && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-300 text-xs text-red-900 space-y-1.5"
            >
              <div className="flex items-center gap-2 font-bold text-red-800">
                <Flag className="w-4 h-4 text-[#DC2626] fill-[#DC2626]" />
                <span>تنبيه إشارة حمراء: حسابات مكررة لم ترد لك المتابعة سابقاً!</span>
              </div>
              <ul className="space-y-1 pr-6 list-disc">
                {matchedRepeatWarnings.map((entry) => (
                  <li key={entry.username}>
                    الحساب{' '}
                    <span className="font-mono font-bold" dir="ltr">
                      @{entry.username}
                    </span>{' '}
                    سبق أن تابعته وألغيت متابعته بتاريخ{' '}
                    <span className="font-semibold">
                      {formatArabicDate(entry.unfollowedAt)}
                    </span>{' '}
                    ({entry.reason}).
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>

        {/* Expired Timer Batch Alert Strip */}
        {stats.expiredCount > 0 && (
          <div className="px-6 py-3.5 bg-red-50 border-b border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-red-900 font-semibold">
              <Clock className="w-4 h-4 text-[#FE2C55] shrink-0" />
              <span>
                انتهت مهلة {defaultGraceDays} أيام لعدد ({stats.expiredCount}) حساب ولم يردوا المتابعة — جاهزون لإلغاء المتابعة وتسجيلهم بالإشارة الحمراء.
              </span>
            </div>
            <button
              type="button"
              onClick={onBatchUnfollowExpired}
              className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold hover:bg-red-700 flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <UserMinus className="w-3.5 h-3.5" />
              <span>إلغاء متابعة كل المنتهية مهلتهم ({stats.expiredCount})</span>
            </button>
          </div>
        )}

        {/* TikTok Feed Sub-Tabs & Search */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {[
              { id: 'all_following' as FeedTab, label: `أتابعهم (${stats.followingCount})` },
              { id: 'followers' as FeedTab, label: `يتابعونني (${stats.followersCount})` },
              { id: 'active_timers' as FeedTab, label: `مؤقت نشط (${stats.activeTimersCount})` },
              { id: 'expired_timers' as FeedTab, label: `انتهت الـ 3 أيام (${stats.expiredCount})` },
              { id: 'red_history' as FeedTab, label: `الإشارة الحمراء (${stats.historyCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFeedTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  feedTab === tab.id
                    ? tab.id === 'expired_timers' || tab.id === 'red_history'
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[#0F172A] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث في القائمة..."
              className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-400"
            />
          </div>
        </div>

        {/* TikTok-Style User Rows */}
        {feedTab === 'red_history' ? (
          <div className="divide-y divide-slate-200">
            {visibleHistory.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                لا توجد حسابات مسجلة في سجل الإشارة الحمراء حالياً.
              </div>
            ) : (
              visibleHistory.map((entry) => (
                <div
                  key={entry.username}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-red-50/40"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-red-100 border border-red-300 flex items-center justify-center shrink-0">
                      <Flag className="w-4 h-4 text-[#DC2626] fill-[#DC2626]" />
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-mono font-bold text-slate-900" dir="ltr">
                          @{entry.username}
                        </span>
                        <span className="text-[11px] font-bold text-[#DC2626]">
                          · إشارة حمراء (مكرر)
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {entry.reason} · أُلغيت المتابعة بتاريخ{' '}
                        <span className="font-semibold">
                          {formatArabicDate(entry.unfollowedAt)}
                        </span>
                        {entry.repeatAttempts > 1 && ` · تكررت محاولة متابعته ${entry.repeatAttempts} مرات`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`https://www.tiktok.com/@${entry.username}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                    >
                      <span>تيك توك</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemoveHistoryEntry(entry.username)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-600 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>مسح من السجل</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : visibleRecords.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            لا توجد حسابات في هذا القسم حالياً.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {visibleRecords.map((rec) => {
              const historyMatch = historyMap.get(rec.username.toLowerCase());
              const grace = rec.graceDays ?? defaultGraceDays;
              const timerInfo =
                rec.youFollow && rec.timerActive && !rec.followsYou
                  ? formatRemainingTime(rec.followedAt, grace, nowMs)
                  : null;
              const isMutual = rec.youFollow && rec.followsYou;

              return (
                <div
                  key={rec.id}
                  className={`px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                    historyMatch || timerInfo?.expired ? 'bg-red-50/35' : 'hover:bg-slate-50/70'
                  }`}
                >
                  {/* TikTok-style avatar + handle + red flag or countdown */}
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center font-mono font-bold text-xs shrink-0 border ${
                        historyMatch
                          ? 'bg-red-100 text-[#DC2626] border-red-300'
                          : isMutual
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {rec.username.slice(0, 2).toUpperCase()}
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-mono font-bold text-slate-900" dir="ltr">
                          @{rec.username}
                        </span>

                        {isMutual ? (
                          <span className="text-[11px] font-semibold text-[#16A34A] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>أصدقاء (متابعة متبادلة)</span>
                          </span>
                        ) : rec.youFollow ? (
                          <span className="text-[11px] font-semibold text-slate-500">
                            · تتابعه ولا يتابعك
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#0F766E]">
                            · يتابعك ولم تتابعه
                          </span>
                        )}

                        {historyMatch && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-100 border border-red-300 text-[11px] font-bold text-[#DC2626]">
                            <Flag className="w-3 h-3 fill-[#DC2626]" />
                            <span>إشارة حمراء: سبق وتابعته ولم يرد المتابعة</span>
                          </span>
                        )}
                      </div>

                      {timerInfo && (
                        <p
                          className={`text-xs font-medium flex items-center gap-1.5 tabular-nums ${
                            timerInfo.expired ? 'text-[#DC2626] font-bold' : 'text-amber-700'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            مؤقت {grace} أيام: {timerInfo.label}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* TikTok-style Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!rec.youFollow ? (
                      <button
                        type="button"
                        onClick={() => onFollowWithTimer([rec.username], defaultGraceDays)}
                        className="px-4 py-2 rounded-lg bg-[#FE2C55] text-white text-xs font-bold hover:bg-[#E11D48] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>متابعة + مؤقت {defaultGraceDays} أيام</span>
                      </button>
                    ) : timerInfo?.expired ? (
                      <button
                        type="button"
                        onClick={() =>
                          onUnfollowAndLog(
                            rec.id,
                            `مرت ${grace} أيام ولم يرد المتابعة`
                          )
                        }
                        className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold hover:bg-red-700 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>إلغاء المتابعة + تسجيل إشارة حمراء</span>
                      </button>
                    ) : (
                      <>
                        {!isMutual && !rec.timerActive && (
                          <button
                            type="button"
                            onClick={() => onFollowWithTimer([rec.username], defaultGraceDays)}
                            className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>تفعيل مؤقت {defaultGraceDays} أيام</span>
                          </button>
                        )}

                        {rec.timerActive && !isMutual && (
                          <button
                            type="button"
                            onClick={() => onSimulateTimerExpiry(rec.id)}
                            title="تقديم المؤقت كأن 3 أيام قد مرت لاختبار الإلغاء التلقائي"
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FastForward className="w-3.5 h-3.5 text-amber-600" />
                            <span>تجربة انتهاء 3 أيام</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            onUnfollowAndLog(
                              rec.id,
                              isMutual
                                ? 'إلغاء متابعة يدوي'
                                : `إلغاء متابعة (لم يرد المتابعة)`
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-red-50 hover:border-red-300 hover:text-red-700 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>إلغاء المتابعة</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => onAddToCampaign([rec.username])}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3 h-3 text-[#FE2C55]" />
                      <span>رسالة</span>
                    </button>

                    <a
                      href={`https://www.tiktok.com/@${rec.username}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                    >
                      <span>تيك توك</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
