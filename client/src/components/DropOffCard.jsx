import { Accessibility, ShieldCheck, Navigation, MapPin, Footprints, Star, Activity, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const statusBadgeStyle = (status) => {
  switch (status) {
    case 'Available':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Occupied':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
};

const trafficBadgeStyle = (level) => {
  switch (level) {
    case 'Low':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Medium':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'High':
      return 'bg-red-50 text-red-800 border-red-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-300';
  }
};

const DropOffCard = ({ dropOff, recommended = false, selected = false, onSelect = null, onNavigate = null }) => {
  const { t } = useLanguage();

  return (
    <div
      onClick={() => onSelect && onSelect(dropOff)}
      className={`rounded-2xl border p-4 sm:p-5 transition-all ${
        onSelect ? 'cursor-pointer' : ''
      } ${
        recommended
          ? 'bg-teal-50/60 border-teal-500 ring-2 ring-teal-500/20 shadow-md'
          : selected
          ? 'bg-white border-navy-900 ring-2 ring-navy-900/15 shadow-md'
          : 'bg-white border-slate-200 hover:border-slate-300 shadow-sm'
      }`}
    >
      {/* Top badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {recommended && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
              <Star className="h-3 w-3 fill-current" />
              {t('dropOff.recommended')}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
            <ShieldCheck className="h-3 w-3" />
            {dropOff.isDemoData ? t('dropOff.verifiedDemo') : t('dropOff.verified')}
          </span>
        </div>

        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeStyle(dropOff.status)}`}>
          {dropOff.status}
        </span>
      </div>

      {/* Name & address */}
      <h3 className="text-base sm:text-lg font-bold text-navy-900 leading-snug">
        {dropOff.name}
      </h3>
      <p className="text-xs sm:text-sm text-slate-600 flex items-start gap-1 mt-1">
        <MapPin className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
        <span>{dropOff.address}</span>
      </p>

      {/* Distance, walking & traffic */}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
        {dropOff.distanceMeters !== undefined && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-navy-900">
            <Navigation className="h-3.5 w-3.5" />
            {dropOff.distanceMeters < 1000
              ? `${dropOff.distanceMeters} ${t('common.m')}`
              : `${dropOff.distanceKm} ${t('common.km')}`}
          </span>
        )}
        {dropOff.walkingMinutes !== undefined && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
            <Footprints className="h-3.5 w-3.5" />
            ~{dropOff.walkingMinutes} {t('common.min')}
          </span>
        )}
        <span className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${trafficBadgeStyle(dropOff.trafficLevel)}`}>
          <Activity className="h-3.5 w-3.5" />
          {t('dropOff.traffic')}: {dropOff.trafficLevel}
        </span>
      </div>

      {/* Accessibility badges */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {dropOff.wheelchairAccessible && (
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 text-teal-900 px-2.5 py-0.5 text-xs font-semibold">
            <Accessibility className="h-3.5 w-3.5" />
            {t('assisted.wheelchairAccessible')}
          </span>
        )}
        {dropOff.stepFreeAccess && (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 px-2.5 py-0.5 text-xs font-semibold">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t('assisted.stepFree')}
          </span>
        )}
        {(dropOff.accessibilityFacilities || []).slice(0, 3).map((fac) => (
          <span key={fac} className="rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5 text-xs font-medium">
            {fac}
          </span>
        ))}
      </div>

      {/* Recommendation reasons (transparent scoring, no AI) */}
      {recommended && Array.isArray(dropOff.recommendationReasons) && dropOff.recommendationReasons.length > 0 && (
        <p className="mt-2.5 text-xs text-teal-900 font-medium">
          {t('dropOff.whyRecommended')}: {dropOff.recommendationReasons.join(' • ')}
        </p>
      )}

      {/* Action */}
      {onNavigate && (
        <div className="mt-4">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate(dropOff);
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 px-4 py-2.5 text-sm font-bold text-white transition-colors"
          >
            <Navigation className="h-4 w-4" />
            {t('dropOff.navigate')}
          </button>
        </div>
      )}
    </div>
  );
};

export default DropOffCard;
