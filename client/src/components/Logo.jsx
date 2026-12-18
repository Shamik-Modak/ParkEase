import { Link } from 'react-router-dom';

const Logo = ({ to = '/', compact = false }) => (
  <Link to={to} className="inline-flex items-center gap-2.5 select-none group">
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm group-hover:bg-navy-800 transition-colors">
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 17V7h4.5a3.5 3.5 0 0 1 0 7H9" />
        <circle cx="17.5" cy="17.5" r="2.5" className="fill-emerald-400 stroke-emerald-400" />
      </svg>
    </span>
    {!compact && (
      <span className="flex flex-col leading-tight">
        <span className="text-xl font-extrabold tracking-tight text-navy-900">
          Park<span className="text-emerald-600">Ease</span>
        </span>
      </span>
    )}
  </Link>
);

export default Logo;
