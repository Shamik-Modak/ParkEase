import { Link, NavLink } from 'react-router-dom';
import { Home, MapPin, QrCode, Car } from 'lucide-react';
import Navbar from '../components/Navbar';
import DemoBanner from '../components/DemoBanner';
import ParkingTimerNotifier from '../components/ParkingTimerNotifier';
import { useLanguage } from '../context/LanguageContext';

const MainLayout = ({ children }) => {
  const { t } = useLanguage();

  const mobileTabClass = ({ isActive }) =>
    `flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition-colors ${
      isActive ? 'text-emerald-700' : 'text-slate-500'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9]">
      {/* <DemoBanner /> */}
      <Navbar />
      <main className="flex-1 pb-20 md:pb-8">{children}</main>
      <ParkingTimerNotifier />

      <footer className="hidden md:block bg-navy-900 text-slate-200 py-8 mt-8 no-print">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <p className="text-lg font-extrabold text-white">
              Park<span className="text-emerald-400">Ease</span>
            </p>
            <p className="text-sm text-slate-300">{t('tagline')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-sm text-slate-300">
            <Link to="/discover" className="hover:text-white">{t('nav.findParking')}</Link>
            <Link to="/scan" className="hover:text-white">{t('nav.scanQr')}</Link>
            <Link to="/report" className="hover:text-white">{t('nav.report')}</Link>
            <Link to="/login" className="hover:text-white">{t('nav.signIn')}</Link>
          </div>
          <p className="text-xs text-slate-400">
            Hackathon Prototype • Nagpur Demo Data
          </p>
        </div>
      </footer>

      {/* Mobile bottom navigation bar for easy one-handed driver access */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 grid grid-cols-4 shadow-lg no-print">
        <NavLink to="/" end className={mobileTabClass}>
          <Home className="h-5 w-5" />
          <span>{t('nav.home')}</span>
        </NavLink>
        <NavLink to="/discover" className={mobileTabClass}>
          <MapPin className="h-5 w-5" />
          <span>{t('nav.findParking')}</span>
        </NavLink>
        <NavLink to="/scan" className={mobileTabClass}>
          <QrCode className="h-5 w-5" />
          <span>{t('nav.scanQr')}</span>
        </NavLink>
        <NavLink to="/my-parking" className={mobileTabClass}>
          <Car className="h-5 w-5" />
          <span>{t('nav.myParking')}</span>
        </NavLink>
      </nav>
    </div>
  );
};

export default MainLayout;
