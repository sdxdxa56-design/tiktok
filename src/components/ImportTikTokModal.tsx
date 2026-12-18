import { useState } from 'react';
import { FileArchive, Upload, X } from 'lucide-react';
import { FollowRecord } from '../types/tiktok';
import {
  parseManualUserLists,
  parseTikTokDataFile,
} from '../utils/tiktokExportParser';

interface ImportTikTokModalProps {
  open: boolean;
  existingWhitelist: Set<string>;
  onClose: () => void;
  onImportSuccess: (
    records: FollowRecord[],
    source: 'export' | 'manual',
    fileName: string | null
  ) => void;
}

export function ImportTikTokModal({
  open,
  existingWhitelist,
  onClose,
  onImportSuccess,
}: ImportTikTokModalProps) {
  const [mode, setMode] = useState<'file' | 'manual'>('file');
  const [followingText, setFollowingText] = useState('');
  const [followersText, setFollowersText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const result = await parseTikTokDataFile(file, existingWhitelist);
      onImportSuccess(result.records, 'export', file.name);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر قراءة ملف تيك توك.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const result = parseManualUserLists(followersText, followingText, existingWhitelist);
    if (result.records.length === 0) {
      setError('أدخل أسماء حسابات صالحة في خانة المتابعين أو المتابَعين للمقارنة.');
      return;
    }
    onImportSuccess(result.records, 'manual', null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div>
            <h2 id="import-modal-title" className="text-lg font-display font-bold text-slate-900">
              استيراد قوائم حساب تيك توك
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              المعالجة تتم محلياً بالكامل داخل متصفحك دون إرسال قوائمك لأي خادم خارجي.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => {
              setMode('file');
              setError(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'file'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            رفع ملف بيانات تيك توك (.json / .zip)
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('manual');
              setError(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'manual'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            لصق القوائم يدوياً
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
          >
            {error}
          </div>
        )}

        {mode === 'file' ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5 leading-relaxed">
              <p className="font-bold text-slate-900">كيف تحصل على ملفك الرسمي من تيك توك؟</p>
              <p>
                1. افتح تطبيق تيك توك ← <strong>الإعدادات والخصوصية</strong> ← <strong>الحساب</strong> ← <strong>تنزيل بياناتك</strong>.
              </p>
              <p>
                2. اختر صيغة <strong>JSON</strong> (أو TXT) واضغط طلب البيانات، ثم ارفع ملف <code className="font-mono">.zip</code> أو <code className="font-mono">user_data_tiktok.json</code> هنا.
              </p>
            </div>

            <label className="flex flex-col items-center justify-center gap-2.5 p-8 border-2 border-dashed border-slate-300 hover:border-[#FE2C55] rounded-xl bg-slate-50/50 cursor-pointer transition-colors">
              <FileArchive className="w-8 h-8 text-slate-500" />
              <span className="text-sm font-bold text-slate-800">
                {busy ? 'جاري تحليل قوائم المتابعة...' : 'اختر ملف .zip أو .json من جهازك'}
              </span>
              <span className="text-xs text-slate-500">
                يستخرج تلقائياً قائمة من تتابعهم وقائمة المتابعين ويقارنهم فوراً
              </span>
              <input
                type="file"
                accept=".json,.zip"
                onChange={handleFileUpload}
                disabled={busy}
                className="hidden"
              />
            </label>
          </div>
        ) : (
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">
                  الحسابات التي تتابعها (Following)
                </label>
                <textarea
                  rows={6}
                  dir="ltr"
                  value={followingText}
                  onChange={(e) => setFollowingText(e.target.value)}
                  placeholder={'@ahmed.creates\n@khalid.vlogs\nhttps://www.tiktok.com/@studio.riyadh'}
                  className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-400 text-left"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">
                  الحسابات التي تتابعك (Followers)
                </label>
                <textarea
                  rows={6}
                  dir="ltr"
                  value={followersText}
                  onChange={(e) => setFollowersText(e.target.value)}
                  placeholder={'@noura_tech\n@studio.riyadh'}
                  className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-400 text-left"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 py-2 text-xs font-bold rounded-lg bg-[#FE2C55] text-white hover:bg-[#E11D48] flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>تحليل القوائم الآن</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
