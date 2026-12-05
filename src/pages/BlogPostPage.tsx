import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Copy,
  Share2,
} from 'lucide-react';
import {
  isSafeExternalUrl,
  isSafeHttpsUrl,
  mapBlogPostRow,
  supabase,
  type BlogGiscusConfig,
  type BlogPost,
} from '@/lib/supabase';
import { toMaskedMediaUrl } from '@/utils/mediaUrl';
import {
  isBlogPostPubliclyVisible,
  isLikelyHtmlBlogContent,
  sanitizePortfolioBlogHtml,
} from '@/utils/blogContent';
import { useComposer } from '@/context/ComposerContext';
import { usePortfolio } from '@/context/PortfolioContext';
import { useSeo } from '@/context/SeoContext';
import { GiscusComments } from '@/components/GiscusComments';
import { ParticleFlowCanvas, RevealBlock } from '@/components/MotionPrimitives';

function formatPublishedDate(value?: string | null): string {
  if (!value) return 'Published';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  const tokens = text.split(tokenRegex);

  return tokens.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0F1115]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded border border-black/10 bg-[#F3F4F6] px-1.5 py-0.5 font-mono text-[0.85em] text-[#0F1115]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const label = linkMatch[1];
      const href = linkMatch[2].trim();
      if (isSafeExternalUrl(href)) {
        return (
          <a
            key={idx}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#2563EB] underline decoration-[#2563EB]/40 underline-offset-4 hover:decoration-[#2563EB]"
          >
            {label}
          </a>
        );
      }
      return <span key={idx}>{label}</span>;
    }
    return <span key={idx}>{part}</span>;
  });
}

