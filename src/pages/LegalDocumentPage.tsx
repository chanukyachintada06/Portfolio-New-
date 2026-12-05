import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Scale, ShieldCheck } from 'lucide-react';
import {
  DEFAULT_LEGAL_DOCUMENTS,
  supabase,
  type LegalDocument,
} from '@/lib/supabase';
import { useComposer } from '@/context/ComposerContext';
import { usePortfolio } from '@/context/PortfolioContext';
import { ParticleFlowCanvas, RevealBlock } from '@/components/MotionPrimitives';

interface LegalDocumentPageProps {
  fixedSlug?: string;
}

function renderPolicyBlocks(content: string) {
  const lines = content.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    elements.push(
      <ul key={`list-${keyPrefix}`} className="my-4 space-y-2 pl-5 list-disc text-[#374151]">
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {renderInlineEmphasis(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    if (line.startsWith('## ')) {
      flushList(idx);
      elements.push(
        <h2
          key={`h2-${idx}`}
          className="mt-8 border-b border-black/10 pb-2 text-xl font-bold tracking-tight text-[#0F1115] first:mt-0"
        >
          {line.slice(3).trim()}
        </h2>
      );
      return;
    }

    if (line.startsWith('### ')) {
      flushList(idx);
      elements.push(
        <h3
          key={`h3-${idx}`}
          className="mt-6 text-base font-semibold tracking-tight text-[#0F1115]"
        >
          {line.slice(4).trim()}
        </h3>
      );
      return;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2).trim());
      return;
    }

    flushList(idx);
    elements.push(
      <p key={`p-${idx}`} className="mt-3 text-sm leading-relaxed text-[#374151] sm:text-base">
        {renderInlineEmphasis(line)}
      </p>
    );
  });

  flushList(lines.length);
  return elements;
}

function renderInlineEmphasis(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0F1115]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function LegalDocumentPage({ fixedSlug }: LegalDocumentPageProps) {
  const { slug: paramSlug } = useParams<{ slug: string }>();
  const activeSlug = (fixedSlug || paramSlug || 'privacy-policy').trim().toLowerCase();
  const { openComposer } = useComposer();
  const { isSectionVisible } = usePortfolio();

  const [doc, setDoc] = useState<LegalDocument | null>(() =>
    DEFAULT_LEGAL_DOCUMENTS.find((d) => d.slug === activeSlug) || null
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const fallback =
      DEFAULT_LEGAL_DOCUMENTS.find((d) => d.slug === activeSlug) || null;
    setDoc(fallback);

    async function fetchPolicy() {
      setLoading(true);
      const { data, error } = await supabase
        .from('legal_documents')
        .select('slug, title, subtitle, content, is_published, updated_at')
        .eq('slug', activeSlug)
        .eq('is_published', true)
        .maybeSingle();

      if (!active) return;

      if (!error && data) {
        setDoc(data as LegalDocument);
      } else if (!error && !data) {
        setDoc(fallback);
      }
      setLoading(false);
    }

    fetchPolicy();
    return () => {
      active = false;
    };
  }, [activeSlug]);

  if (!loading && !doc) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="editorial-card rounded-2xl p-10 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#0F1115]">
            Policy Document Not Found
          </h1>
          <p className="text-sm text-[#525866]">
            The requested legal document is unavailable or currently unpublished.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-[#0F1115] px-5 py-2.5 text-xs font-semibold text-white transition-engineered hover:bg-[#2563EB]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return Home</span>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-[#FFFFFF]">
      <section className="relative overflow-hidden border-b border-black/10 bg-[#F8F9FA]">
        <ParticleFlowCanvas variant="light-dots" className="opacity-60" />
        <div className="relative mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-medium text-[#374151] transition-engineered hover:border-black/25 hover:text-[#0F1115]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Portfolio</span>
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/20 bg-[#2563EB]/[0.07] px-3 py-1 font-mono text-[11px] font-medium text-[#2563EB]">
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Legal &amp; Compliance</span>
            </span>
          </div>

          <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] text-[#0F1115] sm:text-5xl">
            {doc?.title || 'Loading policy...'}
          </h1>

          {doc?.subtitle && (
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#4B5563]">
              {doc.subtitle}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-4 font-mono text-xs text-[#525866]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>Chanukya Chintada</span>
            </span>
            {doc?.updated_at && (
              <span>
                · Last updated {new Date(doc.updated_at).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <RevealBlock>
          <article className="editorial-card rounded-2xl p-6 sm:p-10 md:p-12">
            {loading && !doc ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-6 w-48 rounded bg-black/[0.06]" />
                <div className="h-4 w-full rounded bg-black/[0.04]" />
                <div className="h-4 w-5/6 rounded bg-black/[0.04]" />
              </div>
            ) : (
              <div>{renderPolicyBlocks(doc?.content || '')}</div>
            )}

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-6">
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#525866]">
                <Link
                  to="/privacy-policy"
                  className={`transition-colors hover:text-[#2563EB] ${
                    activeSlug === 'privacy-policy' ? 'text-[#2563EB] underline underline-offset-4' : ''
                  }`}
                >
                  Data Privacy Policy
                </Link>
                <span>·</span>
                <Link
                  to="/terms-and-conditions"
                  className={`transition-colors hover:text-[#2563EB] ${
                    activeSlug === 'terms-and-conditions' ? 'text-[#2563EB] underline underline-offset-4' : ''
                  }`}
                >
                  Terms &amp; Conditions
                </Link>
                <span>·</span>
                <Link
                  to="/information-sharing"
                  className={`transition-colors hover:text-[#2563EB] ${
                    activeSlug === 'information-sharing' ? 'text-[#2563EB] underline underline-offset-4' : ''
                  }`}
                >
                  Information Sharing
                </Link>
              </div>

              {isSectionVisible('in_site_mail') && (
                <button
                  type="button"
                  onClick={() => openComposer(`Policy Inquiry: ${doc?.title || activeSlug}`)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0F1115] px-4 py-2 text-xs font-semibold text-white transition-engineered hover:bg-[#2563EB]"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Compose Mail</span>
                </button>
              )}
            </div>
          </article>
        </RevealBlock>
      </section>
    </main>
  );
}
