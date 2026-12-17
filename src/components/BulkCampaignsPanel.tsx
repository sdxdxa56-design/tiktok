import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  RotateCcw,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import {
  DispatchRecipient,
  FollowRecord,
  MessageTemplate,
} from '../types/tiktok';

interface BulkCampaignsPanelProps {
  records: FollowRecord[];
  templates: MessageTemplate[];
  activeTemplateId: string;
  customMessageBody: string;
  dispatchQueue: DispatchRecipient[];
  cooldownSeconds: number;
  onSelectTemplate: (templateId: string, body: string) => void;
  onChangeMessageBody: (body: string) => void;
  onChangeCooldown: (seconds: number) => void;
  onPopulateGroup: (group: 'non_followers' | 'mutual' | 'fans') => void;
  onUpdateRecipientStatus: (
    id: string,
    status: DispatchRecipient['status']
  ) => void;
  onRemoveRecipient: (id: string) => void;
  onClearQueue: () => void;
}

export function BulkCampaignsPanel({
  records,
  templates,
  activeTemplateId,
  customMessageBody,
  dispatchQueue,
  cooldownSeconds,
  onSelectTemplate,
  onChangeMessageBody,
  onChangeCooldown,
  onPopulateGroup,
  onUpdateRecipientStatus,
  onRemoveRecipient,
  onClearQueue,
}: BulkCampaignsPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [remainingCooldown, setRemainingCooldown] = useState(0);

  useEffect(() => {
    if (remainingCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setRemainingCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [remainingCooldown]);

  const copyMessage = async (recipient: DispatchRecipient) => {
    try {
      await navigator.clipboard.writeText(recipient.personalizedMessage);
      setCopiedId(recipient.id);
      if (recipient.status === 'pending') {
        onUpdateRecipientStatus(recipient.id, 'opened');
      }
      setRemainingCooldown(cooldownSeconds);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const pendingCount = dispatchQueue.filter((d) => d.status === 'pending').length;
  const sentCount = dispatchQueue.filter((d) => d.status === 'sent').length;
  const openedCount = dispatchQueue.filter((d) => d.status === 'opened').length;

  const nonFollowersCount = records.filter((r) => r.youFollow && !r.followsYou && !r.whitelisted).length;
  const mutualCount = records.filter((r) => r.youFollow && r.followsYou).length;
  const fansCount = records.filter((r) => !r.youFollow && r.followsYou).length;

  const previewText = customMessageBody.replace(/\{username\}/g, 'ahmed.creates');

  return (
    <div className="space-y-6">
      {/* Campaign Composer & Group Loader */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-xl font-display font-bold text-slate-900">
              محرك الرسائل الجماعية المنظمة لحساب تيك توك
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              جهّز قالب رسالتك المخصصة بالاسم <code className="font-mono text-slate-900">{'{username}'}</code>، اختر الشريحة المستهدفة من قوائمك، ثم نفّذ الإرسال المتتابع مع مؤقت التهدئة لحماية الحساب من قيود السبام.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label className="text-xs font-semibold text-slate-700" htmlFor="cooldown-select">
              فاصل الأمان:
            </label>
            <select
              id="cooldown-select"
              value={cooldownSeconds}
              onChange={(e) => onChangeCooldown(Number(e.target.value))}
              className="px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 cursor-pointer"
            >
              <option value={30}>30 ثانية</option>
              <option value={60}>60 ثانية (موصى به)</option>
              <option value={90}>90 ثانية</option>
              <option value={120}>120 ثانية</option>
            </select>
          </div>
        </div>

        {/* Compliance Explanation */}
        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
          <strong>ضابط التوافق مع تيك توك:</strong> لا توفر واجهة تيك توك القياسية صلاحية إرسال رسائل جماعية تلقائية في الخلفية لحسابات الأفراد، لذا يعمل الطابور هنا بأسلوب التجهيز والتخصيص الفوري ونسخ الرسالة مع رابط الحساب المباشر وفاصل زمني آمن، بينما يتيح تبويب <span className="font-semibold text-slate-900">«واجهة Business»</span> الربط الآلي لحسابات الأعمال الموثقة.
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 border-t border-slate-200">
          {/* Templates & Message Editor */}
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-800">قوالب جاهزة</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {templates.map((tpl) => {
                  const isActive = activeTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onSelectTemplate(tpl.id, tpl.body)}
                      className={`p-3 rounded-lg border text-right transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs font-bold truncate">{tpl.title}</p>
                      <p
                        className={`text-[11px] mt-0.5 truncate ${
                          isActive ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {tpl.category}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="bulk-message-editor" className="text-xs font-bold text-slate-800">
                  نص الرسالة الجماعية
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onChangeMessageBody(
                      `${customMessageBody}${customMessageBody.endsWith(' ') ? '' : ' '}@{username}`
                    )
                  }
                  className="text-[11px] font-mono text-[#FE2C55] hover:underline cursor-pointer"
                >
                  + إدراج @{'{username}'}
                </button>
              </div>
              <textarea
                id="bulk-message-editor"
                rows={4}
                value={customMessageBody}
                onChange={(e) => onChangeMessageBody(e.target.value)}
                placeholder="اكتب رسالتك هنا واستخدم {username} لتخصيص اسم كل مستلم..."
                className="w-full p-3 text-xs leading-relaxed bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-400"
              />
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-[11px] font-semibold text-slate-500">معاينة حية للرسالة:</p>
              <p className="text-xs text-slate-800 leading-relaxed">{previewText}</p>
            </div>
          </div>

          {/* Bulk Target Group Loader */}
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-bold text-slate-800">
              إضافة مجموعة مستلمين للطابور دفعة واحدة
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onPopulateGroup('mutual')}
                disabled={mutualCount === 0}
                className="w-full p-3.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-right flex items-center justify-between disabled:opacity-50 cursor-pointer"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900">المتابعة المتبادلة</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    إضافة كل المتفاعلين المتبادلين للحملة
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#16A34A] tabular-nums">
                  +{mutualCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onPopulateGroup('fans')}
                disabled={fansCount === 0}
                className="w-full p-3.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-right flex items-center justify-between disabled:opacity-50 cursor-pointer"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900">متابعون لا تتابعهم</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    حملة شكر وترحيب للمعجبين الجدد
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#0F766E] tabular-nums">
                  +{fansCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onPopulateGroup('non_followers')}
                disabled={nonFollowersCount === 0}
                className="w-full p-3.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-right flex items-center justify-between disabled:opacity-50 cursor-pointer"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900">خانة من لا يتابعك (غير المستثنين)</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    تستثني الحسابات المضافة لقائمة VIP تلقائياً
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#FE2C55] tabular-nums">
                  +{nonFollowersCount}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Dispatch Queue Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-display font-bold text-slate-900">
              طابور الإرسال الجماعي
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span>إجمالي: {dispatchQueue.length}</span>
              <span aria-hidden="true">·</span>
              <span>بانتظار: {pendingCount}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#16A34A]">تم الإرسال: {sentCount}</span>
              {openedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700">قيد الإرسال: {openedCount}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {remainingCooldown > 0 && (
              <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-amber-700 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>انتظار الأمان: {remainingCooldown}ث</span>
              </div>
            )}
            {dispatchQueue.length > 0 && (
              <button
                type="button"
                onClick={onClearQueue}
                className="min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-200 text-red-700 hover:bg-red-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>تفريغ الطابور</span>
              </button>
            )}
          </div>
        </div>

        {dispatchQueue.length === 0 ? (
          <div className="py-12 px-4 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
            <Users className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-slate-800">طابور الرسائل فارغ</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              اختر إحدى المجموعات أعلاه أو حدد حسابات من تبويب «لا يتابعونك» أو «قوائم المتابعة» لإضافتها هنا.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">المستلم</th>
                  <th className="py-2.5 px-3 font-semibold">الرسالة المخصصة</th>
                  <th className="py-2.5 px-3 font-semibold">الحالة</th>
                  <th className="py-2.5 px-3 font-semibold">التنفيذ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dispatchQueue.map((item) => {
                  const statusText =
                    item.status === 'sent'
                      ? 'تم الإرسال'
                      : item.status === 'opened'
                        ? 'تم النسخ'
                        : item.status === 'skipped'
                          ? 'تم التخطي'
                          : 'جاهز';
                  const statusTone =
                    item.status === 'sent'
                      ? 'text-[#16A34A]'
                      : item.status === 'opened'
                        ? 'text-amber-700'
                        : item.status === 'skipped'
                          ? 'text-slate-400'
                          : 'text-slate-700';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-mono font-semibold text-slate-900 align-top" dir="ltr">
                        @{item.username}
                      </td>
                      <td className="py-3 px-3 text-slate-600 max-w-md leading-relaxed align-top">
                        {item.personalizedMessage}
                      </td>
                      <td className={`py-3 px-3 font-semibold align-top whitespace-nowrap ${statusTone}`}>
                        {statusText}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyMessage(item)}
                            className="px-2.5 py-1 rounded bg-[#0F172A] hover:bg-slate-800 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span>نُسخت</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>نسخ النص</span>
                              </>
                            )}
                          </button>

                          <a
                            href={`https://www.tiktok.com/@${item.username}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (item.status === 'pending') {
                                onUpdateRecipientStatus(item.id, 'opened');
                              }
                            }}
                            className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-medium inline-flex items-center gap-1"
                          >
                            <span>فتح الحساب</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>

                          {item.status !== 'sent' ? (
                            <button
                              type="button"
                              onClick={() => onUpdateRecipientStatus(item.id, 'sent')}
                              className="px-2.5 py-1 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>تم الإرسال</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onUpdateRecipientStatus(item.id, 'pending')}
                              className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 font-medium inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>إعادة</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onRemoveRecipient(item.id)}
                            title="حذف من الطابور"
                            className="p-1.5 rounded text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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
