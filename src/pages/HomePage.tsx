import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Headphones,
  Mail,
  Pause,
  Play,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CMS_URL,
  countWords,
  formatExperiencePeriod,
  isSafeExternalUrl,
  isSafeHttpsUrl,
  mapBlogPostRow,
  mapExperienceRow,
  mapProjectRow,
  mapSkillRow,
  normalizeTechStack,
  submitPortfolioMessage,
  supabase,
  type Achievement,
  type BlogPost,
  type Certification,
  type ExperienceItem,
  type Project,
  type SiteSection,
  type SiteSectionKey,
  type Skill,
} from '@/lib/supabase';
import { useComposer } from '@/context/ComposerContext';
import { usePortfolio } from '@/context/PortfolioContext';
import { ProjectCard } from '@/components/ProjectCard';
import { ProjectModal } from '@/components/ProjectModal';
import { MediaViewerModal, type MediaViewerItem } from '@/components/MediaViewerModal';
import { getHeroMediaKind, isMaskedMediaUrl, toMaskedMediaUrl } from '@/utils/mediaUrl';
import { isBlogPostPubliclyVisible } from '@/utils/blogContent';
import defaultHeroImage from '@/assets/images/hero_systems_architecture_1795975759682.jpg';
import {
  ProjectCardSkeleton,
  SkillsSkeleton,
  TimelineSkeleton,
} from '@/components/Skeletons';
import { PolicyConsentAndTurnstile } from '@/components/PolicyConsentAndTurnstile';
import {
  CursorGlowCard,
  ParticleFlowCanvas,
  RevealBlock,
} from '@/components/MotionPrimitives';

function resolveSectionBadge(sec: SiteSection, fallbackText: string) {
  const text =
    sec.badge_text === undefined || sec.badge_text === null
      ? fallbackText
      : sec.badge_text.trim();
  return {
    text,
    visible: sec.badge_visible !== false && Boolean(text),
  };
}

const DEFAULT_HERO_BADGE_TEXT = 'Available for Staff & Principal Systems Roles';
const CONTACT_MAX_WORDS = 400;

