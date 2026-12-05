interface SkeletonProps {
  tone?: 'light' | 'dark';
}

export function ProjectCardSkeleton({ tone = 'light' }: SkeletonProps) {
  const isDark = tone === 'dark';
  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl p-4 animate-pulse ${
        isDark
          ? 'border border-white/10 bg-[#111216]'
          : 'border border-black/10 bg-white'
      }`}
    >
      <div
        className={`aspect-[16/10] w-full rounded-xl ${
          isDark ? 'bg-white/[0.06]' : 'bg-black/[0.05]'
        }`}
      />
      <div
        className={`mt-4 h-5 w-2/3 rounded ${
          isDark ? 'bg-white/[0.08]' : 'bg-black/[0.07]'
        }`}
      />
      <div
        className={`mt-2 h-4 w-full rounded ${
          isDark ? 'bg-white/[0.05]' : 'bg-black/[0.05]'
        }`}
      />
      <div
        className={`mt-1.5 h-4 w-4/5 rounded ${
          isDark ? 'bg-white/[0.05]' : 'bg-black/[0.05]'
        }`}
      />
      <div
        className={`mt-4 h-3 w-1/2 rounded ${
          isDark ? 'bg-white/[0.05]' : 'bg-black/[0.04]'
        }`}
      />
    </div>
  );
}

export function SkillsSkeleton() {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 animate-pulse">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="rounded-2xl border border-black/10 bg-white p-5"
        >
          <div className="h-4 w-32 rounded bg-black/[0.07]" />
          <div className="mt-4 flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((chip) => (
              <div key={chip} className="h-8 w-20 rounded-full bg-black/[0.05]" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function TimelineSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      {[1, 2].map((item) => (
        <div
          key={item}
          className="rounded-2xl border border-black/10 bg-white p-6"
        >
          <div className="h-5 w-48 rounded bg-black/[0.07]" />
          <div className="mt-2 h-4 w-36 rounded bg-black/[0.05]" />
          <div className="mt-4 h-4 w-full rounded bg-black/[0.05]" />
          <div className="mt-2 h-4 w-5/6 rounded bg-black/[0.04]" />
        </div>
      ))}
    </div>
  );
}

export function CvSkeleton() {
  return (
    <div className="rounded-2xl border border-black/10 bg-white p-8 sm:p-12 animate-pulse space-y-6">
      <div className="h-8 w-64 rounded bg-black/[0.07]" />
      <div className="h-4 w-48 rounded bg-black/[0.05]" />
      <div className="border-t border-black/10 pt-6 space-y-3">
        <div className="h-4 w-full rounded bg-black/[0.05]" />
        <div className="h-4 w-11/12 rounded bg-black/[0.05]" />
        <div className="h-4 w-4/5 rounded bg-black/[0.04]" />
      </div>
      <div className="border-t border-black/10 pt-6 space-y-3">
        <div className="h-5 w-40 rounded bg-black/[0.07]" />
        <div className="h-4 w-full rounded bg-black/[0.05]" />
        <div className="h-4 w-10/12 rounded bg-black/[0.04]" />
      </div>
    </div>
  );
}
