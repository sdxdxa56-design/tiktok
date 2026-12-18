import { Upload } from 'lucide-react';
import { WorkspaceTab } from '../types/tiktok';

interface TopBarProps {
  activeTab: WorkspaceTab;
  expiredTimerCount?: number;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenImportModal: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'overview', label: 'حسابي' },
  { id: 'tiktoklist', label: 'قائمة المتابعة والمؤقت' },
  { id: 'nonfollowers', label: 'لا يتابعونك والسجل' },
  { id: 'campaigns', label: 'الرسائل الجماعية' },
  { id: 'api', label: 'واجهة Business' },
];

export function TopBar({
  activeTab,
  expiredTimerCount = 0,
  onSelectTab,
  onOpenImportModal,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('overview');
          }}
          className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-2"
        >
          <span className="w-7 h-7 rounded-lg bg-[#0F172A] text-white text-xs font-mono font-bold inline-flex items-center justify-center">
            TF
          </span>
          <span>تيك فلو</span>
        </a>

        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'border-[#FE2C55] text-slate-900 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'tiktoklist' && expiredTimerCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#FE2C55] text-white rounded tabular-nums">
                    {expiredTimerCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenImportModal}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F172A] text-white hover:bg-slate-800 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>استيراد قوائم تيك توك</span>
          </button>
        </div>
      </div>

      {/* Mobile horizontal tab bar */}
      <nav
        aria-label="التنقل على الجوال"
        className="md:hidden border-t border-slate-100 px-3 flex items-center gap-4 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer flex items-center gap-1 ${
                active
                  ? 'border-[#FE2C55] text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600'
              }`}
            >
              <span>{item.label}</span>
              {item.id === 'tiktoklist' && expiredTimerCount > 0 && (
                <span className="px-1 py-0.5 text-[10px] font-mono font-bold bg-[#FE2C55] text-white rounded tabular-nums">
                  {expiredTimerCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

