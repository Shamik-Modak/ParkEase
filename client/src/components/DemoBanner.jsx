import { Info } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const DemoBanner = () => {
  const { t } = useLanguage();
  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-950 no-print">
      <div className="mx-auto max-w-7xl px-4 py-2 flex items-start sm:items-center gap-2 text-xs sm:text-sm">
        <Info className="h-4 w-4 shrink-0 text-amber-700 mt-0.5 sm:mt-0" />
        <p className="leading-snug">{t('demoBanner')}</p>
      </div>
    </div>
  );
};

export default DemoBanner;
