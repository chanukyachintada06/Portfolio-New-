import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bold,
  Code,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Paperclip,
  Send,
  Smile,
  Trash2,
  Type,
  Underline,
  X,
} from 'lucide-react';
import {
  STORAGE_BUCKETS,
  countWords,
  isSafeHttpsUrl,
  submitPortfolioMessage,
  supabase,
} from '@/lib/supabase';
import { sanitizeRichHtml } from '@/utils/cvScrubber';
import { useComposer } from '@/context/ComposerContext';
import { PolicyConsentAndTurnstile } from '@/components/PolicyConsentAndTurnstile';

const MAX_WORDS = 2000;
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_ATTACHMENT_EXTS = new Set([
  'pdf',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'txt',
  'zip',
  'docx',
]);
const EMOJIS = ['👋', '🚀', '⚡', '🛠️', '📐', '✅', '💬', '📄', '🔍', '🙏'];

interface AttachedFile {
  name: string;
  size: number;
  path: string;
}

export function GmailComposer() {
  const {
    isOpen,
    isMinimized,
    isMaximized,
    prefillSubject,
    closeComposer,
    toggleMinimize,
    toggleMaximize,
    setPrefillSubject,
    pushToast,
  } = useComposer();

  const [fromEmail, setFromEmail] = useState('');
  const [cc, setCc] = useState('');
  const [bcc, setBcc] = useState('');
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [subject, setSubject] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [showFormatting, setShowFormatting] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkLabel, setLinkLabel] = useState('');
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [sending, setSending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (prefillSubject) {
      setSubject(prefillSubject);
    }
  }, [prefillSubject]);

  const handleTurnstileVerify = useCallback((token: string | null) => {
    setTurnstileToken(token);
  }, []);

  const syncWordCount = () => {
    const text = editorRef.current?.innerText || '';
    setWordCount(countWords(text));
  };

  const execFormat = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    syncWordCount();
  };

  const insertInlineCode = () => {
    editorRef.current?.focus();
    const selection = window.getSelection();
    const selectedText = selection?.toString() || 'code';
    const safeText = selectedText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    document.execCommand('insertHTML', false, `<code>${safeText}</code>&nbsp;`);
    syncWordCount();
  };

  const handleInsertLink = () => {
    const trimmed = linkUrl.trim();
    if (!isSafeHttpsUrl(trimmed) || !trimmed.startsWith('https://')) {
      setErrorText('Links must start with https://');
      return;
    }
    setErrorText(null);
    editorRef.current?.focus();
    const label = (linkLabel.trim() || trimmed)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    document.execCommand(
      'insertHTML',
      false,
      `<a href="${trimmed}" target="_blank" rel="noopener noreferrer">${label}</a>&nbsp;`
    );
    setLinkUrl('https://');
    setLinkLabel('');
    setShowLinkInput(false);
    syncWordCount();
  };

  const handleInsertEmoji = (emoji: string) => {
    editorRef.current?.focus();
    document.execCommand('insertText', false, emoji);
    setShowEmojiPicker(false);
    syncWordCount();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) {
      setErrorText('Attachment exceeds the 5MB file size limit.');
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_ATTACHMENT_EXTS.has(ext)) {
      setErrorText(
        'Unsupported file type. Allowed: PDF, PNG, JPG, WEBP, TXT, ZIP, DOCX.'
      );
      return;
    }

    setErrorText(null);
    setUploadingFile(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const uniqueId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}`;
      const storagePath = `attachments/${uniqueId}-${safeName}`;

      const { error } = await supabase.storage
        .from(STORAGE_BUCKETS.MAIL_ATTACHMENTS)
        .upload(storagePath, file, {
          upsert: false,
          contentType: file.type || undefined,
        });

      if (error) {
        throw error;
      }

      setAttachments((prev) => [
        ...prev,
        { name: file.name, size: file.size, path: storagePath },
      ]);
      pushToast('success', `Attached ${file.name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to upload attachment';
      setErrorText(msg);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDiscard = () => {
    setFromEmail('');
    setCc('');
    setBcc('');
    setShowCc(false);
    setShowBcc(false);
    setSubject('');
    setPrefillSubject('');
    setAttachments([]);
    setErrorText(null);
    if (editorRef.current) editorRef.current.innerHTML = '';
    setWordCount(0);
    setAcceptedPrivacy(false);
    setAcceptedTerms(false);
    setTurnstileToken(null);
    setTurnstileReset((n) => n + 1);
    closeComposer();
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);

    const emailTrimmed = fromEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setErrorText('Please enter a valid sender email address.');
      return;
    }

    if (!subject.trim()) {
      setErrorText('Please include a subject line.');
      return;
    }

    const rawHtml = editorRef.current?.innerHTML || '';
    const plainText = (editorRef.current?.innerText || '').trim();
    const currentWords = countWords(plainText);

    if (currentWords === 0) {
      setErrorText('Message body cannot be empty.');
      return;
    }

    if (currentWords > MAX_WORDS) {
      setErrorText(`Message exceeds the ${MAX_WORDS.toLocaleString()}-word limit.`);
      return;
    }

    if (!acceptedPrivacy || !acceptedTerms) {
      setErrorText('Please accept the Data Privacy Policy and Terms and Conditions.');
      return;
    }

    if (!turnstileToken) {
      setErrorText('Please complete the verification check before sending.');
      return;
    }

    setSending(true);
    try {
      const sanitizedBody = sanitizeRichHtml(rawHtml);

      await submitPortfolioMessage({
        channel: 'mail',
        source: 'gmail_composer',
        sender_email: emailTrimmed,
        cc: cc.trim() || null,
        bcc: bcc.trim() || null,
        subject: subject.trim(),
        body_html: sanitizedBody,
        body_text: plainText,
        attachment_paths: attachments.map((a) => a.path),
        turnstile_token: turnstileToken,
      });

      pushToast('success', 'Message delivered to Chanukya Chintada.');
      handleDiscard();
    } catch (err) {
      console.error('[GmailComposer] Submission failed:', err);
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to send message right now. Please try again.';
      setErrorText(msg);
      setTurnstileToken(null);
      setTurnstileReset((n) => n + 1);
    } finally {
      setSending(false);
    }
  };

  if (!isOpen) return null;

  // Minimized bottom-right dock bar
  if (isMinimized) {
    return (
      <div className="no-print fixed bottom-0 right-5 z-50 w-72 overflow-hidden rounded-t-lg border border-b-0 border-white/[0.12] bg-[#111216] shadow-2xl">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <button
            type="button"
            onClick={toggleMinimize}
            className="flex-1 truncate text-left text-xs font-semibold text-[#F3F4F6] hover:text-[#60A5FA]"
          >
            {subject.trim() ? subject : 'New Message'}
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleMinimize}
              className="rounded p-1 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-[#F3F4F6]"
              aria-label="Restore composer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={closeComposer}
              className="rounded p-1 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-[#F3F4F6]"
              aria-label="Close composer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const containerClasses = isMaximized
    ? 'fixed inset-4 sm:inset-8 z-50 flex flex-col overflow-hidden rounded-xl border border-white/[0.12] bg-[#111216] shadow-2xl'
    : 'fixed bottom-0 right-0 sm:right-5 z-50 flex h-[560px] max-h-[90vh] w-full sm:w-[520px] flex-col overflow-hidden sm:rounded-t-xl border border-white/[0.12] bg-[#111216] shadow-2xl';

  return (
    <div className={`no-print ${containerClasses}`} role="dialog" aria-label="New Message">
      {/* Title bar */}
      <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#16181D] px-4 py-2.5">
        <span className="text-xs font-semibold tracking-tight text-[#F3F4F6]">
          New Message
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleMinimize}
            className="rounded p-1.5 text-[#9CA3AF] transition-engineered hover:bg-white/[0.06] hover:text-[#F3F4F6]"
            aria-label="Minimize composer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleMaximize}
            className="rounded p-1.5 text-[#9CA3AF] transition-engineered hover:bg-white/[0.06] hover:text-[#F3F4F6]"
            aria-label={isMaximized ? 'Restore window size' : 'Maximize composer'}
          >
            {isMaximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={closeComposer}
            className="rounded p-1.5 text-[#9CA3AF] transition-engineered hover:bg-white/[0.06] hover:text-[#F3F4F6]"
            aria-label="Close composer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <form onSubmit={handleSend} className="flex flex-1 flex-col overflow-hidden">
        {/* Recipient & Header Fields */}
        <div className="divide-y divide-white/[0.06] border-b border-white/[0.08] text-xs">
          {/* Locked To Recipient */}
          <div className="flex items-center justify-between gap-2 px-4 py-2">
            <div className="flex items-center gap-2.5">
              <span className="w-11 shrink-0 text-[#9CA3AF]">To</span>
              <span className="inline-flex items-center rounded bg-white/[0.06] px-2 py-0.5 font-medium text-[#F3F4F6]">
                Chanukya Chintada
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#9CA3AF]">
              <button
                type="button"
                onClick={() => setShowCc((prev) => !prev)}
                className="hover:text-[#F3F4F6]"
              >
                Cc
              </button>
              <button
                type="button"
                onClick={() => setShowBcc((prev) => !prev)}
                className="hover:text-[#F3F4F6]"
              >
                Bcc
              </button>
            </div>
          </div>

          {/* Visitor From Email */}
          <div className="flex items-center gap-2.5 px-4 py-2">
            <label htmlFor="composer-from" className="w-11 shrink-0 text-[#9CA3AF]">
              From
            </label>
            <input
              id="composer-from"
              type="email"
              required
              value={fromEmail}
              onChange={(e) => setFromEmail(e.target.value)}
              placeholder="your.email@domain.com"
              className="w-full bg-transparent text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none"
            />
          </div>

          {showCc && (
            <div className="flex items-center gap-2.5 px-4 py-2">
              <label htmlFor="composer-cc" className="w-11 shrink-0 text-[#9CA3AF]">
                Cc
              </label>
              <input
                id="composer-cc"
                type="text"
                value={cc}
                onChange={(e) => setCc(e.target.value)}
                placeholder="colleague@company.com"
                className="w-full bg-transparent text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none"
              />
            </div>
          )}

          {showBcc && (
            <div className="flex items-center gap-2.5 px-4 py-2">
              <label htmlFor="composer-bcc" className="w-11 shrink-0 text-[#9CA3AF]">
                Bcc
              </label>
              <input
                id="composer-bcc"
                type="text"
                value={bcc}
                onChange={(e) => setBcc(e.target.value)}
                placeholder="blindcopy@company.com"
                className="w-full bg-transparent text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none"
              />
            </div>
          )}

          {/* Subject */}
          <div className="flex items-center gap-2.5 px-4 py-2">
            <label htmlFor="composer-subject" className="w-11 shrink-0 text-[#9CA3AF]">
              Subject
            </label>
            <input
              id="composer-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Engineering inquiry or project discussion"
              className="w-full bg-transparent text-xs font-medium text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none"
            />
          </div>
        </div>

        {/* Rich Text Editor */}
        <div className="relative flex-1 overflow-y-auto px-4 py-3">
          <div
            ref={editorRef}
            contentEditable
            role="textbox"
            aria-multiline="true"
            aria-label="Message body"
            onInput={syncWordCount}
            data-placeholder="Write your message..."
            className="prose-engineered prose-engineered-dark min-h-[160px] w-full text-sm text-[#F3F4F6] focus:outline-none empty:before:text-[#6B7280] empty:before:content-[attr(data-placeholder)]"
          />

          {/* Attached Files List */}
          {attachments.length > 0 && (
            <div className="mt-4 space-y-1.5 border-t border-white/[0.06] pt-3">
              {attachments.map((file) => (
                <div
                  key={file.path}
                  className="flex items-center justify-between gap-2 rounded border border-white/[0.08] bg-[#0A0A0C] px-2.5 py-1.5 text-xs"
                >
                  <span className="truncate font-mono text-[#D1D5DB]">
                    {file.name}{' '}
                    <span className="text-[#9CA3AF]">
                      ({(file.size / 1024).toFixed(0)} KB)
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((item) => item.path !== file.path))
                    }
                    className="text-[#9CA3AF] hover:text-red-400"
                    aria-label={`Remove ${file.name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Formatting Popover Bar */}
        {showFormatting && (
          <div className="flex flex-wrap items-center gap-1 border-t border-white/[0.06] bg-[#16181D] px-3 py-1.5">
            <button
              type="button"
              onClick={() => execFormat('bold')}
              className="rounded p-1.5 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-[#F3F4F6]"
              title="Bold"
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => execFormat('italic')}
              className="rounded p-1.5 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-[#F3F4F6]"
              title="Italic"
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => execFormat('underline')}
              className="rounded p-1.5 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-[#F3F4F6]"
              title="Underline"
            >
              <Underline className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => execFormat('insertUnorderedList')}
              className="rounded p-1.5 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-[#F3F4F6]"
              title="Bulleted list"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => execFormat('insertOrderedList')}
              className="rounded p-1.5 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-[#F3F4F6]"
              title="Numbered list"
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={insertInlineCode}
              className="rounded p-1.5 text-[#9CA3AF] hover:bg-white/[0.06] hover:text-[#F3F4F6]"
              title="Inline code"
            >
              <Code className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Insert Link Bar */}
        {showLinkInput && (
          <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] bg-[#16181D] px-3 py-2 text-xs">
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://example.com"
              className="min-w-[160px] flex-1 rounded border border-white/10 bg-[#0A0A0C] px-2.5 py-1 text-[#F3F4F6] focus:border-[#3B82F6] focus:outline-none"
            />
            <input
              type="text"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="Link label (optional)"
              className="w-32 rounded border border-white/10 bg-[#0A0A0C] px-2.5 py-1 text-[#F3F4F6] focus:border-[#3B82F6] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleInsertLink}
              className="rounded-full bg-[#2563EB] px-3 py-1 font-medium text-white hover:bg-[#3B82F6]"
            >
              Insert
            </button>
          </div>
        )}

        {/* Emoji Bar */}
        {showEmojiPicker && (
          <div className="flex items-center gap-1 border-t border-white/[0.06] bg-[#16181D] px-3 py-1.5">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleInsertEmoji(emoji)}
                className="rounded px-1.5 py-1 text-sm hover:bg-white/[0.08]"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {/* Consent, Turnstile & Error Banner */}
        <div className="border-t border-white/[0.06] bg-[#0A0A0C]/70 px-4 py-2.5 space-y-2">
          {errorText && (
            <p role="alert" className="text-xs text-red-400">
              {errorText}
            </p>
          )}
          <PolicyConsentAndTurnstile
            widgetId="gmail-composer-turnstile"
            acceptedPrivacy={acceptedPrivacy}
            acceptedTerms={acceptedTerms}
            onAcceptedPrivacyChange={setAcceptedPrivacy}
            onAcceptedTermsChange={setAcceptedTerms}
            onVerify={handleTurnstileVerify}
            resetSignal={turnstileReset}
            compact
          />
        </div>

        {/* Bottom Toolbar */}
        <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] bg-[#16181D] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              disabled={
                sending ||
                uploadingFile ||
                !fromEmail.trim() ||
                !subject.trim() ||
                wordCount === 0 ||
                wordCount > MAX_WORDS ||
                !acceptedPrivacy ||
                !acceptedTerms ||
                !turnstileToken
              }
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white transition-engineered hover:bg-[#3B82F6] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{sending ? 'Sending...' : 'Send'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFormatting((prev) => !prev)}
              className={`rounded p-1.5 transition-engineered ${
                showFormatting
                  ? 'bg-white/[0.1] text-[#60A5FA]'
                  : 'text-[#9CA3AF] hover:bg-white/[0.06] hover:text-[#F3F4F6]'
              }`}
              title="Formatting options (Aa)"
              aria-label="Toggle formatting options"
            >
              <Type className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowLinkInput((prev) => !prev);
                setShowEmojiPicker(false);
              }}
              className="rounded p-1.5 text-[#9CA3AF] transition-engineered hover:bg-white/[0.06] hover:text-[#F3F4F6]"
              title="Insert HTTPS link"
              aria-label="Insert HTTPS link"
            >
              <LinkIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowEmojiPicker((prev) => !prev);
                setShowLinkInput(false);
              }}
              className="rounded p-1.5 text-[#9CA3AF] transition-engineered hover:bg-white/[0.06] hover:text-[#F3F4F6]"
              title="Insert emoji"
              aria-label="Insert emoji"
            >
              <Smile className="h-4 w-4" />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.zip,.docx"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingFile}
              onClick={() => fileInputRef.current?.click()}
              className="rounded p-1.5 text-[#9CA3AF] transition-engineered hover:bg-white/[0.06] hover:text-[#F3F4F6] disabled:opacity-50"
              title="Attach file (max 5MB)"
              aria-label="Attach file"
            >
              <Paperclip className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`font-mono text-[11px] tabular-nums ${
                wordCount > MAX_WORDS ? 'text-red-400' : 'text-[#9CA3AF]'
              }`}
            >
              {wordCount.toLocaleString()} / {MAX_WORDS.toLocaleString()} words
            </span>
            <button
              type="button"
              onClick={handleDiscard}
              className="rounded p-1.5 text-[#9CA3AF] transition-engineered hover:bg-white/[0.06] hover:text-red-400"
              title="Discard draft"
              aria-label="Discard draft"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
