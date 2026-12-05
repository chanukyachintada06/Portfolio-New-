import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, FileText, FolderGit2, Mail } from 'lucide-react';
import {
  CMS_URL,
  DEFAULT_LEGAL_DOCUMENTS,
  isSafeExternalUrl,
  isSafeHttpsUrl,
  supabase,
  type LegalDocument,
} from '@/lib/supabase';
import { useComposer } from '@/context/ComposerContext';
import { usePortfolio } from '@/context/PortfolioContext';

interface AccordionItem {
  id: string;
  label: string;
  summary?: string | null;
  links: Array<{
    label: string;
    to?: string;
    sectionId?: string;
    onClick?: () => void;
  }>;
}

export function Footer() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { openComposer } = useComposer();
  const { isSectionVisible, getSection } = usePortfolio();
  const [openRowId, setOpenRowId] = useState<string | null>(null);
  const [legalDocs, setLegalDocs] = useState<Pick<LegalDocument, 'slug' | 'title'>[]>(
    () => DEFAULT_LEGAL_DOCUMENTS.map((d) => ({ slug: d.slug, title: d.title }))
  );

  useEffect(() => {
    let active = true;
    supabase
      .from('legal_documents')
      .select('slug, title')
      .eq('is_published', true)
      .order('slug', { ascending: true })
      .then(({ data, error }) => {
        if (!active || error || !Array.isArray(data) || data.length === 0) return;
        setLegalDocs(data as Pick<LegalDocument, 'slug' | 'title'>[]);
      });
    return () => {
      active = false;
    };
  }, []);

  const legalLinks = legalDocs.map((doc) => ({
    label: doc.title,
    to:
      doc.slug === 'privacy-policy' ||
      doc.slug === 'terms-and-conditions' ||
      doc.slug === 'information-sharing'
        ? `/${doc.slug}`
        : `/policies/${doc.slug}`,
  }));

  const year = new Date().getFullYear();
  const hasExternalCms = isSafeExternalUrl(CMS_URL);

  const showProjects = isSectionVisible('projects');
  const showBlog = isSectionVisible('blog');
  const showSkills = isSectionVisible('skills');
  const showAbout = isSectionVisible('about');
  const showAchievements = isSectionVisible('achievements');
  const showPublications = isSectionVisible('publications');
  const showCertifications = isSectionVisible('certifications');
  const showCv = isSectionVisible('cv');
  const showContact = isSectionVisible('contact');
  const showMail = isSectionVisible('in_site_mail');

  const aboutSec = getSection('about');
  const heroSec = getSection('hero');
  const projectsSec = getSection('projects');
  const blogSec = getSection('blog');
  const skillsSec = getSection('skills');
  const cvSec = getSection('cv');

  const missionCopy =
    aboutSec.description?.trim() ||
    heroSec.description?.trim() ||
    'Focused on security engineering, fault-tolerant distributed backends, and deterministic systems built for clarity and resilience at scale.';

  const navigateToSection = (sectionId: string, e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (pathname !== '/') {
      navigate(`/#${sectionId}`);
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const toggleRow = (id: string) => {
    setOpenRowId((prev) => (prev === id ? null : id));
  };

  const githubUrl = (import.meta.env.VITE_GITHUB_URL || '').trim();
  const linkedinUrl = (import.meta.env.VITE_LINKEDIN_URL || '').trim();
  const orcidUrl = (import.meta.env.VITE_ORCID_URL || '').trim();
  const xUrl = (import.meta.env.VITE_X_URL || '').trim();

  const accordionItems: AccordionItem[] = [
    ...(showProjects
      ? [
          {
            id: 'projects',
            label: 'Projects',
            summary:
              projectsSec.description ||
              'Production architectures, security tooling, and full-stack systems.',
            links: [
              { label: 'All Projects', to: '/projects' },
              { label: 'Featured Systems', sectionId: 'projects' },
            ],
          },
        ]
      : []),
    ...(showBlog
      ? [
          {
            id: 'blog',
            label: 'Blog & Notes',
            summary:
              blogSec.description ||
              'Deep dives into cybersecurity, defensive engineering, and systems architecture.',
            links: [{ label: 'All Articles', to: '/blog' }],
          },
        ]
      : []),
    ...(showSkills
      ? [
          {
            id: 'skills',
            label: 'Skills & Stack',
            summary:
              skillsSec.description ||
              'Cybersecurity tooling, network diagnostics, backend systems, and Linux infrastructure.',
            links: [{ label: 'Interactive Capability Matrix', sectionId: 'skills' }],
          },
        ]
      : []),
    ...(showAchievements || showPublications || showCertifications
      ? [
          {
            id: 'achievements',
            label: 'Achievements & Publications',
            summary:
              'Technical milestones, published engineering notes, and verified industry credentials.',
            links: [
              ...(showAchievements
                ? [{ label: 'Achievements', sectionId: 'achievements' }]
                : []),
              ...(showPublications
                ? [{ label: 'Publications & Research', sectionId: 'publications' }]
                : []),
              ...(showCertifications
                ? [{ label: 'Certifications', sectionId: 'certifications' }]
                : []),
            ],
          },
        ]
      : []),
    ...(showAbout
      ? [
          {
            id: 'experience',
            label: 'Experience',
            summary:
              aboutSec.subtitle ||
              'Systems architecture, security engineering, and full-stack product delivery.',
            links: [
              { label: 'Career Timeline', sectionId: 'experience' },
              { label: 'Engineering Philosophy', sectionId: 'about' },
            ],
          },
        ]
      : []),
    ...(showCv
      ? [
          {
            id: 'cv',
            label: 'Curriculum Vitae',
            summary:
              cvSec.description ||
              'Privacy-scrubbed web edition and view-only PDF dossier.',
            links: [{ label: 'Open Curriculum Vitae', to: '/cv' }],
          },
        ]
      : []),
    ...(showContact || showMail
      ? [
          {
            id: 'contact',
            label: 'Contact & Compose Mail',
            summary:
              'Reach out with engineering briefs, architecture reviews, or role inquiries.',
            links: [
              ...(showContact
                ? [{ label: 'Direct Inquiry Form', sectionId: 'contact' }]
                : []),
              ...(showMail
                ? [{ label: 'Compose Mail', onClick: () => openComposer() }]
                : []),
            ],
          },
        ]
      : []),
    ...(legalLinks.length > 0
      ? [
          {
            id: 'legal',
            label: 'Legal & Policies',
            summary:
              'Privacy disclosures, inquiry handling standards, and terms governing this site.',
            links: legalLinks,
          },
        ]
      : []),
  ];

  const socialIconClass =
    'text-[#9CA3AF] transition-engineered hover:text-[#60A5FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]';

  return (
    <footer className="no-print border-t border-white/10 bg-[#0A0B0E] text-[#F4F5F7]">
      <div className="mx-auto max-w-6xl px-4 pt-14 pb-10 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[200px_minmax(0,1fr)_270px] lg:gap-16">
          {/* Left Column: Wordmark (Top) + Copyright & Monochrome Icons (Bottom-Pinned) */}
          <div className="flex flex-col justify-between gap-10">
            <div>
              <Link
                to="/"
                className="inline-block text-sm font-bold uppercase tracking-[0.2em] text-[#F4F5F7] transition-engineered hover:text-[#60A5FA]"
              >
                CHANUKYA CHINTADA
              </Link>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-[#9CA3AF]">© {year} Chanukya Chintada</p>

              <div className="flex items-center gap-4" aria-label="Profile links">
                {isSafeHttpsUrl(githubUrl) && (
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="GitHub"
                    className={socialIconClass}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                    </svg>
                  </a>
                )}

                {isSafeHttpsUrl(linkedinUrl) && (
                  <a
                    href={linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="LinkedIn"
                    className={socialIconClass}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                    </svg>
                  </a>
                )}

                {isSafeHttpsUrl(orcidUrl) && (
                  <a
                    href={orcidUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="ORCID"
                    className={socialIconClass}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM8.2 7.2a.95.95 0 1 1 0 1.9.95.95 0 0 1 0-1.9zM7.4 10.3h1.6v6.5H7.4v-6.5zm3.3 0h2.9c2.5 0 4 1.4 4 3.25s-1.5 3.25-4 3.25h-2.9v-6.5zm1.6 1.35v3.8h1.3c1.6 0 2.4-.75 2.4-1.9s-.8-1.9-2.4-1.9h-1.3z" />
                    </svg>
                  </a>
                )}

                {isSafeHttpsUrl(xUrl) && (
                  <a
                    href={xUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="X"
                    className={socialIconClass}
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                  </a>
                )}

                {showMail && (
                  <button
                    type="button"
                    onClick={() => openComposer()}
                    aria-label="Compose Mail"
                    title="Compose Mail"
                    className={socialIconClass}
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}

                {showProjects && (
                  <Link
                    to="/projects"
                    aria-label="Projects"
                    title="Projects"
                    className={socialIconClass}
                  >
                    <FolderGit2 className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}

                {showCv && (
                  <Link
                    to="/cv"
                    aria-label="Curriculum Vitae"
                    title="Curriculum Vitae"
                    className={socialIconClass}
                  >
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Center Column: Interactive Expandable Accordion Rows */}
          <div className="border-t border-white/10">
            {accordionItems.map((row) => {
              const isOpen = openRowId === row.id;
              return (
                <div key={row.id} className="border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => toggleRow(row.id)}
                    aria-expanded={isOpen}
                    aria-controls={`footer-panel-${row.id}`}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-medium text-[#D1D5DB] transition-engineered hover:text-[#F4F5F7]"
                  >
                    <span>{row.label}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#9CA3AF] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#60A5FA]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div
                      id={`footer-panel-${row.id}`}
                      className="pb-5 pr-6 text-xs text-[#9CA3AF]"
                    >
                      {row.summary && (
                        <p className="mb-3 leading-relaxed text-[#9CA3AF]">
                          {row.summary}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-x-5 gap-y-2">
                        {row.links.map((link) =>
                          link.onClick ? (
                            <button
                              key={link.label}
                              type="button"
                              onClick={link.onClick}
                              className="inline-flex items-center gap-1 font-medium text-[#F4F5F7] transition-engineered hover:text-[#60A5FA]"
                            >
                              <span>{link.label}</span>
                              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                            </button>
                          ) : link.sectionId ? (
                            <a
                              key={link.label}
                              href={`/#${link.sectionId}`}
                              onClick={(e) => navigateToSection(link.sectionId!, e)}
                              className="inline-flex items-center gap-1 font-medium text-[#F4F5F7] transition-engineered hover:text-[#60A5FA]"
                            >
                              <span>{link.label}</span>
                              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                            </a>
                          ) : (
                            <Link
                              key={link.label}
                              to={link.to || '/'}
                              className="inline-flex items-center gap-1 font-medium text-[#F4F5F7] transition-engineered hover:text-[#60A5FA]"
                            >
                              <span>{link.label}</span>
                              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Column: Focus / Mission + Quick Links */}
          <div className="space-y-8">
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold text-[#F4F5F7]">Focus &amp; Mission</h2>
              <p className="line-clamp-4 text-xs leading-relaxed text-[#9CA3AF]">
                {missionCopy}
              </p>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold text-[#F4F5F7]">Quick Links</h2>
              <ul className="space-y-2 text-xs">
                {showMail && (
                  <li>
                    <button
                      type="button"
                      onClick={() => openComposer()}
                      className="inline-flex items-center gap-1.5 text-[#D1D5DB] transition-engineered hover:text-[#60A5FA]"
                    >
                      <span>Compose Mail</span>
                      <ArrowUpRight className="h-3 w-3 text-[#9CA3AF]" aria-hidden="true" />
                    </button>
                  </li>
                )}
                {showCv && (
                  <li>
                    <Link
                      to="/cv"
                      className="inline-flex items-center gap-1.5 text-[#D1D5DB] transition-engineered hover:text-[#60A5FA]"
                    >
                      <span>Curriculum Vitae</span>
                      <ArrowUpRight className="h-3 w-3 text-[#9CA3AF]" aria-hidden="true" />
                    </Link>
                  </li>
                )}
                {showProjects && (
                  <li>
                    <Link
                      to="/projects"
                      className="inline-flex items-center gap-1.5 text-[#D1D5DB] transition-engineered hover:text-[#60A5FA]"
                    >
                      <span>Projects</span>
                      <ArrowUpRight className="h-3 w-3 text-[#9CA3AF]" aria-hidden="true" />
                    </Link>
                  </li>
                )}
                {hasExternalCms && (
                  <li>
                    <a
                      href={CMS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[#9CA3AF] transition-engineered hover:text-[#60A5FA]"
                    >
                      <span>Admin CMS</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </li>
                )}
              </ul>
            </div>

            {legalLinks.length > 0 && (
              <div className="space-y-2 border-t border-white/10 pt-5">
                <h2 className="text-xs font-semibold text-[#F4F5F7]">Legal</h2>
                <ul className="space-y-1.5 text-xs">
                  {legalLinks.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className="inline-flex items-center gap-1.5 text-[#9CA3AF] transition-engineered hover:text-[#60A5FA]"
                      >
                        <span>{item.label}</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Oversized Full-Width Display Wordmark anchored at the footer base */}
        <div className="mt-14 overflow-hidden border-t border-white/10 pt-8 select-none">
          <p
            aria-hidden="true"
            className="w-full text-center font-extrabold uppercase tracking-[-0.04em] text-white/[0.11] transition-colors duration-500 hover:text-white/[0.2]"
            style={{
              fontSize: 'clamp(2rem, 8.2vw, 6.75rem)',
              lineHeight: 0.92,
            }}
          >
            CHANUKYA CHINTADA
          </p>
        </div>
      </div>
    </footer>
  );
}
