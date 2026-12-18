import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Flag, CheckCircle2, AlertCircle } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

const ReportPage = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [parkings, setParkings] = useState([]);
  const [parkingId, setParkingId] = useState(searchParams.get('parkingId') || '');
  const [reportType, setReportType] = useState('incorrect-availability');
  const [reporterName, setReporterName] = useState(user?.name || '');
  const [description, setDescription] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/parkings')
      .then((res) => setParkings(res.data.data || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await api.post('/reports', {
        parkingId,
        reportType,
        reporterName,
        description,
      });
      setSuccess(data.message || 'Report submitted!');
      setDescription('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="text-center mb-6">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mb-3">
          <Flag className="h-7 w-7" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">{t('report.title')}</h1>
        <p className="mt-1 text-slate-600">{t('report.subtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
        {success && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
            <span className="font-semibold">{success}</span>
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800 flex items-center gap-2">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold text-navy-900 mb-1.5">
            {t('report.locationLabel')} *
          </label>
          <select
            required
            value={parkingId}
            onChange={(e) => setParkingId(e.target.value)}
            className="w-full h-12 rounded-xl border border-slate-300 px-3 text-sm bg-white"
          >
            <option value="">{t('report.selectLocation')}</option>
            {parkings.map((p) => (
              <option key={p._id} value={p._id}>
                [{p.area}] {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-navy-900 mb-2">
            {t('report.typeLabel')} *
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              'incorrect-availability',
              'blocked-entrance',
              'illegal-parking',
              'incorrect-location',
            ].map((type) => (
              <label
                key={type}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-sm font-medium cursor-pointer transition-colors ${
                  reportType === type
                    ? 'border-navy-900 bg-navy-50 text-navy-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="reportType"
                  value={type}
                  checked={reportType === type}
                  onChange={() => setReportType(type)}
                  className="text-navy-900 focus:ring-navy-900"
                />
                <span>{t(`report.types.${type}`)}</span>
              </label>
            ))}
          </div>
        </div>

        {!user && (
          <div>
            <label className="block text-sm font-semibold text-navy-900 mb-1.5">
              {t('report.nameLabel')}
            </label>
            <input
              type="text"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              placeholder="Anonymous Driver"
              className="w-full h-11 rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold text-navy-900 mb-1.5">
            {t('report.descLabel')} *
          </label>
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('report.descPlaceholder')}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-12 rounded-xl bg-navy-900 text-white font-bold text-base hover:bg-navy-800 disabled:opacity-60"
        >
          {submitting ? t('report.submitting') : t('report.submitBtn')}
        </button>
      </form>
    </div>
  );
};

export default ReportPage;
