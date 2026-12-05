import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import {
  mapProjectRow,
  normalizeTechStack,
  supabase,
  type Project,
} from '@/lib/supabase';
import { usePortfolio } from '@/context/PortfolioContext';
import { ProjectCard } from '@/components/ProjectCard';
import { ProjectModal } from '@/components/ProjectModal';
import { ProjectCardSkeleton } from '@/components/Skeletons';
import { ParticleFlowCanvas, RevealBlock } from '@/components/MotionPrimitives';

export function ProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSkill = searchParams.get('skill') || '';
  const { revision, getSection, isSectionVisible } = usePortfolio();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState(initialSkill);
  const [activeProject, setActiveProject] = useState<Project | null>(null);

  const section = getSection('projects');
  const sectionVisible = isSectionVisible('projects');

  useEffect(() => {
    setSearchQuery(searchParams.get('skill') || '');
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    async function loadProjects() {
      setLoading(true);
      const { data, error } = await supabase.from('projects').select('*');

      if (active) {
        if (!error && Array.isArray(data)) {
          const mapped = data
            .map((r) => mapProjectRow(r as Record<string, unknown>))
            .filter((p) => p.is_visible)
            .sort((a, b) => a.display_order - b.display_order);
          setProjects(mapped);
        }
        setLoading(false);
      }
    }
    loadProjects();
    return () => {
      active = false;
    };
  }, [revision]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const p of projects) {
      if (p.category?.trim()) unique.add(p.category.trim());
    }
    return ['All', ...Array.from(unique)];
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((project) => {
      const catMatch =
        selectedCategory === 'All' || project.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      const stack = normalizeTechStack(project.tech_stack).join(' ').toLowerCase();
      return (
        project.title.toLowerCase().includes(q) ||
        project.short_description.toLowerCase().includes(q) ||
        (project.full_description || '').toLowerCase().includes(q) ||
        project.category.toLowerCase().includes(q) ||
        stack.includes(q)
      );
    });
  }, [projects, selectedCategory, searchQuery]);

  const handleClearSearch = () => {
    setSearchQuery('');
    if (searchParams.has('skill')) {
      searchParams.delete('skill');
      setSearchParams(searchParams, { replace: true });
    }
  };

  if (!sectionVisible) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="editorial-card rounded-2xl p-10 text-center space-y-4">
          <h1 className="text-xl font-semibold text-[#0F1115]">
            Projects Section Hidden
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
          <span className="inline-flex items-center rounded-full border border-[#2563EB]/20 bg-[#2563EB]/[0.07] px-3 py-1 font-mono text-[11px] font-medium text-[#2563EB]">
            Engineering Archive
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-[-0.03em] text-[#0F1115] sm:text-5xl">
            {section.title || 'Engineering Builds'}
          </h1>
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
              aria-label="Filter projects by category"
            >
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(cat)}
                    className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-medium transition-engineered ${
                      active
                        ? 'border-[#0F1115] bg-[#0F1115] text-white'
                        : 'border-black/10 bg-white text-[#4B5563] hover:border-black/25 hover:text-[#0F1115]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-80">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#525866]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, stack, or domain..."
                aria-label="Search projects"
                className="w-full rounded-full border border-black/10 bg-white py-2 pl-10 pr-9 text-sm text-[#0F1115] placeholder-[#9CA3AF] focus:border-[#2563EB] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#525866] hover:text-[#0F1115]"
                  aria-label="Clear search"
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
            <ProjectCardSkeleton tone="light" />
            <ProjectCardSkeleton tone="light" />
            <ProjectCardSkeleton tone="light" />
            <ProjectCardSkeleton tone="light" />
            <ProjectCardSkeleton tone="light" />
            <ProjectCardSkeleton tone="light" />
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="editorial-card rounded-2xl p-12 text-center">
            <p className="text-sm text-[#525866]">
              No visible builds match your current filter.
            </p>
            {(selectedCategory !== 'All' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  handleClearSearch();
                }}
                className="mt-4 rounded-full border border-black/15 bg-[#0F1115] px-5 py-2 text-xs font-semibold text-white transition-engineered hover:bg-[#2563EB]"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <RevealBlock>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredProjects.map((project, idx) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  index={idx}
                  tone="light"
                  onSelect={setActiveProject}
                />
              ))}
            </div>
          </RevealBlock>
        )}
      </section>

      <ProjectModal project={activeProject} onClose={() => setActiveProject(null)} />
    </main>
  );
}
