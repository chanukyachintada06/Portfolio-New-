import { useEffect, useId, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { TURNSTILE_SITE_KEY } from '@/lib/supabase';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'dark' | 'light' | 'auto';
          size?: 'normal' | 'compact' | 'flexible';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

interface TurnstileWidgetProps {
  onVerify: (token: string | null) => void;
  resetSignal?: number;
  compact?: boolean;
  widgetId?: string;
}

export function TurnstileWidget({
  onVerify,
  resetSignal = 0,
  compact = false,
  widgetId,
}: TurnstileWidgetProps) {
  const reactId = useId();
  const containerId = widgetId || `turnstile-widget-${reactId.replace(/:/g, '')}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onVerifyRef = useRef(onVerify);
  onVerifyRef.current = onVerify;

  const [fallbackChecked, setFallbackChecked] = useState(false);
  const hasSiteKey = Boolean(TURNSTILE_SITE_KEY.trim());

  useEffect(() => {
    if (!hasSiteKey) {
      setFallbackChecked(false);
      onVerifyRef.current(null);
      return;
    }

    let cancelled = false;
    let pollTimer: number | undefined;

    const mountWidget = () => {
      const container = containerRef.current;
      if (cancelled || !container || !window.turnstile) return;

      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore cleanup failure
        }
        widgetIdRef.current = null;
      }

      container.innerHTML = '';
      widgetIdRef.current = window.turnstile.render(container, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'dark',
        size: compact ? 'flexible' : 'normal',
        callback: (token: string) => onVerifyRef.current(token),
        'expired-callback': () => onVerifyRef.current(null),
        'error-callback': () => onVerifyRef.current(null),
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      pollTimer = window.setInterval(() => {
        if (window.turnstile) {
          window.clearInterval(pollTimer);
          mountWidget();
        }
      }, 200);
    }

    return () => {
      cancelled = true;
      if (pollTimer) window.clearInterval(pollTimer);
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore cleanup failure
        }
        widgetIdRef.current = null;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
      onVerifyRef.current(null);
    };
  }, [hasSiteKey, compact]);

  useEffect(() => {
    if (resetSignal === 0) return;
    if (hasSiteKey && widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // ignore reset error
      }
      onVerifyRef.current(null);
    } else {
      setFallbackChecked(false);
      onVerifyRef.current(null);
    }
  }, [resetSignal, hasSiteKey]);

  if (!hasSiteKey) {
    return (
      <label
        htmlFor={`${containerId}-fallback`}
        className={`flex cursor-pointer items-center justify-between gap-3 rounded-md border border-white/[0.08] bg-[#111216] ${
          compact ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-xs'
        } text-[#9CA3AF] select-none transition-engineered hover:border-white/20`}
      >
        <span className="flex items-center gap-2.5">
          <input
            id={`${containerId}-fallback`}
            type="checkbox"
            checked={fallbackChecked}
            onChange={(e) => {
              const checked = e.target.checked;
              setFallbackChecked(checked);
              onVerifyRef.current(checked ? 'turnstile-preview-verified' : null);
            }}
            className="h-4 w-4 rounded border-white/20 bg-[#0A0A0C] accent-[#3B82F6]"
          />
          <span className="text-[#F3F4F6]">Verify human submission</span>
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#9CA3AF]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#3B82F6]" aria-hidden="true" />
          Turnstile
        </span>
      </label>
    );
  }

  return <div id={containerId} ref={containerRef} className="min-h-[65px]" />;
}
