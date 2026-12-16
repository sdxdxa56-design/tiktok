import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { BUSINESS_MESSAGING_SNIPPET } from '../data/tiktokDefaults';

const API_CAPABILITY_MATRIX = [
  {
    feature: 'تسجيل الدخول الآمن وجلب الملف الشخصي والإحصائيات',
    apiName: 'TikTok Login Kit v2 (user.info.*)',
    status: 'متاح ومفعل بالخادم',
    requirement: 'TIKTOK_CLIENT_KEY + TIKTOK_CLIENT_SECRET',
  },
  {
    feature: 'استخراج قوائم من تتابعهم ومن لا يتابعونك بدقة',
    apiName: 'TikTok Data Export Parser / Research API',
    status: 'متاح عبر تحليل ملف التصدير الرسمي',
    requirement: 'ملف JSON / ZIP من تطبيق تيك توك أو لصق القوائم',
  },
  {
    feature: 'إرسال رسائل آلية عبر API مباشرة (Auto-Reply / Webhook)',
    apiName: 'TikTok Business Messaging API v1.3',
    status: 'لحسابات الأعمال المعتمدة فقط',
    requirement: 'حساب Business موثق + موافقة مطوري تيك توك + نافذة 48 ساعة',
  },
  {
    feature: 'سحب بيانات الرسائل الخاصة لأرشفة الحساب',
    apiName: 'TikTok Data Portability API',
    status: 'يتطلب صلاحية portability.directmessages',
    requirement: 'تطبيق معتمد ضمن برنامج نقل البيانات',
  },
];

export function BusinessApiPanel() {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(BUSINESS_MESSAGING_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-xl font-display font-bold text-slate-900">
              توثيق واجهات TikTok API والأتمتة لحسابات الأعمال
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              توضيح شفاف لقدرات كل واجهة رسمية من تيك توك وكيفية تفعيل الإرسال البرمجي الكامل عند ترقية حسابك إلى حساب أعمال معتمد.
            </p>
          </div>
          <a
            href="https://developers.tiktok.com/doc/overview/"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>توثيق TikTok Developers</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-3 font-semibold">الميزة المطلوبة</th>
                <th className="py-2.5 px-3 font-semibold">الواجهة الرسمية</th>
                <th className="py-2.5 px-3 font-semibold">الحالة الفنية</th>
                <th className="py-2.5 px-3 font-semibold">المتطلبات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {API_CAPABILITY_MATRIX.map((row) => (
                <tr key={row.feature} className="hover:bg-slate-50/70">
                  <td className="py-3 px-3 font-semibold text-slate-900">
                    {row.feature}
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-600" dir="ltr">
                    {row.apiName}
                  </td>
                  <td className="py-3 px-3 font-medium text-[#0F766E]">
                    {row.status}
                  </td>
                  <td className="py-3 px-3 text-slate-600 leading-relaxed">
                    {row.requirement}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900">
              نموذج ربط الإرسال التلقائي (TikTok Business Messaging API)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              يُستخدم داخل الخادم للرد الآلي على محادثات العملاء الواردة لحسابات الأعمال الموثقة.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-50 flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                <span>تم النسخ</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ الكود</span>
              </>
            )}
          </button>
        </div>

        <pre
          dir="ltr"
          className="bg-[#0F172A] text-slate-100 rounded-lg p-4 text-xs font-mono overflow-x-auto leading-relaxed text-left"
        >
          {BUSINESS_MESSAGING_SNIPPET}
        </pre>
      </section>
    </div>
  );
}
