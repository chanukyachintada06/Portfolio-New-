import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, Mail, Menu, X } from 'lucide-react';
import { CMS_URL, isSafeExternalUrl } from '@/lib/supabase';
import { useComposer } from '@/context/ComposerContext';
import { usePortfolio } from '@/context/PortfolioContext';

interface PrimaryNavItem {
  label: string;
  to: string;
  active: boolean;
  sectionId?: string;
}

interface QuickJumpItem {
  label: string;
  sectionId: string;
}

export function Navbar() {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const { openComposer } = useComposer();
  const { isSectionVisible, getSection } = usePortfolio();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const exploreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 48);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const showProjects = isSectionVisible('projects');
  const showBlog = isSectionVisible('blog');
  const showCv = isSectionVisible('cv');
  const showContact = isSectionVisible('contact');
  const showMail = isSectionVisible('in_site_mail');
  const hasExternalCms = isSafeExternalUrl(CMS_URL);

  useEffect(() => {
    setMobileOpen(false);
    setExploreOpen(false);
  }, [pathname, hash]);

  useEffect(() => {
    if (!exploreOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (exploreRef.current && !exploreRef.current.contains(e.target as Node)) {
        setExploreOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExploreOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exploreOpen]);

  const navigateToSection = (sectionId: string, e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    setMobileOpen(false);
    setExploreOpen(false);
    if (pathname !== '/') {
      navigate(`/#${sectionId}`);
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const primaryItems: PrimaryNavItem[] = [
    {
      label: 'Home',
      to: '/',
      active: pathname === '/' && hash !== '#contact',
    },
    ...(showProjects
      ? [
          {
            label: 'Projects',
            to: '/projects',
            active: pathname === '/projects',
          },
        ]
      : []),
    ...(showBlog
      ? [
          {
            label: 'Blog',
            to: '/blog',
            active: pathname === '/blog' || pathname.startsWith('/blog/'),
          },
        ]
      : []),
    ...(showCv
      ? [
          {
            label: 'CV',
            to: '/cv',
            active: pathname === '/cv',
          },
        ]
      : []),
    ...(showContact
      ? [
          {
            label: 'Contact',
            to: '/#contact',
            active: pathname === '/' && hash === '#contact',
            sectionId: 'contact',
          },
        ]
      : []),
  ];

  const quickJumpItems: QuickJumpItem[] = [
    ...(isSectionVisible('about')
      ? [
          { label: getSection('about').title || 'Engineering Philosophy', sectionId: 'about' },
          { label: 'Experience', sectionId: 'experience' },
        ]
      : []),
    ...(isSectionVisible('projects')
      ? [{ label: getSection('projects').title || 'Featured Projects', sectionId: 'projects' }]
      : []),
    ...(isSectionVisible('skills')
      ? [{ label: getSection('skills').title || 'Skills & Stack', sectionId: 'skills' }]
      : []),
    ...(isSectionVisible('achievements')
      ? [{ label: getSection('achievements').title || 'Achievements', sectionId: 'achievements' }]
      : []),
    ...(isSectionVisible('publications')
      ? [{ label: getSection('publications').title || 'Publications', sectionId: 'publications' }]
      : []),
    ...(isSectionVisible('certifications')
      ? [{ label: getSection('certifications').title || 'Certifications', sectionId: 'certifications' }]
      : []),
    ...(isSectionVisible('blog')
      ? [{ label: getSection('blog').title || 'Blog & Notes', sectionId: 'blog' }]
      : []),
    ...(showContact ? [{ label: 'Direct Inquiry', sectionId: 'contact' }] : []),
  ];

  const pillClass = (active: boolean) =>
    `inline-flex items-center whitespace-nowrap shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-engineered focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
      active
        ? 'border-[#2563EB]/35 bg-[#2563EB]/[0.08] text-[#2563EB]'
        : 'border-black/10 bg-[#F8F9FA] text-[#4B5563] hover:border-black/25 hover:bg-white hover:text-[#0F1115]'
    }`;

  return (
    <header
      className={`no-print sticky top-0 z-40 border-b transition-all duration-300 ${
        isScrolled
          ? 'border-black/15 bg-white/95 shadow-[0_8px_24px_rgba(15,17,21,0.06)] backdrop-blur-xl'
          : 'border-black/10 bg-white/85 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left Zone: Pill Navigation on Desktop / Menu Toggle on Mobile */}
        <div className="flex items-center justify-self-start">
          <nav
            className="hidden lg:flex items-center gap-2"
            aria-label="Main navigation"
          >
            {primaryItems.map((item) =>
              item.sectionId ? (
                <a
                  key={item.label}
                  href={item.to}
                  onClick={(e) => navigateToSection(item.sectionId!, e)}
                  className={pillClass(item.active)}
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.to}
                  className={pillClass(item.active)}
                >
                  {item.label}
                </Link>
              )
            )}
          </nav>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-[#F8F9FA] text-[#0F1115] transition-engineered hover:border-black/25 hover:bg-white lg:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Center Zone: Scroll-Reactive Morphing Brand Mark */}
        <Link
          to="/"
          aria-label="Chanukya Chintada — Home"
          className="group relative inline-flex h-8 items-center justify-center justify-self-center overflow-hidden px-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
        >
          <span
            aria-hidden="true"
            className={`whitespace-nowrap text-center text-xs font-bold uppercase tracking-[0.2em] text-[#0F1115] transition-all duration-300 ease-out group-hover:text-[#2563EB] sm:text-sm sm:tracking-[0.24em] ${
              isScrolled
                ? 'pointer-events-none -translate-y-1 scale-95 opacity-0'
                : 'translate-y-0 scale-100 opacity-100'
            }`}
          >
            CHANUKYA CHINTADA
          </span>
          <span
            aria-hidden="true"
            className={`absolute inset-0 inline-flex items-center justify-center bg-transparent transition-all duration-300 ease-out ${
              isScrolled
                ? 'translate-y-0 scale-100 opacity-100'
                : 'pointer-events-none translate-y-1 scale-90 opacity-0'
            }`}
          >
            <span className="bg-transparent text-lg font-extrabold tracking-tighter text-[#0A0B0E] transition-colors duration-200 group-hover:text-[#2563EB]">
              CC
            </span>
          </span>
        </Link>

        {/* Right Zone: Quick Jump Dropdown + Compose Mail Pill */}
        <div className="flex items-center justify-self-end gap-2">
          {quickJumpItems.length > 0 && (
            <div ref={exploreRef} className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => setExploreOpen((prev) => !prev)}
                aria-expanded={exploreOpen}
                aria-haspopup="menu"
                className={`${pillClass(exploreOpen)} gap-1.5`}
              >
                <span>Explore</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#525866] transition-transform duration-200 ${
                    exploreOpen ? 'rotate-180 text-[#2563EB]' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {exploreOpen && (
                <div
                  role="menu"
                  aria-label="Quick section navigation"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-black/10 bg-white p-1.5 shadow-xl"
                >
                  <div className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-[#525866]">
                    Jump to section
                  </div>
                  {quickJumpItems.map((jump) => (
                    <a
                      key={jump.sectionId}
                      role="menuitem"
                      href={`/#${jump.sectionId}`}
                      onClick={(e) => navigateToSection(jump.sectionId, e)}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[#374151] transition-engineered hover:bg-[#F8F9FA] hover:text-[#2563EB]"
                    >
                      <span className="truncate">{jump.label}</span>
                      <span className="font-mono text-[10px] text-[#9CA3AF]">#</span>
                    </a>
                  ))}
                  {hasExternalCms && (
                    <a
                      role="menuitem"
                      href={CMS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setExploreOpen(false)}
                      className="mt-1 flex items-center justify-between border-t border-black/10 px-3 pt-2.5 pb-2 text-xs text-[#525866] transition-engineered hover:text-[#2563EB]"
                    >
                      <span>Admin CMS</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {showMail && (
            <button
              type="button"
              onClick={() => openComposer()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-[#0F1115] bg-[#0F1115] px-4 py-1.5 text-xs font-semibold text-white transition-engineered hover:border-[#2563EB] hover:bg-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              aria-label="Compose Mail"
            >
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Compose Mail</span>
              <span className="sm:hidden">Mail</span>
            </button>
          )}
        </div>
      </div>

      {/* Responsive Collapsible Drawer (Tablet & Mobile) */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-black/10 bg-[#F8F9FA] px-4 py-4 lg:hidden"
        >
          <div className="mx-auto max-w-6xl space-y-4">
            <div className="flex flex-wrap gap-2">
              {primaryItems.map((item) =>
                item.sectionId ? (
                  <a
                    key={item.label}
                    href={item.to}
                    onClick={(e) => navigateToSection(item.sectionId!, e)}
                    className={pillClass(item.active)}
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={pillClass(item.active)}
                  >
                    {item.label}
                  </Link>
                )
              )}
            </div>

            {quickJumpItems.length > 0 && (
              <div className="border-t border-black/10 pt-3">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[#525866]">
                  Explore Sections
                </p>
                <div className="flex flex-wrap gap-2">
                  {quickJumpItems.map((jump) => (
                    <a
                      key={jump.sectionId}
                      href={`/#${jump.sectionId}`}
                      onClick={(e) => navigateToSection(jump.sectionId, e)}
                      className="rounded-full border border-black/10 bg-white px-3 py-1 text-xs text-[#4B5563] transition-engineered hover:border-[#2563EB]/40 hover:text-[#2563EB]"
                    >
                      {jump.label}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {hasExternalCms && (
              <div className="border-t border-black/10 pt-3">
                <a
                  href={CMS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#525866] hover:text-[#2563EB]"
                >
                  <span>Admin CMS</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
