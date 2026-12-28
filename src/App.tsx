import { Routes, Route } from "react-router-dom";
import { DonorMatchLanding } from "@/components/donor-match/DonorMatchLanding";
import HospitalPage from "@/pages/HospitalPage";
import DonatePage from "@/pages/DonatePage";
import DonorPage from "@/pages/DonorPage";
import DonorDashboardPage from "@/pages/DonorDashboardPage";
import TrackPage from "@/pages/TrackPage";
import AmbassadorPage from "@/pages/AmbassadorPage";
import PartnerPage from "@/pages/PartnerPage";
import InstitutionPage from "@/pages/InstitutionPage";
import AdminPage from "@/pages/AdminPage";
import ReportsPage from "@/pages/ReportsPage";
import FaqPage from "@/pages/FaqPage";
import ContactPage from "@/pages/ContactPage";
import PrivacyPage from "@/pages/PrivacyPage";
import TermsPage from "@/pages/TermsPage";

function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <a href="/" className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
          Go home
        </a>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<DonorMatchLanding />} />
      <Route path="/hospital" element={<HospitalPage />} />
      <Route path="/donate" element={<DonatePage />} />
      <Route path="/donor" element={<DonorPage />} />
      <Route path="/donor/dashboard" element={<DonorDashboardPage />} />
      <Route path="/track" element={<TrackPage />} />
      <Route path="/ambassador" element={<AmbassadorPage />} />
      <Route path="/partner" element={<PartnerPage />} />
      <Route path="/institution" element={<InstitutionPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/reports" element={<ReportsPage />} />
      <Route path="/faq" element={<FaqPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
