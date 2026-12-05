import { useState } from 'react';
import { ArrowUpRight, Layers } from 'lucide-react';
import { isSafeHttpsUrl, normalizeTechStack, type Project } from '@/lib/supabase';
import { toMaskedMediaUrl } from '@/utils/mediaUrl';
import { CursorGlowCard } from '@/components/MotionPrimitives';
import fallbackEngineImg from '@/assets/images/project_distributed_engine_1795975760338.jpg';
import fallbackEdgeImg from '@/assets/images/project_edge_runtime_1795975761502.jpg';
import fallbackWorkbenchImg from '@/assets/images/project_workbench_ui_1795975760531.jpg';

const FALLBACK_IMAGES = [fallbackEngineImg, fallbackEdgeImg, fallbackWorkbenchImg];

interface ProjectCardProps {
  project: Project;
  index?: number;
  highlighted?: boolean;
  dimmed?: boolean;
  tone?: 'light' | 'dark';
  className?: string;
  onSelect: (project: Project) => void;
}

export function ProjectCard({
  project,
  index = 0,
  highlighted = false,
  dimmed = false,
  tone = 'light',
  className = '',
  onSelect,
}: ProjectCardProps) {
  const [imgError, setImgError] = useState(false);
  const techList = normalizeTechStack(project.tech_stack);
  const rawThumb = project.image_url || project.thumbnail_url;
  const maskedThumb = rawThumb ? toMaskedMediaUrl(rawThumb) : '';
  const candidateThumb =
    maskedThumb && isSafeHttpsUrl(maskedThumb)
      ? maskedThumb
      : FALLBACK_IMAGES[index % FALLBACK_IMAGES.length];

  const isDark = tone === 'dark';

  const containerClasses = isDark
    ? `dark-showcase-card hover:border-white/25 ${
        highlighted ? 'border-[#3B82F6]/70 ring-1 ring-[#3B82F6]/35' : ''
      }`
    : `editorial-card hover:border-black/25 hover:shadow-lg ${
        highlighted ? 'border-[#2563EB]/70 ring-1 ring-[#2563EB]/25' : ''
      }`;

  return (
    <CursorGlowCard
      tone={tone}
      className={`flex flex-col rounded-2xl ${containerClasses} ${
        dimmed ? 'opacity-45 hover:opacity-90' : ''
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => onSelect(project)}
        className={`relative z-10 flex flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${
          isDark
            ? 'focus-visible:outline-[#60A5FA]'
            : 'focus-visible:outline-[#2563EB]'
        }`}
      >
        <div
          className={`relative aspect-[16/10] w-full overflow-hidden border-b ${
            isDark
              ? 'border-white/10 bg-[#0A0B0E]'
              : 'border-black/10 bg-[#F8F9FA]'
          }`}
        >
          {!imgError ? (
            <img
              src={candidateThumb}
              alt={`${project.title} preview`}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full select-none object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center ${
                isDark ? 'bg-[#111216]' : 'bg-[#F8F9FA]'
              }`}
            >
              <Layers
                className={`h-6 w-6 ${isDark ? 'text-[#9CA3AF]' : 'text-[#525866]'}`}
                aria-hidden="true"
              />
              <span
                className={`text-xs font-medium ${
                  isDark ? 'text-[#9CA3AF]' : 'text-[#525866]'
                }`}
              >
                {project.title}
              </span>
            </div>
          )}
          <div
            className={`pointer-events-none absolute inset-0 ${
              isDark
                ? 'bg-gradient-to-t from-[#0A0B0E]/75 via-transparent to-transparent'
                : 'bg-gradient-to-t from-black/15 via-transparent to-transparent'
            }`}
          />
        </div>

        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <div
            className={`flex items-center justify-between gap-2 font-mono text-[11px] ${
              isDark ? 'text-[#9CA3AF]' : 'text-[#525866]'
            }`}
          >
            <span className="truncate">
              {project.category}
              {project.status ? ` · ${project.status}` : ''}
            </span>
            <ArrowUpRight
              className={`h-4 w-4 shrink-0 transition-engineered group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                isDark
                  ? 'text-[#9CA3AF] group-hover:text-[#60A5FA]'
                  : 'text-[#525866] group-hover:text-[#2563EB]'
              }`}
              aria-hidden="true"
            />
          </div>

          <h3
            className={`mt-2.5 text-lg font-semibold tracking-tight transition-engineered ${
              isDark
                ? 'text-[#F4F5F7] group-hover:text-[#60A5FA]'
                : 'text-[#0F1115] group-hover:text-[#2563EB]'
            }`}
          >
            {project.title}
          </h3>

          {project.description_visible &&
            (project.short_description || project.short_summary || project.summary) && (
              <p
                className={`mt-2 line-clamp-2 flex-1 text-sm leading-relaxed ${
                  isDark ? 'text-[#9CA3AF]' : 'text-[#4B5563]'
                }`}
              >
                {project.short_description || project.short_summary || project.summary}
              </p>
            )}

          {techList.length > 0 && (
            <p
              className={`mt-4 border-t pt-3 font-mono text-[11px] leading-relaxed ${
                isDark
                  ? 'border-white/[0.08] text-[#9CA3AF]'
                  : 'border-black/[0.08] text-[#525866]'
              }`}
            >
              {techList.slice(0, 5).join(' · ')}
            </p>
          )}
        </div>
      </button>
    </CursorGlowCard>
  );
}
