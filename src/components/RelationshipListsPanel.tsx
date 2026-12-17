import { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  ExternalLink,
  Flag,
  Search,
  Send,
  Shield,
  Square,
  Trash2,
  Upload,
  UserMinus,
} from 'lucide-react';
import {
  FollowRecord,
  RelationshipFilter,
  UnfollowedHistoryEntry,
} from '../types/tiktok';
import { buildRelationshipsCsv } from '../utils/tiktokExportParser';

interface RelationshipListsPanelProps {
  records: FollowRecord[];
  unfollowedHistory: UnfollowedHistoryEntry[];
  onToggleWhitelist: (recordId: string) => void;
  onUnfollowAndLog: (recordId: string, reason?: string) => void;
  onRemoveHistoryEntry: (username: string) => void;
  onAddToCampaign: (usernames: string[]) => void;
  onOpenImportModal: () => void;
}

export function RelationshipListsPanel({
  records,
  unfollowedHistory,
  onToggleWhitelist,
  onUnfollowAndLog,
  onRemoveHistoryEntry,
  onAddToCampaign,
  onOpenImportModal,
}: RelationshipListsPanelProps) {
  const [subFilter, setSubFilter] = useState<RelationshipFilter>('non_followers');
  const [whitelistView, setWhitelistView] = useState<'all' | 'active' | 'whitelisted'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHandles, setSelectedHandles] = useState<Set<string>>(new Set());

  const historyMap = useMemo(() => {
    const map = new Map<string, UnfollowedHistoryEntry>();
    for (const item of unfollowedHistory) {
      map.set(item.username.toLowerCase(), item);
    }
    return map;
  }, [unfollowedHistory]);

  const filteredRecords = useMemo(() => {
    if (subFilter === 'repeat_history') return [];
    return records.filter((rec) => {
      if (subFilter === 'non_followers' && !(rec.youFollow && !rec.followsYou)) {
        return false;
      }
      if (subFilter === 'mutual' && !(rec.youFollow && rec.followsYou)) {
        return false;
      }
      if (subFilter === 'fans' && !(!rec.youFollow && rec.followsYou)) {
        return false;
      }
      if (subFilter === 'all_following' && !rec.youFollow) {
        return false;
      }
      if (subFilter === 'all_followers' && !rec.followsYou) {
        return false;
      }

      if (subFilter === 'non_followers') {
        if (whitelistView === 'active' && rec.whitelisted) return false;
        if (whitelistView === 'whitelisted' && !rec.whitelisted) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase().replace(/^@/, '');
        return rec.username.toLowerCase().includes(q);
      }

      return true;
    });
  }, [records, subFilter, whitelistView, searchQuery]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@/, '');
    return unfollowedHistory.filter((entry) =>
      q ? entry.username.toLowerCase().includes(q) : true
    );
  }, [unfollowedHistory, searchQuery]);

  const toggleSelect = (username: string) => {
    setSelectedHandles((prev) => {
      const next = new Set(prev);
      if (next.has(username)) next.delete(username);
      else next.add(username);
      return next;
    });
  };

  const allVisibleSelected =
    filteredRecords.length > 0 &&
    filteredRecords.every((r) => selectedHandles.has(r.username));

  const toggleSelectAllVisible = () => {
    setSelectedHandles((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const r of filteredRecords) next.delete(r.username);
      } else {
        for (const r of filteredRecords) next.add(r.username);
      }
      return next;
    });
  };

  const handleBulkAddToCampaign = () => {
    const chosen = Array.from(selectedHandles);
    if (chosen.length === 0) return;
    onAddToCampaign(chosen);
    setSelectedHandles(new Set());
  };

  const handleExportCsv = () => {
    const csv = buildRelationshipsCsv(filteredRecords);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tiktok-relationships.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const counts = useMemo(
    () => ({
      nonFollowers: records.filter((r) => r.youFollow && !r.followsYou).length,
      allFollowing: records.filter((r) => r.youFollow).length,
      mutual: records.filter((r) => r.youFollow && r.followsYou).length,
      fans: records.filter((r) => !r.youFollow && r.followsYou).length,
      history: unfollowedHistory.length,
    }),
    [records, unfollowedHistory.length]
  );

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-display font-bold text-slate-900">
              خانة من لا يتابعونك وسجل الإشارة الحمراء
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              تصفّح من تتابعهم ولا يردون المتابعة، واحذفهم لتسجيلهم تلقائياً في سجل <strong className="text-[#DC2626]">الإشارة الحمراء</strong> حتى ينبهك التطبيق فوراً إذا حاولت متابعة أي منهم مجدداً.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {selectedHandles.size > 0 && (
              <button
                type="button"
                onClick={handleBulkAddToCampaign}
                className="min-h-[40px] px-4 py-2 text-xs font-bold rounded-lg bg-[#FE2C55] text-white hover:bg-[#E11D48] flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إضافة ({selectedHandles.size}) للرسائل الجماعية</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRecords.length === 0}
              className="min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-50 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير CSV</span>
            </button>
          </div>
        </div>

        {/* Filter Controls & Search */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {[
                { id: 'non_followers' as RelationshipFilter, label: `لا يتابعونك (${counts.nonFollowers})` },
                { id: 'mutual' as RelationshipFilter, label: `متابعة متبادلة (${counts.mutual})` },
                { id: 'fans' as RelationshipFilter, label: `يتابعونك فقط (${counts.fans})` },
                { id: 'all_following' as RelationshipFilter, label: `كل من تتابعهم (${counts.allFollowing})` },
                { id: 'repeat_history' as RelationshipFilter, label: `سجل الإشارة الحمراء (${counts.history})` },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSubFilter(item.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    subFilter === item.id
                      ? item.id === 'repeat_history'
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {subFilter === 'non_followers' && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setWhitelistView('all')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                    whitelistView === 'all' ? 'bg-white text-slate-900' : 'text-slate-600'
                  }`}
                >
                  الكل
                </button>
                <button
                  type="button"
                  onClick={() => setWhitelistView('active')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                    whitelistView === 'active' ? 'bg-white text-slate-900' : 'text-slate-600'
                  }`}
                >
                  غير المستثنين
                </button>
                <button
                  type="button"
                  onClick={() => setWhitelistView('whitelisted')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                    whitelistView === 'whitelisted' ? 'bg-white text-slate-900' : 'text-slate-600'
                  }`}
                >
                  المستثنون VIP
                </button>
              </div>
            )}
          </div>

          <div className="relative w-full xl:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المستخدم (@username)..."
              className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-400"
            />
          </div>
        </div>

        {/* Repeat Red-Flag History Tab View */}
        {subFilter === 'repeat_history' ? (
          filteredHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-slate-200 rounded-xl">
              لا توجد حسابات مسجلة في سجل الإشارة الحمراء تطابق البحث الحالي.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-red-200 rounded-xl overflow-hidden bg-red-50/25">
              {filteredHistory.map((entry) => (
                <div
                  key={entry.username}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <Flag className="w-4 h-4 text-[#DC2626] fill-[#DC2626] shrink-0" />
                    <div className="space-y-0.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900" dir="ltr">
                          @{entry.username}
                        </span>
                        <span className="font-bold text-[#DC2626]">
                          · إشارة حمراء (سبق وتابعته ولم يرد المتابعة)
                        </span>
                      </div>
                      <p className="text-slate-600">
                        {entry.reason} · تاريخ الإلغاء:{' '}
                        {new Date(entry.unfollowedAt).toLocaleDateString('ar-EG')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`https://www.tiktok.com/@${entry.username}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                    >
                      <span>فتح الحساب</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemoveHistoryEntry(entry.username)}
                      className="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-600 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>إزالة من السجل</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : records.length === 0 ? (
          <div className="py-12 px-4 text-center border border-dashed border-slate-200 rounded-xl space-y-3">
            <p className="text-sm font-bold text-slate-800">
              لا توجد بيانات متابعين محملة حالياً
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              ارفع ملف تصدير بياناتك من تيك توك (JSON أو ZIP) أو الصق قوائم المتابعين والمتابَعين لفرزهم تلقائياً.
            </p>
            <button
              type="button"
              onClick={onOpenImportModal}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F172A] text-white hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>استيراد قوائم تيك توك</span>
            </button>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-slate-200 rounded-xl">
            لا توجد حسابات تطابق هذا الفلتر أو البحث الحالي.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 w-10">
                    <button
                      type="button"
                      onClick={toggleSelectAllVisible}
                      title="تحديد الكل الظاهر"
                      className="text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {allVisibleSelected ? (
                        <CheckSquare className="w-4 h-4 text-[#FE2C55]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold">اسم الحساب والتنبيهات</th>
                  <th className="py-2.5 px-3 font-semibold">حالة العلاقة</th>
                  <th className="py-2.5 px-3 font-semibold">تاريخ المتابعة</th>
                  <th className="py-2.5 px-3 font-semibold">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRecords.map((rec) => {
                  const isSelected = selectedHandles.has(rec.username);
                  const historyMatch = historyMap.get(rec.username.toLowerCase());
                  const statusLabel =
                    rec.youFollow && rec.followsYou
                      ? 'متابعة متبادلة'
                      : rec.youFollow && !rec.followsYou
                        ? 'لا يتابعك'
                        : 'يتابعك فقط';
                  const statusClass =
                    rec.youFollow && rec.followsYou
                      ? 'text-[#16A34A]'
                      : rec.youFollow && !rec.followsYou
                        ? 'text-[#FE2C55]'
                        : 'text-[#0F766E]';

                  return (
                    <tr
                      key={rec.id}
                      className={
                        historyMatch ? 'bg-red-50/40 hover:bg-red-50/60' : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSelect(rec.username)}
                          aria-label={`تحديد ${rec.username}`}
                          className="text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[#FE2C55]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-slate-900" dir="ltr">
                            @{rec.username}
                          </span>
                          {rec.whitelisted && (
                            <span className="text-[11px] font-medium text-amber-700">
                              · مستثنى VIP
                            </span>
                          )}
                          {historyMatch && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-100 border border-red-300 text-[11px] font-bold text-[#DC2626]">
                              <Flag className="w-3 h-3 fill-[#DC2626]" />
                              <span>إشارة حمراء: مكرر لم يرد المتابعة</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={`py-3 px-3 font-semibold ${statusClass}`}>
                        {statusLabel}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500 tabular-nums">
                        {rec.dateAdded}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onAddToCampaign([rec.username])}
                            className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3 h-3 text-[#FE2C55]" />
                            <span>رسالة</span>
                          </button>

                          {rec.youFollow && !rec.followsYou && (
                            <button
                              type="button"
                              onClick={() =>
                                onUnfollowAndLog(rec.id, 'لا يتابعك بالمقابل — إلغاء المتابعة')
                              }
                              className="px-2.5 py-1 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <UserMinus className="w-3 h-3" />
                              <span>إلغاء + إشارة حمراء</span>
                            </button>
                          )}

                          {subFilter === 'non_followers' && (
                            <button
                              type="button"
                              onClick={() => onToggleWhitelist(rec.id)}
                              className={`px-2.5 py-1 rounded border font-medium inline-flex items-center gap-1 cursor-pointer ${
                                rec.whitelisted
                                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <Shield className="w-3 h-3" />
                              <span>{rec.whitelisted ? 'إلغاء الاستثناء' : 'استثناء'}</span>
                            </button>
                          )}

                          <a
                            href={`https://www.tiktok.com/@${rec.username}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium inline-flex items-center gap-1"
                          >
                            <span>فتح الحساب</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
