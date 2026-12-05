import { useEffect, useState } from 'react';
import { ExternalLink, Github, Mail, Maximize2, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { isSafeHttpsUrl, normalizeTechStack, type Project } from '@/lib/supabase';
import { useComposer } from '@/context/ComposerContext';
import { MediaViewerModal, type MediaViewerItem } from '@/components/MediaViewerModal';
import { toMaskedMediaUrl } from '@/utils/mediaUrl';
import fallbackEngineImg from '@/assets/images/project_distributed_engine_1795975760338.jpg';

interface ProjectModalProps {
  project: Project | null;
  onClose: () => void;
}

export function ProjectModal({ project, onClose }: ProjectModalProps) {
  const { openComposer } = useComposer();
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [expandedMedia, setExpandedMedia] = useState<MediaViewerItem | null>(null);

  useEffect(() => {
    setActiveImageIdx(0);
    setExpandedMedia(null);
  }, [project?.id]);

  useEffect(() => {
    if (!project || expandedMedia) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [project, expandedMedia, onClose]);

  if (!project) return null;

  const techList = normalizeTechStack(project.tech_stack);
  const rawGallery = [
    project.image_url || project.thumbnail_url,
    ...(Array.isArray(project.gallery_urls) ? project.gallery_urls : []),
  ]
    .map((url) => toMaskedMediaUrl(url))
    .filter((url): url is string => Boolean(url) && isSafeHttpsUrl(url));

  const images =
    rawGallery.length > 0
      ? Array.from(new Set(rawGallery))
      : [fallbackEngineImg];

  const safeLiveUrl = isSafeHttpsUrl(project.live_url) ? project.live_url : null;
  const safeGithubUrl = isSafeHttpsUrl(project.github_url) ? project.github_url : null;

  const handleInquire = () => {
    onClose();
    openComposer(`Project Inquiry: ${project.title}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onClick={onClose}
    >
      <div
        className="glass-panel relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] bg-[#111216]/90 px-6 py-4">
          <div className="min-w-0">
            <p className="font-mono text-xs text-[#9CA3AF]">
              {project.category}
              {project.status ? ` · ${project.status}` : ''}
            </p>
            <h2
              id="project-modal-title"
              className="mt-0.5 truncate text-xl font-semibold tracking-tight text-[#F3F4F6]"
            >
              {project.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#0A0B0E] text-[#9CA3AF] transition-engineered hover:border-white/25 hover:text-[#F3F4F6] focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
            aria-label="Close project details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto p-6 space-y-6">
          {/* Screenshot gallery */}
          <div className="relative overflow-hidden rounded-lg border border-white/[0.08] bg-[#0A0A0C]">
            <div className="group relative aspect-[16/9] w-full">
              <img
                src={images[activeImageIdx] || images[0]}
                alt={`${project.title} screenshot ${activeImageIdx + 1}`}
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover select-none"
              />
              <button
                type="button"
                onClick={() =>
                  setExpandedMedia({
                    url: images[activeImageIdx] || images[0],
                    title: project.title,
                    subtitle: `${project.category} · Screenshot ${activeImageIdx + 1} / ${images.length}`,
                  })
                }
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0B0E]/85 px-3 py-1.5 font-mono text-[11px] text-[#F3F4F6] opacity-90 transition-engineered hover:border-[#60A5FA]/60 hover:text-[#60A5FA]"
                aria-label="Open full-size media viewer"
              >
                <Maximize2 className="h-3 w-3" aria-hidden="true" />
                <span>Inspect</span>
              </button>
            </div>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length)
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 rounded-md border border-white/10 bg-[#0A0A0C]/80 p-2 text-[#F3F4F6] hover:border-white/30"
                  aria-label="Previous screenshot"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImageIdx((prev) => (prev + 1) % images.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-white/10 bg-[#0A0A0C]/80 p-2 text-[#F3F4F6] hover:border-white/30"
                  aria-label="Next screenshot"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <div className="flex items-center justify-center gap-2 border-t border-white/[0.08] bg-[#111216] py-2 font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                  <span>
                    Image {activeImageIdx + 1} / {images.length}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Summary & Description */}
          <div className="space-y-4">
            {project.description_visible && (
              <div>
                <h3 className="text-sm font-semibold text-[#F3F4F6]">Overview</h3>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#D1D5DB]">
                  {project.full_description ||
                    project.description ||
                    project.short_description ||
                    project.summary}
                </p>
              </div>
            )}

            {project.description_visible && project.architecture_notes && (
              <div className="border-t border-white/[0.08] pt-4">
                <h3 className="text-sm font-semibold text-[#F3F4F6]">
                  Architecture &amp; Engineering Notes
                </h3>
                <p className="mt-1.5 whitespace-pre-line font-mono text-xs leading-relaxed text-[#9CA3AF]">
                  {project.architecture_notes}
                </p>
              </div>
            )}

            {techList.length > 0 && (
              <div className="border-t border-white/[0.08] pt-4">
                <h3 className="text-sm font-semibold text-[#F3F4F6]">Stack</h3>
                <p className="mt-1.5 font-mono text-xs leading-relaxed text-[#9CA3AF]">
                  {techList.join(' · ')}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#111216]/90 px-6 py-4">
          <div className="flex flex-wrap items-center gap-3">
            {safeLiveUrl && (
              <a
                href={safeLiveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.14] bg-[#0A0B0E] px-4 py-2 text-xs font-medium text-[#F3F4F6] transition-engineered hover:border-white/30"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                <span>Live Deployment</span>
              </a>
            )}
            {safeGithubUrl && (
              <a
                href={safeGithubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.14] bg-[#0A0B0E] px-4 py-2 text-xs font-medium text-[#F3F4F6] transition-engineered hover:border-white/30"
              >
                <Github className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Source Repository</span>
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={handleInquire}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-engineered hover:bg-[#3B82F6]"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Inquire About Build</span>
          </button>
        </div>
      </div>
      <MediaViewerModal item={expandedMedia} onClose={() => setExpandedMedia(null)} />
    </div>
  );
}
