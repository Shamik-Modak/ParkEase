import { MapPin, Navigation, Clock, Footprints, Flag, ShieldCheck, ArrowRight, Accessibility, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { useLanguage } from '../context/LanguageContext';
import { formatTimeAgo } from '../utils/formatters';

const ParkingCard = ({
  parking,
  selected = false,
  onSelect = null,
  onGetDirections = null,
  compact = false,
  assistedMode = false,
}) => {
  const { t } = useLanguage();
  const isUnknown = parking.availabilityStatus === 'unknown';

  return (
    <div
      onClick={() => onSelect && onSelect(parking)}
      className={`rounded-2xl border bg-white p-4 sm:p-5 transition-all ${
        onSelect ? 'cursor-pointer' : ''
      } ${
        selected
          ? 'border-navy-900 ring-2 ring-navy-900/15 shadow-md'
          : 'border-slate-200 hover:border-slate-300 shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
              {parking.area}
            </span>
            <span className="inline-flex items-center rounded-md bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-900">
              {parking.zoneType === 'main-road' ? t('common.mainRoad') : t('common.sideLane')}
            </span>
            {parking.isDemoData && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                <ShieldCheck className="h-3 w-3" />
                {t('status.approved')}
              </span>
            )}
          </div>
          <h3 className="text-base sm:text-lg font-bold text-navy-900 leading-snug">
            {parking.name}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 flex items-start gap-1 mt-1">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
            <span>{parking.address}</span>
          </p>
        </div>
        <StatusBadge status={parking.availabilityStatus} />
      </div>

      {/* Big readable space counts */}
      <div className="grid grid-cols-3 gap-2 mt-4">
        <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-2.5 text-center">
          <div className="text-xl sm:text-2xl font-extrabold text-emerald-700">
            {isUnknown ? '—' : parking.availableSpaces}
          </div>
          <div className="text-[11px] font-semibold text-emerald-900">{t('card.availableSpaces')}</div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-center">
          <div className="text-xl sm:text-2xl font-extrabold text-slate-800">
            {isUnknown ? '—' : parking.occupiedSpaces}
          </div>
          <div className="text-[11px] font-semibold text-slate-600">{t('card.occupiedSpaces')}</div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-center">
          <div className="text-xl sm:text-2xl font-extrabold text-navy-900">
            {parking.totalCapacity}
          </div>
          <div className="text-[11px] font-semibold text-slate-600">{t('card.totalCapacity')}</div>
        </div>
      </div>

      {/* Meta info */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-slate-700">
        {parking.distanceKm !== undefined && (
          <span className="inline-flex items-center gap-1 font-medium">
            <Navigation className="h-3.5 w-3.5 text-navy-900" />
            {parking.distanceKm} {t('common.km')}
          </span>
        )}
        {parking.walkingMinutes !== undefined && (
          <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
            <Footprints className="h-3.5 w-3.5" />
            ~{parking.walkingMinutes} {t('common.min')} ({parking.walkingMeters} {t('common.m')})
          </span>
        )}
        <span className="font-semibold text-navy-900">
          {parking.parkingCharges?.isFree
            ? t('card.free')
            : `₹${parking.parkingCharges?.hourlyRate || 0}${t('card.perHour')}`}
        </span>
        <span className="inline-flex items-center gap-1 text-slate-500">
          <Clock className="h-3.5 w-3.5" />
          {formatTimeAgo(parking.lastUpdated, t('common.justNow'))}
        </span>
      </div>

      {/* Vehicle types */}
      {!compact && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(parking.allowedVehicleTypes || []).map((v) => (
            <span
              key={v}
              className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
            >
              {t(`common.vehicleLabels.${v}`) || v}
            </span>
          ))}
        </div>
      )}

      {/* Accessibility highlights (shown when available, emphasized in Assisted Mode) */}
      {(parking.wheelchairAccessible || parking.stepFreeAccess || (parking.accessibilityFacilities || []).length > 0) && (
        <div
          className={`mt-3 flex flex-wrap items-center gap-1.5 ${
            assistedMode ? 'rounded-xl bg-teal-50 border border-teal-200 p-2.5' : ''
          }`}
        >
          {parking.wheelchairAccessible && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-600 text-white px-2.5 py-0.5 text-xs font-semibold">
              <Accessibility className="h-3.5 w-3.5" />
              {t('assisted.wheelchairAccessible')}
            </span>
          )}
          {parking.stepFreeAccess && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 text-sky-900 px-2.5 py-0.5 text-xs font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t('assisted.stepFree')}
            </span>
          )}
          {assistedMode &&
            (parking.accessibilityFacilities || []).map((fac) => (
              <span key={fac} className="rounded-full bg-white border border-teal-200 text-teal-900 px-2.5 py-0.5 text-[11px] font-medium">
                {fac}
              </span>
            ))}
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {onGetDirections && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onGetDirections(parking);
            }}
            className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 transition-colors"
          >
            <Navigation className="h-4 w-4" />
            {t('card.getDirections')}
          </button>
        )}
        <Link
          to={`/scan?code=${encodeURIComponent(parking.qrToken || '')}`}
          onClick={(e) => e.stopPropagation()}
          className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
        >
          {t('card.parkHere')}
        </Link>
        {!compact && (
          <Link
            to={`/report?parkingId=${parking._id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            title={t('card.reportIssue')}
          >
            <Flag className="h-4 w-4" />
          </Link>
        )}
        {compact && (
          <Link
            to={`/parking/${parking._id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold text-navy-900 hover:bg-slate-50"
          >
            {t('card.viewDetails')}
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  );
};

export default ParkingCard;
