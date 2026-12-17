import { X } from 'lucide-react';

interface LegalModalProps {
  doc: 'terms' | 'privacy' | null;
  onClose: () => void;
}

export function LegalFooterModal({ doc, onClose }: LegalModalProps) {
  if (!doc) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl p-6 space-y-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <h2 className="text-lg font-display font-bold text-slate-900">
            {doc === 'terms' ? 'شروط الخدمة — تيك فلو' : 'سياسة الخصوصية — تيك فلو'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {doc === 'terms' ? (
          <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
            <p>
              باستخدامك لتطبيق <strong>تيك فلو (TikFlow)</strong>، فإنك توافق على هذه الشروط وعلى شروط مطوري تيك توك الرسمية.
            </p>
            <p>
              <strong>1. المصادقة الرسمية:</strong> يعتمد التطبيق حصراً على بوابة TikTok Login Kit OAuth 2.0 ولا يطلب أو يخزن كلمة مرور حسابك.
            </p>
            <p>
              <strong>2. تحليل القوائم:</strong> تتم قراءة ملفات تصدير بيانات تيك توك محلياً داخل متصفحك لفرز من تتابعهم ومن لا يتابعونك.
            </p>
            <p>
              <strong>3. ضوابط المراسلة:</strong> يلتزم المستخدم بعدم إساءة استخدام قوالب المراسلة أو إرسال رسائل مزعجة (Spam)، وتخضع المراسلة الآلية حصراً لصلاحيات TikTok Business Messaging API المعتمدة.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
            <p>
              يحترم تطبيق <strong>تيك فلو (TikFlow)</strong> خصوصيتك ويلتزم بالحد الأدنى من البيانات اللازمة لتشغيل الخدمة.
            </p>
            <p>
              <strong>1. بيانات TikTok API:</strong> عند التفويض، يطلب التطبيق صلاحيات <code className="font-mono">user.info.basic</code> و<code className="font-mono">user.info.profile</code> و<code className="font-mono">user.info.stats</code> لعرض ملفك وإحصائياتك.
            </p>
            <p>
              <strong>2. سرية ملفاتك:</strong> ملفات <code className="font-mono">.zip</code> و<code className="font-mono">.json</code> الخاصة بالمتابعين تُحلل داخل المتصفح ولا تُرفع لأي طرف ثالث.
            </p>
            <p>
              <strong>3. إلغاء الربط:</strong> يمكنك فصل الحساب في أي وقت من لوحة التحكم لمسح الجلسة فوراً.
            </p>
          </div>
        )}

        <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
          <a
            href={doc === 'terms' ? '/terms' : '/privacy'}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#FE2C55] font-semibold hover:underline"
          >
            فتح الصفحة المستقلة ({doc === 'terms' ? '/terms' : '/privacy'})
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#0F172A] text-white font-semibold cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
