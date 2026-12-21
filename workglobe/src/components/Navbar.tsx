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
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors py-1 border-b-2 ${
      isActive
        ? 'text-violet-700 border-violet-600'
        : 'text-slate-600 border-transparent hover:text-navy-900 hover:border-slate-300'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <Link
          to="/"
          className="text-xl font-extrabold tracking-tight text-navy-900 whitespace-nowrap shrink-0 flex items-center gap-2.5"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-navy-900 text-white text-xs font-bold tracking-normal">
            WG
          </span>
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
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {profile?.role === 'employer' ? 'Post a Job' : profile?.role === 'admin' ? 'Admin Console' : 'Post a Job'}
          </Link>
          {user ? (
            <Link
              to={dashboardPath}
              className="hidden lg:inline-flex items-center justify-center px-3 py-2 text-sm font-semibold text-navy-900 border border-slate-200 hover:border-violet-400 hover:text-violet-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {profile?.role === 'employer' ? 'Employer Portal' : profile?.role === 'admin' ? 'Admin' : 'My Dashboard'}
            </Link>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center justify-center px-3 py-2 text-sm font-semibold text-navy-900 border border-slate-200 hover:border-violet-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center h-10 w-10 rounded-lg border border-slate-200 text-navy-900 hover:bg-slate-50"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <Link to="/jobs" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-700 hover:text-violet-700">
            Find Jobs
          </Link>
          <Link to="/companies" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-700 hover:text-violet-700">
            Companies
          </Link>
          <Link to="/employers" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-700 hover:text-violet-700">
            For Employers
          </Link>
          <Link to="/external-jobs" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-700 hover:text-violet-700">
            External Job Network
          </Link>
          {user && (profile?.role === "employer" || profile?.role === "admin") && <Link to="/company-sources" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-700 hover:text-violet-700">Company Feeds</Link>}
          <Link to="/network-jobs" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-700 hover:text-violet-700">
            Partner Jobs
          </Link>
          <Link to="/categories" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-700 hover:text-violet-700">
            Categories
          </Link>
          <Link to="/remote-jobs" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-700 hover:text-violet-700">
            Remote Jobs
          </Link>
          <Link to="/international-jobs" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-700 hover:text-violet-700">
            International Jobs
          </Link>
          <Link to="/career-advice" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-slate-700 hover:text-violet-700">
            Career Advice
          </Link>
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <Link
              to={employerPath}
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-violet-600 rounded-lg"
            >
              Post a Job — For Employers
            </Link>
            <Link
              to={user ? dashboardPath : '/login'}
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center px-4 py-2.5 text-sm font-semibold text-navy-900 border border-slate-200 rounded-lg"
            >
              {user ? 'Open Workspace' : 'Sign In'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
