import { useLanguage } from '../context/LanguageContext';

const StatusBadge = ({ status, className = '' }) => {
  const { t } = useLanguage();

  const styles = {
    available: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    limited: 'bg-amber-50 text-amber-800 border-amber-200',
    full: 'bg-red-50 text-red-800 border-red-200',
    unknown: 'bg-slate-100 text-slate-700 border-slate-300',
    approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    rejected: 'bg-red-50 text-red-800 border-red-200',
    reviewed: 'bg-sky-50 text-sky-800 border-sky-200',
    resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  };

  const dotColors = {
    available: 'bg-emerald-600',
    limited: 'bg-amber-500',
    full: 'bg-red-600',
    unknown: 'bg-slate-500',
    approved: 'bg-emerald-600',
    pending: 'bg-amber-500',
    rejected: 'bg-red-600',
    reviewed: 'bg-sky-600',
    resolved: 'bg-emerald-600',
  };

  const labelMap = {
    available: t('status.available'),
    limited: t('status.limited'),
    full: t('status.full'),
    unknown: t('status.unknown'),
    approved: t('status.approved'),
    pending: t('status.pending'),
    rejected: t('status.rejected'),
    reviewed: 'Reviewed',
    resolved: 'Resolved',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
        styles[status] || styles.unknown
      } ${className}`}
    >
      <span className={`h-2 w-2 rounded-full ${dotColors[status] || dotColors.unknown}`} />
      {labelMap[status] || status}
    </span>
  );
};

export default StatusBadge;