function renderArticleMarkdown(content: string): React.ReactNode {
  const lines = content.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];

  let listItems: string[] = [];
  let inCodeBlock = false;
  let codeLang = '';
  let codeLines: string[] = [];

  const flushList = (keyIdx: number) => {
    if (listItems.length === 0) return;
    nodes.push(
      <ul key={`ul-${keyIdx}`} className="my-5 list-disc space-y-2 pl-6 text-[#374151]">
        {listItems.map((item, i) => (
          <li key={i} className="text-base leading-relaxed">
            {renderInlineMarkdown(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  const flushCode = (keyIdx: number) => {
    if (codeLines.length === 0 && !inCodeBlock) return;
    nodes.push(
      <div
        key={`code-${keyIdx}`}
        className="my-6 overflow-hidden rounded-xl border border-black/10 bg-[#0A0B0E] text-[#E5E7EB]"
      >
        {codeLang && (
          <div className="border-b border-white/10 px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider text-[#9CA3AF]">
            {codeLang}
          </div>
        )}
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed sm:text-[13px]">
          <code>{codeLines.join('\n')}</code>
        </pre>
      </div>
    );
    codeLines = [];
    codeLang = '';
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      flushList(idx);
      if (inCodeBlock) {
        inCodeBlock = false;
        flushCode(idx);
      } else {
        inCodeBlock = true;
        codeLang = trimmed.slice(3).trim();
        codeLines = [];
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      return;
    }

    if (!trimmed) {
      flushList(idx);
      return;
    }

    if (trimmed.startsWith('## ')) {
      flushList(idx);
      nodes.push(
        <h2
          key={`h2-${idx}`}
          className="mt-10 border-b border-black/10 pb-2.5 text-2xl font-bold tracking-tight text-[#0F1115] first:mt-0"
        >
          {trimmed.slice(3).trim()}
        </h2>
      );
      return;
    }

    if (trimmed.startsWith('### ')) {
      flushList(idx);
      nodes.push(
        <h3
          key={`h3-${idx}`}
          className="mt-7 text-lg font-semibold tracking-tight text-[#0F1115]"
        >
          {trimmed.slice(4).trim()}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith('> ')) {
      flushList(idx);
      nodes.push(
        <blockquote
          key={`bq-${idx}`}
          className="my-5 border-l-2 border-[#2563EB] bg-[#F8F9FA] py-2.5 pr-4 pl-4 text-sm italic leading-relaxed text-[#374151] sm:text-base"
        >
          {renderInlineMarkdown(trimmed.slice(2).trim())}
        </blockquote>
      );
      return;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      listItems.push(trimmed.slice(2).trim());
      return;
    }

    flushList(idx);
    nodes.push(
      <p key={`p-${idx}`} className="mt-4 text-base leading-[1.78] text-[#374151]">
        {renderInlineMarkdown(trimmed)}
      </p>
    );
  });

  if (inCodeBlock) {
    flushCode(lines.length);
  }
  flushList(lines.length);

  return nodes;
}

export function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const cleanSlug = (slug || '').trim().toLowerCase();
  const { pushToast } = useComposer();
  const { revision, isSectionVisible } = usePortfolio();
  const { setRouteSeoOverride } = useSeo();

  const [post, setPost] = useState<BlogPost | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<BlogPost[]>([]);
  const [giscusConfig, setGiscusConfig] = useState<BlogGiscusConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const sectionVisible = isSectionVisible('blog');

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [cleanSlug]);

  useEffect(() => {
    if (!post) {
      setRouteSeoOverride(null);
      return;
    }

    setRouteSeoOverride({
      title: (post.meta_title || '').trim() || `${post.title} | Chanukya Chintada`,
      description:
        (post.meta_description || '').trim() ||
        (post.excerpt || '').trim() ||
        post.subtitle ||
        post.title,
      keywords:
        post.seo_keywords && post.seo_keywords.length > 0
          ? post.seo_keywords
          : post.tags,
      ogImage: post.og_image || post.cover_image_url || null,
      canonicalUrl: post.canonical_url || null,
      type: 'article',
      publishedAt: post.published_at || post.scheduled_for || post.created_at || null,
      updatedAt: post.updated_at || post.published_at || null,
      tags: post.tags,
    });

    return () => {
      setRouteSeoOverride(null);
    };
  }, [post, setRouteSeoOverride]);

  useEffect(() => {
    let active = true;
    async function loadArticle() {
      if (!cleanSlug) {
        setPost(null);
        setLoading(false);
        return;
      }
      setLoading(true);

      try {
        await supabase.rpc('publish_due_scheduled_blog_posts');
      } catch {
        // Non-blocking if helper RPC isn't installed yet
      }

      const [postRes, giscusRes, relatedRes] = await Promise.all([
        supabase
          .from('blog_posts')
          .select('*')
          .eq('slug', cleanSlug)
          .eq('is_hidden', false)
          .maybeSingle(),
        supabase
          .from('blog_giscus_config')
          .select('*')
          .eq('id', 1)
          .maybeSingle(),
        supabase
          .from('blog_posts')
          .select('*')
          .eq('is_hidden', false)
          .neq('slug', cleanSlug)
          .order('is_featured', { ascending: false })
          .order('published_at', { ascending: false, nullsFirst: false })
          .limit(6),
      ]);

      if (!active) return;

      if (!postRes.error && postRes.data) {
        const mapped = mapBlogPostRow(postRes.data as Record<string, unknown>);
        setPost(isBlogPostPubliclyVisible(mapped) ? mapped : null);
      } else {
        setPost(null);
      }

      if (!giscusRes.error && giscusRes.data) {
        setGiscusConfig(giscusRes.data as BlogGiscusConfig);
      } else {
        setGiscusConfig(null);
      }

      if (!relatedRes.error && Array.isArray(relatedRes.data)) {
        setRelatedPosts(
          relatedRes.data
            .map((r) => mapBlogPostRow(r as Record<string, unknown>))
            .filter((r) => isBlogPostPubliclyVisible(r))
            .slice(0, 3)
        );
      } else {
        setRelatedPosts([]);
      }

      setLoading(false);
    }

    loadArticle();
    return () => {
      active = false;
    };
  }, [cleanSlug, revision]);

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

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="editorial-card rounded-2xl p-10 space-y-4">
          <div className="h-4 w-32 animate-pulse rounded bg-black/10" />
          <div className="h-9 w-3/4 animate-pulse rounded bg-black/10" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-black/10" />
          <div className="mt-6 h-52 animate-pulse rounded-xl bg-black/5" />
        </div>
      </main>
    );
  }

  if (!post) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="editorial-card rounded-2xl p-10 text-center space-y-4">
          <BookOpen className="mx-auto h-7 w-7 text-[#525866]" aria-hidden="true" />
          <h1 className="text-xl font-bold text-[#0F1115]">Article Not Found</h1>
          <p className="text-sm text-[#525866]">
            This article is unavailable or still saved as a draft.
          </p>
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 rounded-full bg-[#0F1115] px-5 py-2.5 text-xs font-semibold text-white transition-engineered hover:bg-[#2563EB]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Blog</span>
          </Link>
        </div>
      </main>
    );
  }

  const shareUrl =
    typeof window !== 'undefined'
      ? window.location.href
      : `https://chanukya.dev/blog/${post.slug}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      pushToast('success', 'Article link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      pushToast('error', 'Could not copy link automatically. Copy it from the address bar.');
    }
  };

  const linkedinShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
    shareUrl
  )}`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `${post.title} — ${shareUrl}`
  )}`;

  const maskedCover = toMaskedMediaUrl(post.cover_image_url);
  const validCover = Boolean(maskedCover && isSafeHttpsUrl(maskedCover));

  return (
    <main className="bg-[#FFFFFF]">
      <section className="relative overflow-hidden border-b border-black/10 bg-[#F8F9FA]">
        <ParticleFlowCanvas variant="light-dots" className="opacity-65" />
        <div className="relative mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-medium text-[#374151] transition-engineered hover:border-black/25 hover:text-[#0F1115]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All Articles</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#525866]">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{formatPublishedDate(post.published_at || post.created_at)}</span>
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{post.reading_time_minutes} min read</span>
              </span>
            </div>
          </div>

          <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] text-[#0F1115] sm:text-5xl sm:leading-[1.08]">
            {post.title}
          </h1>

          {post.subtitle && (
            <p className="mt-3 font-mono text-xs font-medium text-[#2563EB] sm:text-sm">
              {post.subtitle}
            </p>
          )}

          {post.excerpt && (
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#4B5563]">
              {post.excerpt}
            </p>
          )}

          {post.tags.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-black/10 bg-white px-3 py-1 font-mono text-[11px] text-[#374151]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      <article className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <RevealBlock>
          {validCover && (
            <div className="mb-10 flex justify-center">
              <div className="mx-auto w-fit max-w-full overflow-hidden rounded-2xl border border-black/10 bg-[#0A0B0E] shadow-[0_20px_50px_rgba(15,17,21,0.12)]">
                <img
                  src={maskedCover}
                  alt={`${post.title} cover`}
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  referrerPolicy="no-referrer"
                  className="block h-auto max-h-[480px] w-auto max-w-full select-none object-contain"
                />
              </div>
            </div>
          )}

          <div
            className="blog-prose"
            onContextMenu={(e) => {
              if ((e.target as HTMLElement)?.tagName === 'IMG') {
                e.preventDefault();
              }
            }}
            onDragStart={(e) => {
              if ((e.target as HTMLElement)?.tagName === 'IMG') {
                e.preventDefault();
              }
            }}
          >
            {isLikelyHtmlBlogContent(post.content) ? (
              <div
                dangerouslySetInnerHTML={{
                  __html: sanitizePortfolioBlogHtml(post.content),
                }}
              />
            ) : (
              renderArticleMarkdown(post.content)
            )}
          </div>

          {/* Share Bar */}
          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-black/10 bg-[#F8F9FA] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F1115]">
              <Share2 className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              <span>Share this article</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-1.5 font-mono text-xs font-medium text-[#0F1115] transition-engineered hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>

              <a
                href={linkedinShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-1.5 font-mono text-xs font-medium text-[#0F1115] transition-engineered hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <span>LinkedIn</span>
              </a>

              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-1.5 font-mono text-xs font-medium text-[#0F1115] transition-engineered hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Optional Giscus Comments */}
          <GiscusComments
            config={giscusConfig}
            postSlug={post.slug}
            allowComments={post.allow_comments}
          />
        </RevealBlock>

        {/* Related / Back to Blog */}
        {relatedPosts.length > 0 && (
          <section className="mt-14 border-t border-black/10 pt-10">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold tracking-tight text-[#0F1115]">
                More Writing
              </h2>
              <Link
                to="/blog"
                className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[#2563EB] hover:underline"
              >
                <span>All Articles</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {relatedPosts.map((rel) => (
                <Link
                  key={rel.id}
                  to={`/blog/${rel.slug}`}
                  className="editorial-card group rounded-2xl p-4 transition-engineered hover:border-[#2563EB]/40"
                >
                  <p className="font-mono text-[10px] text-[#525866]">
                    {rel.reading_time_minutes} min read
                  </p>
                  <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold text-[#0F1115] group-hover:text-[#2563EB]">
                    {rel.title}
                  </h3>
                  {rel.excerpt && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-[#525866]">
                      {rel.excerpt}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </main>
  );
}
