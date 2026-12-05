import { useEffect, useRef } from 'react';
import { MessageSquare } from 'lucide-react';
import type { BlogGiscusConfig } from '@/types/portfolio';

interface GiscusCommentsProps {
  config: BlogGiscusConfig | null;
  postSlug: string;
  allowComments: boolean;
}

export function GiscusComments({
  config,
  postSlug,
  allowComments,
}: GiscusCommentsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const repo = config?.repo?.trim() || '';
  const repoId = config?.repo_id?.trim() || '';
  const category = config?.category?.trim() || 'Announcements';
  const categoryId = config?.category_id?.trim() || '';

  const shouldRender =
    Boolean(allowComments) &&
    Boolean(config?.enabled) &&
    Boolean(repo) &&
    Boolean(repoId) &&
    Boolean(categoryId);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = '';

    if (!shouldRender) return;

    const script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-repo', repo);
    script.setAttribute('data-repo-id', repoId);
    script.setAttribute('data-category', category);
    script.setAttribute('data-category-id', categoryId);
    script.setAttribute('data-mapping', 'pathname');
    script.setAttribute('data-strict', '0');
    script.setAttribute('data-reactions-enabled', '1');
    script.setAttribute('data-emit-metadata', '0');
    script.setAttribute('data-input-position', 'bottom');
    script.setAttribute('data-theme', 'light');
    script.setAttribute('data-lang', 'en');
    container.appendChild(script);

    return () => {
      container.innerHTML = '';
    };
  }, [shouldRender, repo, repoId, category, categoryId, postSlug]);

  if (!shouldRender) return null;

  return (
    <section
      aria-label="Article discussion"
      className="mt-12 border-t border-black/10 pt-10"
    >
      <div className="mb-6 flex items-center gap-2.5">
        <MessageSquare className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
        <h2 className="text-lg font-bold tracking-tight text-[#0F1115]">
          Discussion
        </h2>
      </div>
      <div
        ref={containerRef}
        className="rounded-2xl border border-black/10 bg-[#F8F9FA] p-4 sm:p-6"
      />
    </section>
  );
}
