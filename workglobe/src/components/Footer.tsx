import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="bg-navy-950 text-slate-300 border-t border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          <div className="lg:col-span-2">
            <Link to="/" className="text-xl font-extrabold tracking-tight text-white">
              WORKGLOBE
            </Link>
            <p className="mt-2 text-sm font-medium text-violet-300">Jobs Without Borders.</p>
            <p className="mt-4 text-sm text-slate-400 max-w-sm leading-relaxed">
              International career marketplace connecting cross-border professionals with employers across
              a wide range of career fields and global hiring hubs.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white">Marketplace</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/jobs" className="hover:text-white transition-colors">Find Jobs</Link></li>
              <li><Link to="/remote-jobs" className="hover:text-white transition-colors">Remote Jobs</Link></li>
              <li><Link to="/international-jobs" className="hover:text-white transition-colors">International Jobs</Link></li>
              <li><Link to="/companies" className="hover:text-white transition-colors">Browse Companies</Link></li>
              <li><Link to="/countries" className="hover:text-white transition-colors">Browse Countries</Link></li>
              <li><Link to="/external-jobs" className="hover:text-white transition-colors">External Job Network</Link></li>
              <li><Link to="/categories" className="hover:text-white transition-colors">Job Categories</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white">Accounts</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/register/candidate" className="hover:text-white transition-colors">Candidate Registration</Link></li>
              <li><Link to="/register/employer" className="hover:text-white transition-colors">Employer Registration</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Sign In</Link></li>
              <li><Link to="/candidate" className="hover:text-white transition-colors">Candidate Dashboard</Link></li>
              <li><Link to="/employer" className="hover:text-white transition-colors">Employer Dashboard</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white">Resources</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/career-advice" className="hover:text-white transition-colors">Career Advice</Link></li>
              <li><Link to="/help" className="hover:text-white transition-colors">Help Center &amp; FAQ</Link></li>
              <li><Link to="/about" className="hover:text-white transition-colors">About WORKGLOBE</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact Us</Link></li>
              <li><Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white transition-colors">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-navy-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} WORKGLOBE. Jobs Without Borders.</p>
          <div className="flex items-center gap-6">
            <a href="/sitemap.xml" className="hover:text-white transition-colors">Sitemap</a>
            <Link to="/admin" className="hover:text-white transition-colors">Admin Portal</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
