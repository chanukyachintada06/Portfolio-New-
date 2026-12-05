import { useId } from 'react';
import { TurnstileWidget } from '@/components/TurnstileWidget';

interface PolicyConsentAndTurnstileProps {
  acceptedPrivacy: boolean;
  acceptedTerms: boolean;
  onAcceptedPrivacyChange: (checked: boolean) => void;
  onAcceptedTermsChange: (checked: boolean) => void;
  onVerify: (token: string | null) => void;
  resetSignal?: number;
  widgetId: string;
  compact?: boolean;
}

export function PolicyConsentAndTurnstile({
  acceptedPrivacy,
  acceptedTerms,
  onAcceptedPrivacyChange,
  onAcceptedTermsChange,
  onVerify,
  resetSignal = 0,
  widgetId,
  compact = false,
}: PolicyConsentAndTurnstileProps) {
  const reactId = useId();
  const privacyId = `${reactId}-privacy`;
  const termsId = `${reactId}-terms`;
  const bothAccepted = acceptedPrivacy && acceptedTerms;

  const handlePrivacyToggle = (checked: boolean) => {
    onAcceptedPrivacyChange(checked);
    if (!checked || !acceptedTerms) {
      onVerify(null);
    }
  };

  const handleTermsToggle = (checked: boolean) => {
    onAcceptedTermsChange(checked);
    if (!acceptedPrivacy || !checked) {
      onVerify(null);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className={compact ? 'space-y-1.5 text-[11px]' : 'space-y-2 text-xs'}>
        <label
          htmlFor={privacyId}
          className="flex cursor-pointer items-start gap-2.5 text-[#D1D5DB] select-none"
        >
          <input
            id={privacyId}
            type="checkbox"
            checked={acceptedPrivacy}
            onChange={(e) => handlePrivacyToggle(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-white/25 bg-[#0A0B0E] accent-[#3B82F6]"
          />
          <span className="leading-snug">
            I have read and accept the{' '}
            <a
              href="/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#60A5FA] underline underline-offset-2 hover:text-[#93C5FD]"
            >
              Data Privacy Policy
            </a>
            .
          </span>
        </label>

        <label
          htmlFor={termsId}
          className="flex cursor-pointer items-start gap-2.5 text-[#D1D5DB] select-none"
        >
          <input
            id={termsId}
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => handleTermsToggle(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-white/25 bg-[#0A0B0E] accent-[#3B82F6]"
          />
          <span className="leading-snug">
            I accept the{' '}
            <a
              href="/terms-and-conditions"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#60A5FA] underline underline-offset-2 hover:text-[#93C5FD]"
            >
              Terms and Conditions
            </a>
            .
          </span>
        </label>
      </div>

      {bothAccepted && (
        <div className="pt-1">
          <TurnstileWidget
            widgetId={widgetId}
            onVerify={onVerify}
            resetSignal={resetSignal}
            compact={compact}
          />
        </div>
      )}
    </div>
  );
}
