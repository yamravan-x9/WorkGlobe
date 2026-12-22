import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Globe2, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export function Navbar() {
  const { profile, user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardPath =
    profile?.role === 'admin'
      ? '/admin'
      : profile?.role === 'employer'
      ? '/employer'
      : '/candidate';

  const employerPath = profile?.role === 'employer' ? '/employer' : profile?.role === 'admin' ? '/admin' : '/register/employer';

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `wg-nav-link whitespace-nowrap shrink-0 text-sm font-semibold transition-colors py-1 border-b-2 ${
      isActive
        ? 'text-cyan-200 border-cyan-300'
        : 'text-slate-300 border-transparent hover:text-white hover:border-cyan-300/60'
    }`;

  return (
    <header className="wg-site-nav sticky top-0 z-40 border-b border-cyan-300/10 text-white">
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[4.6rem] flex items-center justify-between gap-5">
        {/* Zone 1: Single text element wordmark */}
        <Link
          to="/"
          className="wg-brand text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0 flex items-center gap-2.5"
        >
          <span className="wg-brand-mark inline-flex h-9 w-9 items-center justify-center rounded-xl text-white text-xs font-bold tracking-normal"><Globe2 className="h-5 w-5" /></span>
          <span>WORKGLOBE</span>
        </Link>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-5" aria-label="Main navigation">
          <NavLink to="/jobs" className={navLinkClass}>
            Find Jobs
          </NavLink>
          <NavLink to="/companies" className={navLinkClass}>
            Companies
          </NavLink>
          <NavLink to="/employers" className={navLinkClass}>
            For Employers
          </NavLink>
          <NavLink to="/external-jobs" className={navLinkClass}>
            Job Network
          </NavLink>
          <NavLink to="/network-jobs" className={navLinkClass}>
            Partner Jobs
          </NavLink>
          {user && (profile?.role === "employer" || profile?.role === "admin") && <NavLink to="/company-sources" className={navLinkClass}>Company Feeds</NavLink>}
          <NavLink to="/categories" className={navLinkClass}>
            Categories
          </NavLink>
          <NavLink to="/remote-jobs" className={navLinkClass}>
            Remote
          </NavLink>
          <NavLink to="/career-advice" className={navLinkClass}>
            Career Advice
          </NavLink>
        </nav>

        {/* Employer acquisition and account actions */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to={employerPath}
            className="wg-nav-cta hidden sm:inline-flex items-center justify-center px-4 py-2.5 text-sm font-bold text-slate-950 rounded-xl transition-all whitespace-nowrap shrink-0"
          >
            {profile?.role === 'employer' ? 'Post a Job' : profile?.role === 'admin' ? 'Admin Console' : 'Post a Job'}
          </Link>
          {user ? (
            <Link
              to={dashboardPath}
              className="hidden lg:inline-flex items-center justify-center px-3.5 py-2.5 text-sm font-semibold text-slate-100 border border-white/15 bg-white/5 hover:bg-white/10 hover:border-cyan-200/50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              {profile?.role === 'employer' ? 'Employer Portal' : profile?.role === 'admin' ? 'Admin' : 'My Dashboard'}
            </Link>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center justify-center px-3.5 py-2.5 text-sm font-semibold text-slate-100 border border-white/15 bg-white/5 hover:bg-white/10 hover:border-cyan-200/50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center h-10 w-10 rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/10"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="wg-mobile-menu md:hidden border-t border-white/10 px-4 py-4 space-y-2">
          <Link to="/jobs" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-200 hover:text-cyan-200">
            Find Jobs
          </Link>
          <Link to="/companies" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-200 hover:text-cyan-200">
            Companies
          </Link>
          <Link to="/employers" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-200 hover:text-cyan-200">
            For Employers
          </Link>
          <Link to="/external-jobs" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-200 hover:text-cyan-200">
            External Job Network
          </Link>
          {user && (profile?.role === "employer" || profile?.role === "admin") && <Link to="/company-sources" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-200 hover:text-cyan-200">Company Feeds</Link>}
          <Link to="/network-jobs" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-200 hover:text-cyan-200">
            Partner Jobs
          </Link>
          <Link to="/categories" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-200 hover:text-cyan-200">
            Categories
          </Link>
          <Link to="/remote-jobs" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-200 hover:text-cyan-200">
            Remote Jobs
          </Link>
          <Link to="/international-jobs" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-200 hover:text-cyan-200">
            International Jobs
          </Link>
          <Link to="/career-advice" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-200 hover:text-cyan-200">
            Career Advice
          </Link>
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <Link
              to={employerPath}
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center px-4 py-2.5 text-sm font-semibold text-slate-950 bg-cyan-300 hover:bg-cyan-200 rounded-xl"
            >
              Post a Job — For Employers
            </Link>
            <Link
              to={user ? dashboardPath : '/login'}
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center px-4 py-2.5 text-sm font-semibold text-white border border-white/15 bg-white/5 rounded-xl"
            >
              {user ? 'Open Workspace' : 'Sign In'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
