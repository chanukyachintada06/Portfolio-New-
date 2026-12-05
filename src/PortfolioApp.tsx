import { Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { GmailComposer } from '@/components/GmailComposer';
import { PortfolioChatbot } from '@/components/PortfolioChatbot';
import { SeoHeadManager } from '@/components/SeoHeadManager';
import { HomePage } from '@/pages/HomePage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { CvPage } from '@/pages/CvPage';
import { LegalDocumentPage } from '@/pages/LegalDocumentPage';
import { BlogPage } from '@/pages/BlogPage';
import { BlogPostPage } from '@/pages/BlogPostPage';

export function PortfolioApp() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FFFFFF] text-[#0F1115]">
      <SeoHeadManager />
      <Navbar />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />
          <Route path="/cv" element={<CvPage />} />
          <Route
            path="/privacy-policy"
            element={<LegalDocumentPage fixedSlug="privacy-policy" />}
          />
          <Route
            path="/terms-and-conditions"
            element={<LegalDocumentPage fixedSlug="terms-and-conditions" />}
          />
          <Route
            path="/information-sharing"
            element={<LegalDocumentPage fixedSlug="information-sharing" />}
          />
          <Route path="/policies/:slug" element={<LegalDocumentPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <Footer />
      <GmailComposer />
      <PortfolioChatbot />
    </div>
  );
}

export default PortfolioApp;