export function HomePage() {
  const { hash } = useLocation();
  const { openComposer, pushToast } = useComposer();
  const { sections, revision, getSection, isSectionVisible, isDescriptionVisible } =
    usePortfolio();

  const [featuredProjects, setFeaturedProjects] = useState<Project[]>([]);
  const [allVisibleProjects, setAllVisibleProjects] = useState<Project[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [experience, setExperience] = useState<ExperienceItem[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [legacyCertifications, setLegacyCertifications] = useState<Certification[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);

  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingSkills, setLoadingSkills] = useState(true);
  const [loadingTimeline, setLoadingTimeline] = useState(true);
  const [loadingBlog, setLoadingBlog] = useState(true);
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [activeMedia, setActiveMedia] = useState<MediaViewerItem | null>(null);
  const [heroVideoMuted, setHeroVideoMuted] = useState(true);
  const [heroVideoPaused, setHeroVideoPaused] = useState(false);

  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const projectsStripRef = useRef<HTMLDivElement | null>(null);
  const certsStripRef = useRef<HTMLDivElement | null>(null);

  // Contact form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  const handleTurnstileVerify = useCallback((token: string | null) => {
    setTurnstileToken(token);
  }, []);

  useEffect(() => {
    if (!hash) return;
    const targetId = hash.replace(/^#/, '');
    if (!targetId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [hash]);

  useEffect(() => {
    let active = true;

    async function loadHomeData() {
      setLoadingProjects(true);
      const { data: projData, error: projErr } = await supabase
        .from('projects')
        .select('*');

      if (active) {
        if (!projErr && Array.isArray(projData)) {
          const mapped = projData
            .map((r) => mapProjectRow(r as Record<string, unknown>))
            .filter((p) => p.is_visible)
            .sort((a, b) => a.display_order - b.display_order);

          setAllVisibleProjects(mapped);
          const featured = mapped.filter((p) => p.is_featured);
          setFeaturedProjects((featured.length > 0 ? featured : mapped).slice(0, 3));
        }
        setLoadingProjects(false);
      }

      setLoadingSkills(true);
      const { data: skillData, error: skillErr } = await supabase
        .from('skills')
        .select('*');

      if (active) {
        if (!skillErr && Array.isArray(skillData)) {
          const mappedSkills = skillData
            .map((r) => mapSkillRow(r as Record<string, unknown>))
            .filter((s) => s.is_visible)
            .sort((a, b) => a.display_order - b.display_order);
          setSkills(mappedSkills);
        }
        setLoadingSkills(false);
      }

      setLoadingTimeline(true);
      const [expRes, achRes, certRes] = await Promise.all([
        supabase.from('experience').select('*'),
        supabase.from('achievements').select('*'),
        supabase.from('certifications').select('*'),
      ]);

      if (active) {
        if (!expRes.error && Array.isArray(expRes.data)) {
          const mappedExp = expRes.data
            .map((row) => mapExperienceRow(row as Record<string, unknown>))
            .filter((item) => item.is_visible)
            .sort((a, b) => a.display_order - b.display_order);
          setExperience(mappedExp);
        }

        if (!achRes.error && Array.isArray(achRes.data)) {
          const mappedAch = (achRes.data as Achievement[])
            .filter((item) => item.is_visible !== false)
            .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
          setAchievements(mappedAch);
        }

        if (!certRes.error && Array.isArray(certRes.data)) {
          const mappedCert = (certRes.data as Certification[])
            .filter((item) => item.is_visible !== false)
            .sort(
              (a, b) =>
                (a.display_order ?? a.sort_order ?? 0) -
                (b.display_order ?? b.sort_order ?? 0)
            );
          setLegacyCertifications(mappedCert);
        }

        setLoadingTimeline(false);
      }

      setLoadingBlog(true);
      try {
        await supabase.rpc('publish_due_scheduled_blog_posts');
      } catch {
        // Best-effort sync; public query also enforces scheduled_for <= now()
      }
      const { data: blogData, error: blogErr } = await supabase
        .from('blog_posts')
        .select('*')
        .eq('is_hidden', false);

      if (active) {
        if (!blogErr && Array.isArray(blogData)) {
          const nowMs = Date.now();
          const latestPosts = blogData
            .map((row) => mapBlogPostRow(row as Record<string, unknown>))
            .filter((post) => isBlogPostPubliclyVisible(post, nowMs))
            .sort((a, b) => {
              const aTime = new Date(
                a.published_at || a.scheduled_for || a.created_at || 0
              ).getTime();
              const bTime = new Date(
                b.published_at || b.scheduled_for || b.created_at || 0
              ).getTime();
              return bTime - aTime;
            })
            .slice(0, 3);
          setBlogPosts(latestPosts);
        }
        setLoadingBlog(false);
      }
    }

    loadHomeData();
    return () => {
      active = false;
    };
  }, [revision]);

  const groupedSkills = useMemo(() => {
    const groups = new Map<string, Skill[]>();
    for (const skill of skills) {
      const cat = skill.category?.trim() || 'Core Engineering';
      const existing = groups.get(cat) || [];
      existing.push(skill);
      groups.set(cat, existing);
    }
    return Array.from(groups.entries());
  }, [skills]);

  const projectMatchesSkill = useCallback(
    (project: Project, skillName: string | null) => {
      if (!skillName) return false;
      const needle = skillName.toLowerCase();
      const stack = normalizeTechStack(project.tech_stack).map((t) => t.toLowerCase());
      return (
        stack.some((item) => item.includes(needle) || needle.includes(item)) ||
        project.title.toLowerCase().includes(needle) ||
        project.short_description.toLowerCase().includes(needle) ||
        (project.full_description || '').toLowerCase().includes(needle)
      );
    },
    []
  );

  const displayedProjects = useMemo(() => {
    const pool = allVisibleProjects.length > 0 ? allVisibleProjects : featuredProjects;
    if (!selectedSkill) {
      return [...pool].sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
    }
    const matches = pool.filter((p) => projectMatchesSkill(p, selectedSkill));
    return matches.length > 0 ? matches : featuredProjects;
  }, [selectedSkill, featuredProjects, allVisibleProjects, projectMatchesSkill]);

  const matchingCount = useMemo(() => {
    if (!selectedSkill) return 0;
    const pool = allVisibleProjects.length > 0 ? allVisibleProjects : featuredProjects;
    return pool.filter((p) => projectMatchesSkill(p, selectedSkill)).length;
  }, [selectedSkill, allVisibleProjects, featuredProjects, projectMatchesSkill]);

  const achievementItems = useMemo(
    () => achievements.filter((a) => a.category === 'achievement'),
    [achievements]
  );

  const publicationItems = useMemo(
    () => achievements.filter((a) => a.category === 'publication'),
    [achievements]
  );

  const certificationItems = useMemo(() => {
    const fromAchievements = achievements.filter((a) => a.category === 'certification');
    if (fromAchievements.length > 0) return fromAchievements;
    return legacyCertifications.map((cert) => ({
      id: cert.id,
      category: 'certification' as const,
      title: cert.title,
      issuer: cert.issuer,
      date_label: cert.issued_date || null,
      description:
        cert.description ||
        (cert.credential_id ? `Credential ID: ${cert.credential_id}` : null),
      credential_url: cert.credential_url || null,
      is_visible: cert.is_visible ?? true,
      description_visible: cert.description_visible ?? true,
      display_order: cert.display_order ?? cert.sort_order ?? 0,
    }));
  }, [achievements, legacyCertifications]);

  const contactWordCount = useMemo(() => countWords(description), [description]);

  const scrollStrip = (
    stripRef: React.RefObject<HTMLDivElement | null>,
    direction: -1 | 1
  ) => {
    const el = stripRef.current;
    if (!el) return;
    const step = Math.max(300, Math.floor(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);

    if (honeypot.trim().length > 0) {
      console.warn('[ContactForm] Honeypot field was populated; skipping submission.');
      pushToast('success', 'Thank you. Your inquiry has been received.');
      return;
    }

    if (!name.trim()) {
      setContactError('Please enter your name.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setContactError('Please enter a valid email address.');
      return;
    }

    if (!subject.trim()) {
      setContactError('Please enter a subject.');
      return;
    }

    if (contactWordCount === 0) {
      setContactError('Please enter a brief description of your inquiry.');
      return;
    }

    if (contactWordCount > CONTACT_MAX_WORDS) {
      setContactError(`Description must stay within ${CONTACT_MAX_WORDS} words.`);
      return;
    }

    if (!acceptedPrivacy || !acceptedTerms) {
      setContactError('Please accept the Data Privacy Policy and Terms and Conditions.');
      return;
    }

    if (!turnstileToken) {
      setContactError('Please complete the verification check before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      await submitPortfolioMessage({
        channel: 'contact_form',
        source: 'contact_form',
        sender_name: name.trim(),
        sender_email: email.trim(),
        subject: subject.trim(),
        body_text: description.trim(),
        turnstile_token: turnstileToken,
        honeypot,
      });

      pushToast('success', 'Inquiry sent. Chanukya will respond shortly.');
      setName('');
      setEmail('');
      setSubject('');
      setDescription('');
      setAcceptedPrivacy(false);
      setAcceptedTerms(false);
      setTurnstileToken(null);
      setTurnstileReset((n) => n + 1);
    } catch (err) {
      console.error('[ContactForm] Submission failed:', err);
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to submit message right now. Please try again.';
      setContactError(msg);
      setTurnstileToken(null);
      setTurnstileReset((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const orderedHomeKeys: SiteSectionKey[] = useMemo(() => {
    const homeKeys = new Set<SiteSectionKey>([
      'hero',
      'about',
      'projects',
      'skills',
      'achievements',
      'publications',
      'certifications',
      'contact',
    ]);
    const base = [...sections]
      .filter((s) => homeKeys.has(s.section_key) && s.is_visible)
      .sort((a, b) => a.display_order - b.display_order)
      .map((s) => s.section_key);

    if (isSectionVisible('blog')) {
      const contactIdx = base.indexOf('contact');
      if (contactIdx >= 0) {
        base.splice(contactIdx, 0, 'blog');
      } else {
        base.push('blog');
      }
    }

    return base;
  }, [sections, isSectionVisible]);

  const renderSection = (key: SiteSectionKey) => {
    const sec = getSection(key);

    if (key === 'hero') {
      const showHeroMedia = sec.image_visible !== false;
      const maskedHeroUrl = toMaskedMediaUrl(sec.image_url);
      const validCustomHeroUrl =
        maskedHeroUrl &&
        (isMaskedMediaUrl(maskedHeroUrl) || isSafeHttpsUrl(maskedHeroUrl))
          ? maskedHeroUrl
          : '';
      const resolvedHeroUrl = validCustomHeroUrl || defaultHeroImage;
      const heroMediaKind = validCustomHeroUrl
        ? getHeroMediaKind(validCustomHeroUrl)
        : 'image';

      const toggleHeroVideoPlay = () => {
        const vid = heroVideoRef.current;
        if (!vid) return;
        if (vid.paused) {
          void vid.play();
          setHeroVideoPaused(false);
        } else {
          vid.pause();
          setHeroVideoPaused(true);
        }
      };

      const { text: heroBadgeText, visible: showHeroBadge } = resolveSectionBadge(
        sec,
        DEFAULT_HERO_BADGE_TEXT
      );

      return (
        <section key="hero" className="relative overflow-hidden bg-[#FFFFFF]">
          <ParticleFlowCanvas variant="light-dots" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 right-0 h-[420px] w-[520px] rounded-full opacity-45 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(37,99,235,0.14) 0%, rgba(234,88,12,0.06) 55%, transparent 75%)',
            }}
          />

          <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div
                className={`flex flex-col justify-between ${
                  showHeroMedia ? 'lg:col-span-7' : 'lg:col-span-12'
                }`}
              >
                <div>
                  {showHeroBadge && (
                    <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#2563EB]/20 bg-[#2563EB]/[0.06] px-3.5 py-1 font-mono text-xs font-medium text-[#2563EB]">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{heroBadgeText}</span>
                    </div>
                  )}

                  <h1
                    className="font-bold tracking-[-0.035em] text-[#0F1115]"
                    style={{
                      fontSize: 'clamp(2.5rem, 4.9vw, 4.25rem)',
                      lineHeight: 1.05,
                      textWrap: 'balance',
                    }}
                  >
                    {sec.title || 'Chanukya Chintada'}
                  </h1>

                  {sec.subtitle && (
                    <p className="mt-4 text-lg font-medium text-[#374151] sm:text-xl">
                      {sec.subtitle}
                    </p>
                  )}

                  {sec.description_visible && sec.description && (
                    <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#525866]">
                      {sec.description}
                    </p>
                  )}
                </div>

                <div className="mt-9 flex flex-wrap items-center gap-3">
                  {isSectionVisible('projects') && (
                    <Link
                      to="/projects"
                      className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#0F1115] px-6 py-3 text-sm font-semibold text-white transition-engineered hover:-translate-y-0.5 hover:bg-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                    >
                      <span>Explore Projects</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}

                  {isSectionVisible('in_site_mail') && (
                    <button
                      type="button"
                      onClick={() => openComposer()}
                      className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-black/15 bg-white px-5 py-3 text-sm font-semibold text-[#0F1115] transition-engineered hover:-translate-y-0.5 hover:border-[#2563EB] hover:text-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                    >
                      <Mail className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                      <span>Compose Mail</span>
                    </button>
                  )}

                  {isSectionVisible('cv') && (
                    <Link
                      to="/cv"
                      className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-black/10 bg-[#F8F9FA] px-5 py-3 text-sm font-medium text-[#374151] transition-engineered hover:border-black/25 hover:bg-white hover:text-[#0F1115]"
                    >
                      <FileText className="h-4 w-4 text-[#525866]" aria-hidden="true" />
                      <span>Read CV</span>
                    </Link>
                  )}
                </div>
              </div>

              {showHeroMedia && (
                <div className="lg:col-span-5">
                  {heroMediaKind === 'video' ? (
                    <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded-2xl border border-black/10 bg-[#0A0B0E] shadow-[0_24px_60px_rgba(15,17,21,0.14)]">
                      <video
                        ref={heroVideoRef}
                        src={resolvedHeroUrl}
                        autoPlay
                        loop
                        muted={heroVideoMuted}
                        playsInline
                        controlsList="nodownload nofullscreen noremoteplayback"
                        disablePictureInPicture
                        onContextMenu={(e) => e.preventDefault()}
                        className="block h-auto max-h-[460px] w-auto max-w-full select-none object-contain"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0B0E]/80 via-transparent to-transparent" />
                      <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-[#D1D5DB]">
                          {sec.subtitle || 'Systems Architecture'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={toggleHeroVideoPlay}
                            aria-label={heroVideoPaused ? 'Play hero video' : 'Pause hero video'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-[#0A0B0E]/80 text-white backdrop-blur-sm transition-engineered hover:border-[#60A5FA] hover:text-[#60A5FA]"
                          >
                            {heroVideoPaused ? (
                              <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setHeroVideoMuted((m) => !m)}
                            aria-label={heroVideoMuted ? 'Unmute hero video' : 'Mute hero video'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-[#0A0B0E]/80 text-white backdrop-blur-sm transition-engineered hover:border-[#60A5FA] hover:text-[#60A5FA]"
                          >
                            {heroVideoMuted ? (
                              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : heroMediaKind === 'audio' ? (
                    <div className="dark-showcase-card flex min-h-[260px] flex-col justify-between rounded-2xl p-6 text-[#F4F5F7] shadow-[0_24px_60px_rgba(15,17,21,0.14)]">
                      <div className="space-y-2">
                        <div className="inline-flex items-center gap-2 rounded-full border border-[#60A5FA]/30 bg-[#3B82F6]/15 px-3 py-1 font-mono text-[11px] text-[#93C5FD]">
                          <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Audio Introduction</span>
                        </div>
                        <h2 className="text-lg font-semibold tracking-tight text-[#F4F5F7]">
                          {sec.title || 'Chanukya Chintada'}
                        </h2>
                        {sec.subtitle && (
                          <p className="font-mono text-xs text-[#9CA3AF]">{sec.subtitle}</p>
                        )}
                      </div>

                      <div className="mt-6 rounded-xl border border-white/10 bg-[#0A0B0E] p-3">
                        <audio
                          src={resolvedHeroUrl}
                          controls
                          controlsList="nodownload"
                          onContextMenu={(e) => e.preventDefault()}
                          className="w-full [color-scheme:dark]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded-2xl border border-black/10 bg-[#0A0B0E] shadow-[0_24px_60px_rgba(15,17,21,0.14)]">
                      <img
                        src={resolvedHeroUrl}
                        alt={
                          validCustomHeroUrl
                            ? `${sec.title || 'Chanukya Chintada'} visual`
                            : 'Anodized black server chassis and optical prism on matte slate'
                        }
                        draggable={false}
                        onContextMenu={(e) => e.preventDefault()}
                        referrerPolicy="no-referrer"
                        className="block h-auto max-h-[460px] w-auto max-w-full select-none object-contain"
                      />
                      {!validCustomHeroUrl && (
                        <>
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0B0E]/85 via-transparent to-transparent" />
                          <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-center justify-between font-mono text-[11px] text-[#E5E7EB]">
                            <span>Systems Architecture</span>
                            <span>Backend · Edge · UI</span>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }

    if (key === 'about') {
      const { text: aboutBadgeText, visible: showAboutBadge } =
        resolveSectionBadge(sec, 'Architecture & Background');

      return (
        <section
          key="about"
          id="about"
          className="scroll-mt-20 border-t border-black/10 bg-[#F8F9FA]"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <RevealBlock>
              <div className="grid gap-12 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  {showAboutBadge && (
                    <span className="mb-4 inline-flex items-center rounded-full border border-[#EA580C]/25 bg-[#EA580C]/[0.08] px-3 py-1 font-mono text-[11px] font-medium text-[#EA580C]">
                      {aboutBadgeText}
                    </span>
                  )}
                  <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#0F1115] sm:text-4xl">
                    {sec.title}
                  </h2>
                  {sec.subtitle && (
                    <p className="mt-2.5 font-mono text-xs font-medium text-[#2563EB]">
                      {sec.subtitle}
                    </p>
                  )}
                  {sec.description_visible && sec.description && (
                    <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#4B5563]">
                      {sec.description}
                    </p>
                  )}
                </div>

                <div id="experience" className="scroll-mt-20 lg:col-span-7">
                  <div className="flex items-center gap-2.5">
                    <Briefcase className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
                    <h3 className="text-lg font-semibold tracking-tight text-[#0F1115]">
                      Experience
                    </h3>
                  </div>

                  <div className="mt-6">
                    {loadingTimeline ? (
                      <TimelineSkeleton />
                    ) : experience.length === 0 ? (
                      <div className="editorial-card rounded-2xl p-6 text-sm text-[#525866]">
                        No experience entries published yet.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {experience.map((item) => (
                          <CursorGlowCard
                            key={item.id}
                            tone="light"
                            className="editorial-card rounded-2xl p-6 hover:border-black/20 hover:shadow-md"
                          >
                            <div className="relative z-10">
                              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
                                <h4 className="text-base font-semibold text-[#0F1115]">
                                  {item.role}
                                </h4>
                                <span className="font-mono text-xs tabular-nums text-[#525866]">
                                  {formatExperiencePeriod(item)}
                                </span>
                              </div>

                              <p className="mt-1 font-mono text-xs font-medium text-[#2563EB]">
                                {item.company || item.organization}
                                {item.location ? ` · ${item.location}` : ''}
                              </p>

                              {item.description_visible && item.summary && (
                                <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
                                  {item.summary}
                                </p>
                              )}

                              {item.description_visible &&
                                Array.isArray(item.highlights) &&
                                item.highlights.length > 0 && (
                                  <ul className="mt-3 space-y-1.5 border-t border-black/[0.08] pt-3 text-xs leading-relaxed text-[#4B5563]">
                                    {item.highlights.map((pt, i) => (
                                      <li key={i} className="flex gap-2">
                                        <span className="font-mono text-[#2563EB]">›</span>
                                        <span>{pt}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                            </div>
                          </CursorGlowCard>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </RevealBlock>
          </div>
        </section>
      );
    }

    if (key === 'projects') {
      return (
        <section
          key="projects"
          id="projects"
          className="scroll-mt-20 relative overflow-hidden border-t border-white/10 bg-[#0A0B0E] text-[#F4F5F7]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[720px] -translate-x-1/2 rounded-full opacity-35 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(59,130,246,0.22) 0%, rgba(10,11,14,0) 70%)',
            }}
          />

          <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <RevealBlock>
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                  {(() => {
                    const { text: projectsBadgeText, visible: showProjectsBadge } =
                      resolveSectionBadge(sec, 'Production Systems');
                    return (
                      showProjectsBadge && (
                        <span className="mb-3 inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-mono text-[11px] font-medium text-[#93C5FD]">
                          {projectsBadgeText}
                        </span>
                      )
                    );
                  })()}
                  <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#F4F5F7] sm:text-4xl">
                    {selectedSkill ? `Builds matching "${selectedSkill}"` : sec.title}
                  </h2>
                  {(selectedSkill || (sec.description_visible && sec.description)) && (
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9CA3AF]">
                      {selectedSkill
                        ? matchingCount > 0
                          ? `Showing ${matchingCount} visible build${matchingCount > 1 ? 's' : ''} referencing ${selectedSkill}.`
                          : `No visible builds explicitly list ${selectedSkill} yet; showing featured systems.`
                        : sec.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {selectedSkill && (
                    <button
                      type="button"
                      onClick={() => setSelectedSkill(null)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-2 font-mono text-xs text-[#93C5FD] transition-engineered hover:border-[#60A5FA]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Clear filter</span>
                    </button>
                  )}

                  {displayedProjects.length > 1 && (
                    <div className="hidden items-center gap-1.5 sm:flex">
                      <button
                        type="button"
                        onClick={() => scrollStrip(projectsStripRef, -1)}
                        aria-label="Scroll projects left"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#111216] text-[#D1D5DB] transition-engineered hover:border-white/35 hover:text-white"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollStrip(projectsStripRef, 1)}
                        aria-label="Scroll projects right"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#111216] text-[#D1D5DB] transition-engineered hover:border-white/35 hover:text-white"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <Link
                    to={
                      selectedSkill
                        ? `/projects?skill=${encodeURIComponent(selectedSkill)}`
                        : '/projects'
                    }
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white transition-engineered hover:border-[#3B82F6] hover:bg-[#2563EB]"
                  >
                    <span>All Projects</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="mt-10">
                {loadingProjects ? (
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    <ProjectCardSkeleton tone="dark" />
                    <ProjectCardSkeleton tone="dark" />
                    <ProjectCardSkeleton tone="dark" />
                  </div>
                ) : displayedProjects.length === 0 ? (
                  <div className="dark-showcase-card rounded-2xl p-10 text-center">
                    <p className="text-sm text-[#9CA3AF]">
                      No visible projects yet. Add or toggle projects in{' '}
                      {isSafeExternalUrl(CMS_URL) ? (
                        <a
                          href={CMS_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#60A5FA] hover:underline"
                        >
                          the Admin CMS
                        </a>
                      ) : (
                        <span className="text-[#F4F5F7]">the Admin CMS</span>
                      )}
                      .
                    </p>
                  </div>
                ) : (
                  <div
                    ref={projectsStripRef}
                    className="no-scrollbar flex snap-x snap-mandatory gap-6 overflow-x-auto pb-2"
                  >
                    {displayedProjects.map((project, idx) => {
                      const isMatch = selectedSkill
                        ? projectMatchesSkill(project, selectedSkill)
                        : false;
                      return (
                        <ProjectCard
                          key={project.id}
                          project={project}
                          index={idx}
                          tone="dark"
                          highlighted={Boolean(selectedSkill && isMatch)}
                          dimmed={Boolean(selectedSkill && !isMatch)}
                          className="w-[84vw] shrink-0 snap-start sm:w-[350px] lg:w-[372px]"
                          onSelect={setActiveProject}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </RevealBlock>
          </div>
        </section>
      );
    }

    if (key === 'skills') {
      return (
        <section
          key="skills"
          id="skills"
          className="scroll-mt-20 border-t border-black/10 bg-[#FFFFFF]"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <RevealBlock>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  {(() => {
                    const { text: skillsBadgeText, visible: showSkillsBadge } =
                      resolveSectionBadge(sec, 'Capability Matrix');
                    return (
                      showSkillsBadge && (
                        <span className="mb-3 inline-flex items-center rounded-full border border-[#2563EB]/20 bg-[#2563EB]/[0.06] px-3 py-1 font-mono text-[11px] font-medium text-[#2563EB]">
                          {skillsBadgeText}
                        </span>
                      )
                    );
                  })()}
                  <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#0F1115] sm:text-4xl">
                    {sec.title}
                  </h2>
                  {sec.description_visible && sec.description && (
                    <p className="mt-2 text-sm text-[#525866]">{sec.description}</p>
                  )}
                </div>
                {selectedSkill && isSectionVisible('projects') && (
                  <Link
                    to={`/projects?skill=${encodeURIComponent(selectedSkill)}`}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#2563EB]/30 bg-[#2563EB]/[0.06] px-4 py-2 font-mono text-xs font-medium text-[#2563EB] transition-engineered hover:bg-[#2563EB] hover:text-white"
                  >
                    <span>Filter &quot;{selectedSkill}&quot; on Projects</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>

              <div className="mt-10">
                {loadingSkills ? (
                  <SkillsSkeleton />
                ) : groupedSkills.length === 0 ? (
                  <div className="editorial-card rounded-2xl p-8 text-center">
                    <p className="text-sm text-[#525866]">
                      No visible skills configured. Manage skills in the Admin CMS.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {groupedSkills.map(([category, items]) => (
                      <CursorGlowCard
                        key={category}
                        tone="light"
                        className="editorial-card rounded-2xl p-6 hover:border-black/20 hover:shadow-md"
                      >
                        <div className="relative z-10">
                          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#525866]">
                            {category}
                          </h3>
                          <div className="mt-4 flex flex-wrap gap-2">
                            {items.map((skill) => {
                              const isActive = selectedSkill === skill.name;
                              return (
                                <button
                                  key={skill.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedSkill((prev) =>
                                      prev === skill.name ? null : skill.name
                                    )
                                  }
                                  aria-pressed={isActive}
                                  className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium transition-engineered ${
                                    isActive
                                      ? 'border-[#2563EB] bg-[#2563EB] text-white shadow-sm'
                                      : 'border-black/10 bg-[#F8F9FA] text-[#374151] hover:border-[#2563EB]/40 hover:bg-white hover:text-[#2563EB]'
                                  }`}
                                >
                                  {skill.name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </CursorGlowCard>
                    ))}
                  </div>
                )}
              </div>
            </RevealBlock>
          </div>
        </section>
      );
    }

    if (key === 'achievements') {
      return (
        <section
          key="achievements"
          id="achievements"
          className="scroll-mt-20 border-t border-black/10 bg-[#F8F9FA]"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <RevealBlock>
              <div className="flex items-center gap-2.5">
                <Trophy className="h-5 w-5 text-[#EA580C]" aria-hidden="true" />
                <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#0F1115] sm:text-4xl">
                  {sec.title}
                </h2>
              </div>
              {sec.description_visible && sec.description && (
                <p className="mt-2 max-w-2xl text-sm text-[#525866]">
                  {sec.description}
                </p>
              )}

              <div className="mt-10">
                {loadingTimeline ? (
                  <TimelineSkeleton />
                ) : achievementItems.length === 0 ? (
                  <div className="editorial-card rounded-2xl p-8 text-sm text-[#525866]">
                    No achievements recorded yet. Add them in the Admin CMS.
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2">
                    {achievementItems.map((item) => {
                      const maskedUrl = toMaskedMediaUrl(item.credential_url);
                      const safeUrl = isSafeHttpsUrl(maskedUrl) ? maskedUrl : null;
                      const useInAppViewer = isMaskedMediaUrl(safeUrl);
                      return (
                        <CursorGlowCard
                          key={item.id}
                          tone="light"
                          className="editorial-card rounded-2xl p-6 hover:border-black/20 hover:shadow-md"
                        >
                          <div className="relative z-10">
                            <div className="flex items-baseline justify-between gap-3">
                              <h3 className="text-base font-semibold text-[#0F1115]">
                                {item.title}
                              </h3>
                              {item.date_label && (
                                <span className="shrink-0 font-mono text-xs tabular-nums text-[#525866]">
                                  {item.date_label}
                                </span>
                              )}
                            </div>
                            {item.issuer && (
                              <p className="mt-1 font-mono text-xs font-medium text-[#EA580C]">
                                {item.issuer}
                              </p>
                            )}
                            {item.description_visible && item.description && (
                              <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
                                {item.description}
                              </p>
                            )}
                            {safeUrl &&
                              (useInAppViewer ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveMedia({
                                      url: safeUrl,
                                      title: item.title,
                                      subtitle: [item.issuer, item.date_label]
                                        .filter(Boolean)
                                        .join(' · '),
                                    })
                                  }
                                  className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#2563EB] hover:underline"
                                >
                                  <span>View Reference</span>
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </button>
                              ) : (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#2563EB] hover:underline"
                                >
                                  <span>View Reference</span>
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              ))}
                          </div>
                        </CursorGlowCard>
                      );
                    })}
                  </div>
                )}
              </div>
            </RevealBlock>
          </div>
        </section>
      );
    }

    if (key === 'publications') {
      return (
        <section
          key="publications"
          id="publications"
          className="scroll-mt-20 border-t border-black/10 bg-[#FFFFFF]"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <RevealBlock>
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
                <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#0F1115] sm:text-4xl">
                  {sec.title}
                </h2>
              </div>
              {sec.description_visible && sec.description && (
                <p className="mt-2 max-w-2xl text-sm text-[#525866]">
                  {sec.description}
                </p>
              )}

              <div className="mt-10">
                {loadingTimeline ? (
                  <TimelineSkeleton />
                ) : publicationItems.length === 0 ? (
                  <div className="editorial-card rounded-2xl p-8 text-sm text-[#525866]">
                    No publications recorded yet. Add them in the Admin CMS.
                  </div>
                ) : (
                  <div className="border-t border-black/10">
                    {publicationItems.map((item) => {
                      const maskedUrl = toMaskedMediaUrl(item.credential_url);
                      const safeUrl = isSafeHttpsUrl(maskedUrl) ? maskedUrl : null;
                      const useInAppViewer = isMaskedMediaUrl(safeUrl);
                      return (
                        <article
                          key={item.id}
                          className="group border-b border-black/10 px-2 py-6 transition-colors duration-200 hover:bg-[#F8F9FA]"
                        >
                          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
                            <h3 className="text-lg font-semibold text-[#0F1115] transition-colors group-hover:text-[#2563EB]">
                              {item.title}
                            </h3>
                            {item.date_label && (
                              <span className="shrink-0 font-mono text-xs tabular-nums text-[#525866]">
                                {item.date_label}
                              </span>
                            )}
                          </div>
                          {item.issuer && (
                            <p className="mt-1 font-mono text-xs text-[#525866]">
                              {item.issuer}
                            </p>
                          )}
                          {item.description_visible && item.description && (
                            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#4B5563]">
                              {item.description}
                            </p>
                          )}
                          {safeUrl &&
                            (useInAppViewer ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveMedia({
                                    url: safeUrl,
                                    title: item.title,
                                    subtitle: [item.issuer, item.date_label]
                                      .filter(Boolean)
                                      .join(' · '),
                                  })
                                }
                                className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#2563EB] hover:underline"
                              >
                                <span>Read Publication</span>
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#2563EB] hover:underline"
                              >
                                <span>Read Publication</span>
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            ))}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </RevealBlock>
          </div>
        </section>
      );
    }

    if (key === 'certifications') {
      return (
        <section
          key="certifications"
          id="certifications"
          className="scroll-mt-20 border-t border-black/10 bg-[#F8F9FA]"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <RevealBlock>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <div className="flex items-center gap-2.5">
                    <Award className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
                    <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#0F1115] sm:text-4xl">
                      {sec.title}
                    </h2>
                  </div>
                  {sec.description_visible && sec.description && (
                    <p className="mt-2 max-w-2xl text-sm text-[#525866]">
                      {sec.description}
                    </p>
                  )}
                </div>

                {certificationItems.length > 2 && (
                  <div className="hidden items-center gap-1.5 sm:flex">
                    <button
                      type="button"
                      onClick={() => scrollStrip(certsStripRef, -1)}
                      aria-label="Scroll certifications left"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white text-[#374151] transition-engineered hover:border-black/25 hover:text-[#0F1115]"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollStrip(certsStripRef, 1)}
                      aria-label="Scroll certifications right"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white text-[#374151] transition-engineered hover:border-black/25 hover:text-[#0F1115]"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-10">
                {loadingTimeline ? (
                  <TimelineSkeleton />
                ) : certificationItems.length === 0 ? (
                  <div className="editorial-card rounded-2xl p-8 text-sm text-[#525866]">
                    No certifications recorded yet.
                  </div>
                ) : (
                  <div
                    ref={certsStripRef}
                    className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2"
                  >
                    {certificationItems.map((cert) => {
                      const maskedUrl = toMaskedMediaUrl(cert.credential_url);
                      const safeUrl = isSafeHttpsUrl(maskedUrl) ? maskedUrl : null;
                      const useInAppViewer = isMaskedMediaUrl(safeUrl);
                      return (
                        <CursorGlowCard
                          key={cert.id}
                          tone="light"
                          className="editorial-card w-[82vw] shrink-0 snap-start rounded-2xl p-6 hover:border-black/20 hover:shadow-md sm:w-[320px] lg:w-[356px]"
                        >
                          <div className="relative z-10 flex h-full flex-col justify-between">
                            <div>
                              <h3 className="text-base font-semibold text-[#0F1115]">
                                {cert.title}
                              </h3>
                              <p className="mt-1 font-mono text-xs text-[#525866]">
                                {cert.issuer}
                                {cert.date_label ? ` · ${cert.date_label}` : ''}
                              </p>
                              {cert.description_visible && cert.description && (
                                <p className="mt-3 text-xs leading-relaxed text-[#4B5563]">
                                  {cert.description}
                                </p>
                              )}
                            </div>

                            {safeUrl && (
                              <div className="mt-4 pt-2">
                                {useInAppViewer ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveMedia({
                                        url: safeUrl,
                                        title: cert.title,
                                        subtitle: [cert.issuer, cert.date_label]
                                          .filter(Boolean)
                                          .join(' · '),
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#2563EB] hover:underline"
                                  >
                                    <span>Verify Credential</span>
                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                ) : (
                                  <a
                                    href={safeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#2563EB] hover:underline"
                                  >
                                    <span>Verify Credential</span>
                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        </CursorGlowCard>
                      );
                    })}
                  </div>
                )}
              </div>
            </RevealBlock>
          </div>
        </section>
      );
    }

    if (key === 'contact') {
      return (
        <section
          key="contact"
          id="contact"
          className="scroll-mt-20 relative overflow-hidden border-t border-white/10 bg-[#0A0B0E] text-[#F4F5F7]"
        >
          <ParticleFlowCanvas variant="dark-starfield" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full opacity-35 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(59,130,246,0.22) 0%, rgba(234,88,12,0.08) 55%, transparent 75%)',
            }}
          />

          <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <RevealBlock>
              <div className="grid gap-12 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  {(() => {
                    const heroSection = getSection('hero');
                    const { text: contactBadgeText, visible: showContactBadge } =
                      resolveSectionBadge(heroSection, DEFAULT_HERO_BADGE_TEXT);
                    return (
                      showContactBadge && (
                        <span className="mb-4 inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-mono text-[11px] font-medium text-[#93C5FD]">
                          {contactBadgeText}
                        </span>
                      )
                    );
                  })()}
                  <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#F4F5F7] sm:text-4xl">
                    {sec.title}
                  </h2>
                  {sec.description_visible && sec.description && (
                    <p className="mt-3 text-sm leading-relaxed text-[#9CA3AF]">
                      {sec.description}
                    </p>
                  )}

                  {isSectionVisible('in_site_mail') && (
                    <div className="mt-7 border-t border-white/10 pt-6">
                      <p className="text-xs leading-relaxed text-[#9CA3AF]">
                        Need rich text formatting, Cc/Bcc, or up to 5MB file attachments?
                      </p>
                      <button
                        type="button"
                        onClick={() => openComposer()}
                        className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white transition-engineered hover:-translate-y-0.5 hover:bg-[#3B82F6]"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Compose Mail</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7">
                  <form
                    onSubmit={handleContactSubmit}
                    className="dark-showcase-card rounded-2xl p-6 sm:p-8 space-y-5"
                  >
                    <div className="hidden" aria-hidden="true">
                      <label htmlFor="hp_9f3a">Verification trap</label>
                      <input
                        id="hp_9f3a"
                        name="hp_9f3a"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className="block text-xs font-medium text-[#D1D5DB]"
                        >
                          Name
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Ada Lovelace"
                          className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="contact-email"
                          className="block text-xs font-medium text-[#D1D5DB]"
                        >
                          Email
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="ada@analytical.org"
                          className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-subject"
                        className="block text-xs font-medium text-[#D1D5DB]"
                      >
                        Subject
                      </label>
                      <input
                        id="contact-subject"
                        type="text"
                        required
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Principal Systems Advisory / Role Inquiry"
                        className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0A0B0E] px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="contact-description"
                          className="block text-xs font-medium text-[#D1D5DB]"
                        >
                          Description
                        </label>
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            contactWordCount > CONTACT_MAX_WORDS
                              ? 'text-red-400'
                              : 'text-[#9CA3AF]'
                          }`}
                        >
                          {contactWordCount} / {CONTACT_MAX_WORDS} words
                        </span>
                      </div>
                      <textarea
                        id="contact-description"
                        rows={5}
                        required
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Share context, architecture goals, or timeline..."
                        className="mt-1.5 w-full resize-y rounded-lg border border-white/12 bg-[#0A0B0E] px-3.5 py-2.5 text-sm leading-relaxed text-[#F4F5F7] placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>

                    <PolicyConsentAndTurnstile
                      widgetId="contact-form-turnstile"
                      acceptedPrivacy={acceptedPrivacy}
                      acceptedTerms={acceptedTerms}
                      onAcceptedPrivacyChange={setAcceptedPrivacy}
                      onAcceptedTermsChange={setAcceptedTerms}
                      onVerify={handleTurnstileVerify}
                      resetSignal={turnstileReset}
                    />

                    {contactError && (
                      <p role="alert" className="text-xs text-red-400">
                        {contactError}
                      </p>
                    )}

                    <div className="flex items-center justify-end pt-1">
                      <button
                        type="submit"
                        disabled={
                          submitting ||
                          !name.trim() ||
                          !email.trim() ||
                          !subject.trim() ||
                          contactWordCount === 0 ||
                          contactWordCount > CONTACT_MAX_WORDS ||
                          !acceptedPrivacy ||
                          !acceptedTerms ||
                          !turnstileToken
                        }
                        className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#0F1115] transition-engineered hover:bg-[#3B82F6] hover:text-white disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>{submitting ? 'Submitting...' : 'Send Inquiry'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </RevealBlock>
          </div>
        </section>
      );
    }

    if (key === 'blog') {
      const blogBadge = resolveSectionBadge(sec, 'Blog & Notes');
      return (
        <section
          key="blog"
          id="blog"
          className="relative border-t border-[#E5E7EB] bg-[#FFFFFF] py-20 lg:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <RevealBlock>
              <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <div className="max-w-2xl">
                  {blogBadge.visible && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[#2563EB]">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      {blogBadge.text}
                    </span>
                  )}
                  <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0F1115] sm:text-4xl">
                    {sec.title || 'Writing & Engineering Notes'}
                  </h2>
                  {sec.subtitle && (
                    <p className="mt-2 text-base text-[#4B5563] sm:text-lg">
                      {sec.subtitle}
                    </p>
                  )}
                  {isDescriptionVisible('blog') && sec.description && (
                    <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
                      {sec.description}
                    </p>
                  )}
                </div>

                <Link
                  to="/blog"
                  className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F8F9FA] px-4 py-2.5 text-sm font-medium text-[#0F1115] transition-colors hover:border-[#2563EB]/40 hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  <span>View All Posts</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </RevealBlock>

            <div className="mt-12">
              {loadingBlog ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  <ProjectCardSkeleton />
                  <ProjectCardSkeleton />
                  <ProjectCardSkeleton />
                </div>
              ) : blogPosts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D1D5DB] bg-[#F8F9FA] px-6 py-12 text-center">
                  <BookOpen
                    className="mx-auto h-7 w-7 text-[#9CA3AF]"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm font-medium text-[#111827]">
                    No articles published yet.
                  </p>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    Check back soon for technical deep dives and engineering notes.
                  </p>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {blogPosts.map((post) => {
                    const maskedCover = toMaskedMediaUrl(post.cover_image_url);
                    const safeCover = isSafeHttpsUrl(maskedCover) ? maskedCover : '';
                    const dateSource =
                      post.published_at || post.scheduled_for || post.created_at;
                    const dateLabel = dateSource
                      ? new Date(dateSource).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : '';
                    return (
                      <CursorGlowCard
                        key={post.id}
                        tone="light"
                        className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] transition-colors hover:border-[#D1D5DB]"
                      >
                        <Link
                          to={`/blog/${post.slug}`}
                          className="flex h-full flex-col"
                        >
                          {safeCover ? (
                            <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#E5E7EB] bg-[#F3F4F6]">
                              <img
                                src={safeCover}
                                alt={post.title}
                                loading="lazy"
                                draggable={false}
                                onContextMenu={(e) => e.preventDefault()}
                                referrerPolicy="no-referrer"
                                className="h-full w-full select-none object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                              <div
                                aria-hidden="true"
                                onContextMenu={(e) => e.preventDefault()}
                                className="absolute inset-0 select-none"
                              />
                            </div>
                          ) : (
                            <div className="flex aspect-[16/9] w-full items-center justify-between border-b border-[#E5E7EB] bg-[#F8F9FA] px-5 py-4">
                              <span className="font-mono text-xs uppercase tracking-wider text-[#6B7280]">
                                Engineering Note
                              </span>
                              <BookOpen
                                className="h-5 w-5 text-[#2563EB]/70"
                                aria-hidden="true"
                              />
                            </div>
                          )}

                          <div className="flex flex-1 flex-col p-5">
                            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#6B7280]">
                              {dateLabel && (
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="h-3 w-3" aria-hidden="true" />
                                  {dateLabel}
                                </span>
                              )}
                              {post.reading_time_minutes > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3" aria-hidden="true" />
                                  {post.reading_time_minutes} min read
                                </span>
                              )}
                            </div>

                            <h3 className="mt-3 line-clamp-2 text-lg font-bold tracking-tight text-[#0F1115] transition-colors group-hover:text-[#2563EB]">
                              {post.title}
                            </h3>

                            {post.excerpt && (
                              <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-[#4B5563]">
                                {post.excerpt}
                              </p>
                            )}

                            {post.tags && post.tags.length > 0 && (
                              <div className="mt-4 flex flex-wrap gap-1.5">
                                {post.tags.slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-md border border-[#E5E7EB] bg-[#F8F9FA] px-2 py-0.5 font-mono text-[11px] text-[#4B5563]"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="mt-4 inline-flex items-center gap-1.5 pt-2 font-mono text-xs font-medium text-[#2563EB]">
                              <span>Read article</span>
                              <ArrowUpRight
                                className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </div>
                          </div>
                        </Link>
                      </CursorGlowCard>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <main className="bg-[#FFFFFF] text-[#0F1115]">
      {orderedHomeKeys.map((key) => renderSection(key))}
      {!isDescriptionVisible('hero') && null}
      <ProjectModal project={activeProject} onClose={() => setActiveProject(null)} />
      <MediaViewerModal item={activeMedia} onClose={() => setActiveMedia(null)} />
    </main>
  );
}
