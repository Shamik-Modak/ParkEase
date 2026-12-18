import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { ArrowLeft, MapPin, Navigation, ExternalLink, Flag, QrCode, Clock, ShieldCheck, Download } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { formatTimeAgo, getExternalMapUrl } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';
import ParkingMap from '../components/ParkingMap';

const ParkingDetailPage = () => {
  const { id } = useParams();
  const { t } = useLanguage();
  const [parking, setParking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get(`/parkings/${id}`);
        setParking(data.data);
      } catch (err) {
        setError(getErrorMessage(err, 'Parking location not found.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-12 text-center text-slate-600">{t('common.loading')}</div>;
  }

  if (error || !parking) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-lg font-bold text-navy-900">{error || 'Parking not found'}</p>
        <Link to="/discover" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white">
          <ArrowLeft className="h-4 w-4" /> Back to Map
        </Link>
      </div>
    );
  }

  const isUnknown = parking.availabilityStatus === 'unknown';

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Link to="/discover" className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 hover:underline mb-4">
        <ArrowLeft className="h-4 w-4" /> {t('common.back')}
      </Link>

      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">{parking.area}</span>
              <span className="rounded-md bg-navy-50 px-2.5 py-0.5 text-xs font-semibold text-navy-900">
                {parking.zoneType === 'main-road' ? t('common.mainRoad') : t('common.sideLane')}
              </span>
              {parking.isDemoData && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                  <ShieldCheck className="h-3.5 w-3.5" /> {t('status.approved')}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">{parking.name}</h1>
            <p className="mt-1 text-slate-600 flex items-center gap-1.5">
              <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
              {parking.address}
            </p>
          </div>
          <StatusBadge status={parking.availabilityStatus} className="text-sm px-3 py-1.5" />
        </div>

        {parking.description && (
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{parking.description}</p>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center">
            <div className="text-3xl font-extrabold text-emerald-700">{isUnknown ? '—' : parking.availableSpaces}</div>
            <div className="text-xs font-semibold text-emerald-900 mt-1">{t('card.availableSpaces')}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center">
            <div className="text-3xl font-extrabold text-slate-800">{isUnknown ? '—' : parking.occupiedSpaces}</div>
            <div className="text-xs font-semibold text-slate-600 mt-1">{t('card.occupiedSpaces')}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center">
            <div className="text-3xl font-extrabold text-navy-900">{parking.totalCapacity}</div>
            <div className="text-xs font-semibold text-slate-600 mt-1">{t('card.totalCapacity')}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-slate-50 rounded-xl p-4 border border-slate-200">
          <div>
            <p className="font-semibold text-slate-500">{t('card.charges')}</p>
            <p className="font-bold text-navy-900 mt-0.5">
              {parking.parkingCharges?.isFree ? t('card.free') : `₹${parking.parkingCharges?.hourlyRate || 0}${t('card.perHour')}`}
              {parking.parkingCharges?.note ? ` — ${parking.parkingCharges.note}` : ''}
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-500">{t('card.vehicles')}</p>
            <p className="font-bold text-navy-900 mt-0.5">
              {(parking.allowedVehicleTypes || []).map((v) => t(`common.vehicleLabels.${v}`) || v).join(', ')}
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-500">{t('card.lastUpdated')}</p>
            <p className="font-medium text-slate-800 mt-0.5 flex items-center gap-1">
              <Clock className="h-4 w-4 text-slate-400" />
              {formatTimeAgo(parking.lastUpdated, t('common.justNow'))}
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-500">QR Board Code</p>
            <p className="font-mono font-bold text-navy-900 mt-0.5">{parking.qrToken}</p>
          </div>
        </div>

        {/* Scannable Parking QR Board */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-col sm:flex-row items-center gap-5">
          <div className="rounded-xl bg-white p-3 border-2 border-navy-900 shadow-sm shrink-0">
            <QRCodeCanvas
              id="detail-qr-canvas"
              value={`${window.location.origin}/scan?code=${encodeURIComponent(parking.qrToken || '')}`}
              size={140}
              fgColor="#0F2942"
              level="M"
            />
          </div>
          <div className="text-center sm:text-left space-y-2">
            <h3 className="text-base font-extrabold text-navy-900">Parking QR Board</h3>
            <p className="text-xs sm:text-sm text-slate-600">
              Scan this code at the parking entrance to check in or check out instantly.
            </p>
            <p className="font-mono text-sm font-bold text-navy-900">{parking.qrToken}</p>
            <button
              type="button"
              onClick={() => {
                const canvas = document.getElementById('detail-qr-canvas');
                if (!canvas) return;
                const link = document.createElement('a');
                link.href = canvas.toDataURL('image/png');
                link.download = `ParkEase-${parking.qrToken}.png`;
                link.click();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-navy-900 hover:bg-slate-100"
            >
              <Download className="h-4 w-4" /> Download QR PNG
            </button>
          </div>
        </div>

        <ParkingMap
          locations={[parking]}
          selectedId={parking._id}
          heightClass="h-[280px]"
        />

        <div className="flex flex-wrap gap-3">
          <Link
            to={`/scan?code=${encodeURIComponent(parking.qrToken || '')}`}
            className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-base font-bold text-white hover:bg-emerald-700"
          >
            <QrCode className="h-5 w-5" />
            {t('card.parkHere')}
          </Link>
          <a
            href={getExternalMapUrl(parking.entranceLatitude || parking.latitude, parking.entranceLongitude || parking.longitude)}
            target="_blank"
            rel="noreferrer"
            className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-base font-bold text-white hover:bg-navy-800"
          >
            <Navigation className="h-5 w-5" />
            {t('card.getDirections')}
            <ExternalLink className="h-4 w-4" />
          </a>
          <Link
            to={`/report?parkingId=${parking._id}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Flag className="h-4 w-4" />
            {t('card.reportIssue')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ParkingDetailPage;
