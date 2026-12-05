import { useEffect } from 'react';
import { FileText, Image as ImageIcon, X } from 'lucide-react';
import { isPdfAssetUrl, toMaskedMediaUrl } from '@/utils/mediaUrl';

export interface MediaViewerItem {
  url: string;
  title: string;
  subtitle?: string | null;
}

interface MediaViewerModalProps {
  item: MediaViewerItem | null;
  onClose: () => void;
}

export function MediaViewerModal({ item, onClose }: MediaViewerModalProps) {
  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const maskedUrl = toMaskedMediaUrl(item.url);
  const isPdf = isPdfAssetUrl(maskedUrl);
  const pdfViewerSrc = isPdf
    ? `${maskedUrl}${maskedUrl.includes('#') ? '&' : '#'}toolbar=0&navpanes=0`
    : maskedUrl;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-viewer-title"
      onClick={onClose}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="glass-panel flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] bg-[#111216]/95 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {isPdf ? (
              <FileText className="h-4 w-4 shrink-0 text-[#60A5FA]" aria-hidden="true" />
            ) : (
              <ImageIcon className="h-4 w-4 shrink-0 text-[#60A5FA]" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <h2
                id="media-viewer-title"
                className="truncate text-sm font-semibold text-[#F3F4F6]"
              >
                {item.title}
              </h2>
              {item.subtitle && (
                <p className="truncate font-mono text-[11px] text-[#9CA3AF]">
                  {item.subtitle}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#0A0B0E] text-[#9CA3AF] transition-engineered hover:border-white/25 hover:text-[#F3F4F6] focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
            aria-label="Close document viewer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="flex-1 overflow-auto bg-[#0A0A0C] p-3 sm:p-4 select-none"
          onContextMenu={(e) => e.preventDefault()}
        >
          {isPdf ? (
            <iframe
              src={pdfViewerSrc}
              title={item.title}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="h-[74vh] w-full rounded-lg border border-white/[0.08] bg-[#111216]"
            />
          ) : (
            <div
              className="relative flex min-h-[40vh] items-center justify-center select-none"
              onContextMenu={(e) => e.preventDefault()}
            >
              <img
                src={maskedUrl}
                alt={item.title}
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                className="max-h-[74vh] w-auto max-w-full rounded-lg border border-white/[0.08] object-contain pointer-events-none select-none"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
