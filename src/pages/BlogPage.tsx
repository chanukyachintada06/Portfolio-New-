import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  isSafeHttpsUrl,
  mapBlogPostRow,
  supabase,
  type BlogPost,
} from '@/lib/supabase';
import { toMaskedMediaUrl } from '@/utils/mediaUrl';
import { isBlogPostPubliclyVisible } from '@/utils/blogContent';
import { usePortfolio } from '@/context/PortfolioContext';
import { ProjectCardSkeleton } from '@/components/Skeletons';
import {
  CursorGlowCard,
  ParticleFlowCanvas,
  RevealBlock,
} from '@/components/MotionPrimitives';

function formatPublishedDate(value?: string | null): string {
  if (!value) return 'Draft';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function BlogPage() {
  const { revision, getSection, isSectionVisible } = usePortfolio();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const section = getSection('blog');
  const sectionVisible = isSectionVisible('blog');

  const badgeText =
    section.badge_text === undefined || section.badge_text === null
      ? 'Blog & Notes'
      : section.badge_text.trim();
  const showBadge = section.badge_visible !== false && Boolean(badgeText);

  useEffect(() => {
    let active = true;
    let timerId: number | undefined;

    async function loadPosts() {
      setLoading(true);
      // Best-effort promotion of any due scheduled posts in Supabase
      try {
        await supabase.rpc('publish_due_scheduled_blog_posts');
      } catch {
        // Non-blocking if helper RPC isn't installed yet
      }

      const { data, error } = await supabase
        .from('blog_posts')
        .select('*')
        .eq('is_hidden', false)
        .order('is_featured', { ascending: false })
        .order('published_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });

      if (!active) return;
      if (!error && Array.isArray(data)) {
        const mapped = data.map((r) => mapBlogPostRow(r as Record<string, unknown>));
        const nowMs = Date.now();
        const visiblePosts = mapped
          .filter((p) => isBlogPostPubliclyVisible(p, nowMs))
          .sort((a, b) => {
            if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1;
            const tA = new Date(a.published_at || a.scheduled_for || a.created_at || 0).getTime();
            const tB = new Date(b.published_at || b.scheduled_for || b.created_at || 0).getTime();
            return tB - tA;
          });
        setPosts(visiblePosts);

        // If a scheduled post is due in the near future while tab is open, refresh at publish time
        const nextScheduledDelay = mapped
          .filter((p) => p.status === 'scheduled' && !p.is_hidden && p.scheduled_for)
          .map((p) => new Date(p.scheduled_for!).getTime() - nowMs)
          .filter((ms) => Number.isFinite(ms) && ms > 0)
          .sort((a, b) => a - b)[0];

        if (nextScheduledDelay !== undefined) {
          timerId = window.setTimeout(() => {
            if (active) void loadPosts();
          }, Math.min(nextScheduledDelay + 500, 60 * 60 * 1000));
        }
      }
      setLoading(false);
    }

    loadPosts();
    return () => {
      active = false;
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [revision]);

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const p of posts) {
      for (const t of p.tags) {
        if (t.trim()) tagSet.add(t.trim());
      }
    }
    return ['All', ...Array.from(tagSet)];
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      const tagMatch =
        selectedTag === 'All' ||
        post.tags.some((t) => t.toLowerCase() === selectedTag.toLowerCase());
      if (!tagMatch) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        (post.subtitle || '').toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, selectedTag, searchQuery]);

  if (!sectionVisible) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="editorial-card rounded-2xl p-10 text-center space-y-4">
          <h1 className="text-xl font-semibold text-[#0F1115]">
            Blog Section Hidden
          </h1>
          <p className="text-sm text-[#525866]">
            This section is currently hidden from public view via the Admin CMS.
          </p>
          <Link
            to="/"
            className="inline-block rounded-full border border-black/15 bg-[#0F1115] px-5 py-2 text-xs font-semibold text-white transition-engineered hover:bg-[#2563EB]"
          >
            Return Home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-[#FFFFFF]">
      <section className="relative overflow-hidden border-b border-black/10 bg-[#F8F9FA]">
        <ParticleFlowCanvas variant="light-dots" className="opacity-70" />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          {showBadge && (
            <span className="mb-4 inline-flex items-center rounded-full border border-[#2563EB]/20 bg-[#2563EB]/[0.07] px-3 py-1 font-mono text-[11px] font-medium text-[#2563EB]">
              {badgeText}
            </span>
          )}
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#0F1115] sm:text-5xl">
            {section.title || 'Writing & Technical Notes'}
          </h1>
          {section.subtitle && (
            <p className="mt-2 font-mono text-xs font-medium text-[#2563EB]">
              {section.subtitle}
            </p>
          )}
          {section.description_visible && section.description && (
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#4B5563]">
              {section.description}
            </p>
          )}

          {/* Filter & Search Toolbar */}
          <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Filter articles by tag"
            >
              {allTags.map((tag) => {
                const active = selectedTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedTag(tag)}
                    className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium transition-engineered ${
                      active
                        ? 'border-[#0F1115] bg-[#0F1115] text-white'
                        : 'border-black/10 bg-white text-[#4B5563] hover:border-black/25 hover:text-[#0F1115]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#525866]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, topic, or tag..."
                aria-label="Search blog posts"
                className="editorial-input w-full rounded-full py-2 pl-9 pr-9 text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#525866] hover:text-[#0F1115]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <ProjectCardSkeleton key={idx} />
            ))}
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="editorial-card rounded-2xl p-12 text-center space-y-3">
            <BookOpen className="mx-auto h-6 w-6 text-[#525866]" aria-hidden="true" />
            <p className="text-sm font-medium text-[#0F1115]">
              {posts.length === 0
                ? 'No published articles yet.'
                : 'No articles matched your current filter.'}
            </p>
            {(selectedTag !== 'All' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedTag('All');
                  setSearchQuery('');
                }}
                className="rounded-full border border-black/15 bg-white px-4 py-1.5 font-mono text-xs text-[#0F1115] transition-engineered hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredPosts.map((post, idx) => {
              const maskedCover = toMaskedMediaUrl(post.cover_image_url);
              const validCover = maskedCover && isSafeHttpsUrl(maskedCover);
              const dateLabel = formatPublishedDate(post.published_at || post.created_at);

              return (
                <RevealBlock key={post.id} delayMs={Math.min(idx * 55, 220)}>
                  <CursorGlowCard tone="light" className="editorial-card flex h-full flex-col rounded-2xl">
                    <Link
                      to={`/blog/${post.slug}`}
                      className="group flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB]"
                    >
                      {validCover ? (
                        <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-black/10 bg-[#0A0B0E]">
                          <img
                            src={maskedCover}
                            alt={`${post.title} cover`}
                            draggable={false}
                            onContextMenu={(e) => e.preventDefault()}
                            referrerPolicy="no-referrer"
                            className="h-full w-full select-none object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                          />
                        </div>
                      ) : (
                        <div className="flex aspect-[16/9] w-full items-end border-b border-black/10 bg-gradient-to-br from-[#F8F9FA] via-[#EEF2FF] to-[#E5E7EB] p-5">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/85 px-2.5 py-1 font-mono text-[10px] text-[#374151]">
                            <BookOpen className="h-3 w-3 text-[#2563EB]" aria-hidden="true" />
                            <span>Engineering Note</span>
                          </span>
                        </div>
                      )}

                      <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#525866]">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" aria-hidden="true" />
                              <span>{dateLabel}</span>
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              <span>{post.reading_time_minutes} min read</span>
                            </span>
                            {post.is_featured && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1 text-[#2563EB]">
                                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                                  <span>Featured</span>
                                </span>
                              </>
                            )}
                          </div>

                          <h2 className="mt-2.5 text-lg font-semibold tracking-tight text-[#0F1115] transition-colors group-hover:text-[#2563EB]">
                            {post.title}
                          </h2>

                          {post.excerpt && (
                            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#4B5563]">
                              {post.excerpt}
                            </p>
                          )}
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-2 border-t border-black/10 pt-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            {post.tags.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full border border-black/10 bg-[#F8F9FA] px-2.5 py-0.5 font-mono text-[10px] text-[#374151]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-medium text-[#2563EB]">
                            <span>Read</span>
                            <ArrowRight
                              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                      </div>
                    </Link>
                  </CursorGlowCard>
                </RevealBlock>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
