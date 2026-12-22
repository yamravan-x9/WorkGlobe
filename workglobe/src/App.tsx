import { Component, lazy, Suspense, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { ProtectedRoute } from './components/ProtectedRoute.tsx';
import { SeoHead } from './components/SeoHead.tsx';

const HomePage = lazy(() => import('./pages/HomePage.tsx').then((m) => ({ default: m.HomePage })));
const CountriesPage = lazy(() => import('./pages/CountriesPage.tsx').then((m) => ({ default: m.CountriesPage })));
const JobsPage = lazy(() => import('./pages/JobsPage.tsx').then((m) => ({ default: m.JobsPage })));
const TaxonomyJobsLandingPage = lazy(() => import('./pages/TaxonomyJobsLandingPage.tsx').then((m) => ({ default: m.TaxonomyJobsLandingPage })));
const ExternalJobsPage = lazy(() => import('./pages/ExternalJobsPage.tsx').then((m) => ({ default: m.ExternalJobsPage })));
const NetworkJobsPage = lazy(() => import('./pages/NetworkJobsPage.tsx').then((m) => ({ default: m.NetworkJobsPage })));
const CompanySourcesPage = lazy(() => import('./pages/CompanySourcesPage.tsx').then((m) => ({ default: m.CompanySourcesPage })));
const EmployerPartnersPage = lazy(() => import('./pages/EmployerPartnersPage.tsx').then((m) => ({ default: m.EmployerPartnersPage })));
const JobDetailsPage = lazy(() => import('./pages/JobDetailsPage.tsx').then((m) => ({ default: m.JobDetailsPage })));
const CompaniesPage = lazy(() => import('./pages/CompaniesPage.tsx').then((m) => ({ default: m.CompaniesPage })));
const CompanyDetailsPage = lazy(() => import('./pages/CompanyDetailsPage.tsx').then((m) => ({ default: m.CompanyDetailsPage })));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage.tsx').then((m) => ({ default: m.CategoriesPage })));
const CareerAdvicePage = lazy(() => import('./pages/CareerAdvicePage.tsx').then((m) => ({ default: m.CareerAdvicePage })));
const HelpPage = lazy(() => import('./pages/HelpPage.tsx').then((m) => ({ default: m.HelpPage })));
const AboutPage = lazy(() => import('./pages/AboutPage.tsx').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/ContactPage.tsx').then((m) => ({ default: m.ContactPage })));
const PrivacyPage = lazy(() => import('./pages/LegalPages.tsx').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/LegalPages.tsx').then((m) => ({ default: m.TermsPage })));
const LoginPage = lazy(() => import('./pages/AuthPages.tsx').then((m) => ({ default: m.LoginPage })));
const CandidateRegisterPage = lazy(() => import('./pages/AuthPages.tsx').then((m) => ({ default: m.CandidateRegisterPage })));
const EmployerRegisterPage = lazy(() => import('./pages/AuthPages.tsx').then((m) => ({ default: m.EmployerRegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages.tsx').then((m) => ({ default: m.ForgotPasswordPage })));
const CandidateDashboard = lazy(() => import('./pages/CandidateDashboard.tsx').then((m) => ({ default: m.CandidateDashboard })));
const EmployerDashboard = lazy(() => import('./pages/EmployerDashboard.tsx').then((m) => ({ default: m.EmployerDashboard })));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.tsx').then((m) => ({ default: m.AdminDashboard })));
const CmsPublicPage = lazy(() => import('./pages/CmsPublicPage.tsx').then((m) => ({ default: m.CmsPublicPage })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AuthCallbackNavigator() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { profile, confirmationState, isPasswordRecovery, clearConfirmationState } = useAuth();

  useEffect(() => {
    if ((isPasswordRecovery || confirmationState === 'error') && pathname !== '/login') {
      navigate('/login', { replace: true });
      return;
    }
    if (confirmationState === 'confirmed' && profile && !isPasswordRecovery &&
      (pathname === '/' || pathname.startsWith('/register'))) {
      const target = profile.role === 'admin' ? '/admin' : profile.role === 'employer' ? '/employer' : '/candidate';
      clearConfirmationState();
      navigate(target, { replace: true });
    }
  }, [isPasswordRecovery, confirmationState, profile, pathname, navigate, clearConfirmationState]);

  return null;
}

function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <SeoHead title="Page Not Found" description="The requested route does not exist on WORKGLOBE." noIndex />
      <h1 className="text-3xl font-extrabold text-navy-900">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-600">The requested route does not exist on WORKGLOBE.</p>
      <Link to="/" className="mt-6 inline-block px-5 py-2.5 rounded-lg bg-violet-600 text-white text-sm font-semibold">
        Return Home
      </Link>
    </div>
  );
}

function RouteLoadingFallback() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 px-4 text-center" role="status" aria-live="polite">
      <span className="h-9 w-9 rounded-full border-4 border-violet-100 border-t-violet-600 animate-spin" />
      <p className="text-sm font-medium text-slate-600">Loading WORKGLOBE…</p>
    </div>
  );
}

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('WORKGLOBE page failed to render:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-16">
          <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h1 className="text-2xl font-extrabold text-navy-900">This page could not be loaded</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              A temporary loading error interrupted WORKGLOBE. Reload the page to try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700"
            >
              Reload WORKGLOBE
            </button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <AuthCallbackNavigator />
        <div className="min-h-screen flex flex-col bg-white text-slate-900">
          <Navbar />
          <div className="flex-1">
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/countries" element={<CountriesPage />} />
                <Route path="/jobs" element={<JobsPage key="all" mode="all" />} />
                <Route path="/jobs/country/:countrySlug" element={<TaxonomyJobsLandingPage type="country" />} />
                <Route path="/jobs/category/:categorySlug" element={<TaxonomyJobsLandingPage type="category" />} />
                <Route path="/external-jobs" element={<ExternalJobsPage />} />
                <Route path="/network-jobs" element={<NetworkJobsPage />} />
                <Route path="/company-sources" element={<ProtectedRoute allowedRoles={['employer', 'admin']}><CompanySourcesPage /></ProtectedRoute>} />
                <Route path="/jobs/:id" element={<JobDetailsPage />} />
                <Route path="/companies" element={<CompaniesPage />} />
                <Route path="/employers" element={<EmployerPartnersPage />} />
                <Route path="/companies/:id" element={<CompanyDetailsPage />} />
                <Route path="/categories" element={<CategoriesPage />} />
                <Route path="/remote-jobs" element={<JobsPage key="remote" mode="remote" />} />
                <Route path="/international-jobs" element={<JobsPage key="international" mode="international" />} />
                <Route path="/career-advice" element={<CareerAdvicePage />} />
                <Route path="/help" element={<HelpPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/pages/:slug" element={<CmsPublicPage />} />

                <Route path="/login" element={<LoginPage />} />
                <Route path="/register/candidate" element={<CandidateRegisterPage />} />
                <Route path="/register/employer" element={<EmployerRegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                <Route path="/candidate" element={<ProtectedRoute allowedRoles={['candidate', 'admin']}><CandidateDashboard /></ProtectedRoute>} />
                <Route path="/employer" element={<ProtectedRoute allowedRoles={['employer', 'admin']}><EmployerDashboard /></ProtectedRoute>} />
                <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </div>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
    </AppErrorBoundary>
  );
}
