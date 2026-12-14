import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { ProtectedRoute } from './components/ProtectedRoute.tsx';
import { SeoHead } from './components/SeoHead.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { JobsPage } from './pages/JobsPage.tsx';
import { JobDetailsPage } from './pages/JobDetailsPage.tsx';
import { CompaniesPage } from './pages/CompaniesPage.tsx';
import { CompanyDetailsPage } from './pages/CompanyDetailsPage.tsx';
import { CategoriesPage } from './pages/CategoriesPage.tsx';
import { CareerAdvicePage } from './pages/CareerAdvicePage.tsx';
import { HelpPage } from './pages/HelpPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { PrivacyPage, TermsPage } from './pages/LegalPages.tsx';
import {
  CandidateRegisterPage,
  EmployerRegisterPage,
  ForgotPasswordPage,
  LoginPage,
} from './pages/AuthPages.tsx';
import { CandidateDashboard } from './pages/CandidateDashboard.tsx';
import { EmployerDashboard } from './pages/EmployerDashboard.tsx';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { CmsPublicPage } from './pages/CmsPublicPage.tsx';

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
  const {
    profile,
    confirmationState,
    isPasswordRecovery,
    clearConfirmationState,
  } = useAuth();

  useEffect(() => {
    if ((isPasswordRecovery || confirmationState === 'error') && pathname !== '/login') {
      navigate('/login', { replace: true });
      return;
    }

    if (
      confirmationState === 'confirmed' &&
      profile &&
      !isPasswordRecovery &&
      (pathname === '/' || pathname.startsWith('/register'))
    ) {
      const target =
        profile.role === 'admin'
          ? '/admin'
          : profile.role === 'employer'
          ? '/employer'
          : '/candidate';
      clearConfirmationState();
      navigate(target, { replace: true });
    }
  }, [
    isPasswordRecovery,
    confirmationState,
    profile,
    pathname,
    navigate,
    clearConfirmationState,
  ]);

  return null;
}

function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <SeoHead
        title="Page Not Found"
        description="The requested route does not exist on WORKGLOBE."
        noIndex
      />
      <h1 className="text-3xl font-extrabold text-navy-900">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-600">
        The requested route does not exist on WORKGLOBE.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block px-5 py-2.5 rounded-lg bg-violet-600 text-white text-sm font-semibold"
      >
        Return Home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <AuthCallbackNavigator />
        <div className="min-h-screen flex flex-col bg-white text-slate-900">
          <Navbar />
          <div className="flex-1">
            <Routes>
              {/* Public Marketplace Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/jobs" element={<JobsPage key="all" mode="all" />} />
              <Route path="/jobs/:id" element={<JobDetailsPage />} />
              <Route path="/companies" element={<CompaniesPage />} />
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

              {/* Authentication Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register/candidate" element={<CandidateRegisterPage />} />
              <Route path="/register/employer" element={<EmployerRegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* Role-Protected Dashboards */}
              <Route
                path="/candidate"
                element={
                  <ProtectedRoute allowedRoles={['candidate', 'admin']}>
                    <CandidateDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employer"
                element={
                  <ProtectedRoute allowedRoles={['employer', 'admin']}>
                    <EmployerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </div>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
