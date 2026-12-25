import { Accessibility } from 'lucide-react';
import { useAssistedMode } from '../context/AssistedModeContext';
import { useLanguage } from '../context/LanguageContext';

const AssistedModeToggle = ({ dark = false, compact = false }) => {
  const { assistedMode, toggleAssistedMode } = useAssistedMode();
  const { t } = useLanguage();

  return (
    <div
      className={`rounded-2xl border p-3.5 sm:p-4 flex items-center justify-between gap-4 transition-colors ${
        dark
          ? assistedMode
            ? 'bg-emerald-600/20 border-emerald-400/60 text-white'
            : 'bg-white/10 border-white/20 text-white'
          : assistedMode
          ? 'bg-teal-50 border-teal-400 text-navy-900 shadow-sm'
          : 'bg-white border-slate-200 text-navy-900 shadow-sm'
      }`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <div
          className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
            assistedMode
              ? 'bg-teal-600 text-white'
              : dark
              ? 'bg-white/15 text-emerald-300'
              : 'bg-slate-100 text-navy-900'
          }`}
        >
          <Accessibility className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm sm:text-base font-bold leading-snug">
              {t('assisted.title')}
            </span>
            {assistedMode && (
              <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                {t('assisted.on')}
              </span>
            )}
          </div>
          {!compact && (
            <p className={`text-xs sm:text-sm mt-0.5 leading-snug ${dark ? 'text-slate-200' : 'text-slate-600'}`}>
              {t('assisted.subtitle')}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={assistedMode}
        onClick={toggleAssistedMode}
        className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors ${
          assistedMode ? 'bg-teal-600' : dark ? 'bg-white/30' : 'bg-slate-300'
        }`}
        aria-label={t('assisted.title')}
      >
        <span
          className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
            assistedMode ? 'translate-x-6' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
};

export default AssistedModeToggle;
