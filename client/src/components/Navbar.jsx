import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, Globe, LogOut, LayoutDashboard, ShieldCheck, QrCode, Car, Flag, MapPin } from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { languageOptions } from '../translations';

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, isAuthenticated, logout, updateUserLanguage } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const handleLangChange = (code) => {
    setLanguage(code);
    if (isAuthenticated) {
      updateUserLanguage(code);
    }
  };

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
      isActive ? 'bg-navy-900 text-white' : 'text-slate-700 hover:bg-slate-100 hover:text-navy-900'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 no-print">
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex h-16 items-center justify-between gap-3">
          <Logo />

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            <NavLink to="/discover" className={navLinkClass}>
              <MapPin className="h-4 w-4" />
              {t('nav.findParking')}
            </NavLink>
            <NavLink to="/scan" className={navLinkClass}>
              <QrCode className="h-4 w-4" />
              {t('nav.scanQr')}
            </NavLink>
            <NavLink to="/my-parking" className={navLinkClass}>
              <Car className="h-4 w-4" />
              {t('nav.myParking')}
            </NavLink>
            <NavLink to="/report" className={navLinkClass}>
              <Flag className="h-4 w-4" />
              {t('nav.report')}
            </NavLink>
            {(user?.role === 'partner' || user?.role === 'admin') && (
              <NavLink to="/partner" className={navLinkClass}>
                <LayoutDashboard className="h-4 w-4" />
                {t('nav.partnerDashboard')}
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={navLinkClass}>
                <ShieldCheck className="h-4 w-4" />
                {t('nav.adminDashboard')}
              </NavLink>
            )}
          </nav>

          {/* Right side: language + auth */}
          <div className="flex items-center gap-2">
            {/* Language Switcher */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <Globe className="hidden sm:block h-4 w-4 text-slate-500 ml-2 mr-1" />
              {languageOptions.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleLangChange(opt.code)}
                  className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors ${
                    language === opt.code
                      ? 'bg-navy-900 text-white'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                  title={opt.label}
                >
                  {opt.short}
                </button>
              ))}
            </div>

            <div className="hidden sm:flex items-center gap-2">
              {isAuthenticated ? (
                <>
                  <span className="hidden xl:inline text-xs font-medium text-slate-600 max-w-[140px] truncate">
                    {user.name}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <LogOut className="h-4 w-4" />
                    {t('nav.signOut')}
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
                >
                  {t('nav.signIn')}
                </Link>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {menuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1 shadow-lg">
          <NavLink to="/" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100">
            {t('nav.home')}
          </NavLink>
          <NavLink to="/discover" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100">
            {t('nav.findParking')}
          </NavLink>
          <NavLink to="/scan" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100">
            {t('nav.scanQr')}
          </NavLink>
          <NavLink to="/my-parking" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100">
            {t('nav.myParking')}
          </NavLink>
          <NavLink to="/report" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-base font-medium text-slate-800 hover:bg-slate-100">
            {t('nav.report')}
          </NavLink>
          {(user?.role === 'partner' || user?.role === 'admin') && (
            <NavLink to="/partner" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-base font-medium text-emerald-700 hover:bg-emerald-50">
              {t('nav.partnerDashboard')}
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-base font-medium text-navy-900 hover:bg-navy-50">
              {t('nav.adminDashboard')}
            </NavLink>
          )}
          <div className="pt-2 border-t border-slate-200">
            {isAuthenticated ? (
              <div className="space-y-2">
                <p className="px-3 text-sm text-slate-600">
                  Signed in as <strong className="text-slate-900">{user.name}</strong> ({user.role})
                </p>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full rounded-lg border border-slate-300 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {t('nav.signOut')}
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 text-center rounded-lg bg-navy-900 py-2.5 text-sm font-semibold text-white"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 text-center rounded-lg border border-slate-300 py-2.5 text-sm font-semibold text-slate-800"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
