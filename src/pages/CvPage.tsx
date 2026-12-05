import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Mail, Printer, ShieldCheck } from 'lucide-react';
import { isSafeHttpsUrl, supabase, type CvProfile } from '@/lib/supabase';
import { sanitizeRichHtml } from '@/utils/cvScrubber';
import { useComposer } from '@/context/ComposerContext';
import { usePortfolio } from '@/context/PortfolioContext';
import { CvSkeleton } from '@/components/Skeletons';
import { MediaViewerModal, type MediaViewerItem } from '@/components/MediaViewerModal';
import { toMaskedMediaUrl } from '@/utils/mediaUrl';
import { RevealBlock } from '@/components/MotionPrimitives';

export function CvPage() {
  const { openComposer } = useComposer();
  const { revision, getSection, isSectionVisible } = usePortfolio();
  const [profile, setProfile] = useState<CvProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeMedia, setActiveMedia] = useState<MediaViewerItem | null>(null);

  const cvSection = getSection('cv');
  const cvVisible = isSectionVisible('cv');

  useEffect(() => {
    let active = true;
    async function fetchPublishedCv() {
      setLoading(true);
      const { data, error } = await supabase
        .from('cv_profiles')
        .select('id, profile_title, version_label, pdf_url, scrubbed_html, is_published, updated_at')
        .eq('is_published', true)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (active) {
        if (error) {
          setErrorMsg(error.message);
        } else if (data) {
          setProfile(data as CvProfile);
        }
        setLoading(false);
      }
    }
    fetchPublishedCv();
    return () => {
      active = false;
    };
  }, [revision]);

  if (!cvVisible) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="editorial-card rounded-2xl p-10 text-center space-y-4">
          <h1 className="text-xl font-semibold text-[#0F1115]">
            Curriculum Vitae Hidden
          </h1>
          <p className="text-sm text-[#525866]">
            This page is currently hidden from public view via the Admin CMS.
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

  const sanitizedHtml = profile?.scrubbed_html
    ? sanitizeRichHtml(profile.scrubbed_html)
    : '';
  const maskedPdfUrl = toMaskedMediaUrl(profile?.pdf_url);
  const safePdfUrl = isSafeHttpsUrl(maskedPdfUrl) ? maskedPdfUrl : null;

  return (
    <main className="bg-[#F8F9FA] py-12 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {/* Action Bar (hidden during print) */}
        <div className="no-print mb-8 flex flex-col justify-between gap-4 border-b border-black/10 pb-6 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#0F1115] sm:text-4xl">
              {cvSection.title || 'Curriculum Vitae'}
            </h1>
            {cvSection.description_visible && cvSection.description ? (
              <p className="mt-1.5 text-sm text-[#4B5563]">{cvSection.description}</p>
            ) : null}
            <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs text-[#525866]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>Privacy-scrubbed web edition · Contact via Compose Mail</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isSectionVisible('in_site_mail') && (
              <button
                type="button"
                onClick={() => openComposer('CV / Role Inquiry')}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-black/12 bg-white px-4 py-2 text-xs font-medium text-[#0F1115] transition-engineered hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <Mail className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                <span>Contact Chanukya</span>
              </button>
            )}

            {safePdfUrl && (
              <button
                type="button"
                onClick={() =>
                  setActiveMedia({
                    url: safePdfUrl,
                    title: profile?.profile_title || 'Curriculum Vitae',
                    subtitle: profile?.version_label || 'View-Only PDF Edition',
                  })
                }
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-black/12 bg-white px-4 py-2 text-xs font-medium text-[#0F1115] transition-engineered hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <Eye className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                <span>View CV PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              disabled={!profile}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#0F1115] px-4 py-2 text-xs font-semibold text-white transition-engineered hover:bg-[#2563EB] disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print / Save as PDF</span>
            </button>
          </div>
        </div>

        {/* Document Container */}
        {loading ? (
          <CvSkeleton />
        ) : errorMsg ? (
          <div className="editorial-card rounded-2xl p-8 text-center text-sm text-red-600">
            Unable to load CV profile: {errorMsg}
          </div>
        ) : !profile ? (
          <div className="editorial-card rounded-2xl p-10 text-center">
            <p className="text-sm text-[#525866]">
              No published CV profile is currently available. Upload and publish a CV from
              the Admin CMS.
            </p>
          </div>
        ) : (
          <RevealBlock>
            <article className="print-document editorial-card rounded-2xl p-6 shadow-sm sm:p-10 md:p-12">
              <div
                className="prose-engineered"
                dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
              />
            </article>
          </RevealBlock>
        )}
        <MediaViewerModal item={activeMedia} onClose={() => setActiveMedia(null)} />
      </div>
    </main>
  );
}
