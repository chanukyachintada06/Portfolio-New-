import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Bot,
  Mail,
  MessageCircle,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { isSafeExternalUrl, supabase, type ChatbotKbEntry } from '@/lib/supabase';
import { useComposer } from '@/context/ComposerContext';
import { usePortfolio } from '@/context/PortfolioContext';
import { matchChatbotQuestion } from '@/utils/chatbotMatcher';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actionLabel?: string | null;
  actionUrl?: string | null;
  unmatchedQuestion?: string;
}

const INITIAL_GREETING: ChatMessage = {
  id: 'welcome-greeting',
  role: 'assistant',
  text: "Hi — I'm Chanukya's portfolio assistant. Ask about systems work, tech stack, CV, blog notes, or pick a quick question below.",
};

function mapKbRow(row: Record<string, unknown>): ChatbotKbEntry {
  return {
    id: String(row.id),
    category: String(row.category ?? 'general'),
    question: String(row.question ?? ''),
    keywords: Array.isArray(row.keywords)
      ? row.keywords.map((k) => String(k).trim()).filter(Boolean)
      : [],
    answer: String(row.answer ?? ''),
    action_label: (row.action_label as string | null) ?? null,
    action_url: (row.action_url as string | null) ?? null,
    hit_count: Number(row.hit_count ?? 0),
    is_active: typeof row.is_active === 'boolean' ? row.is_active : true,
    created_at: (row.created_at as string | undefined) ?? undefined,
    updated_at: (row.updated_at as string | undefined) ?? undefined,
  };
}

export function PortfolioChatbot() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { isOpen: isComposerOpen, openComposer } = useComposer();
  const { revision, isSectionVisible } = usePortfolio();

  const [open, setOpen] = useState(false);
  const [kbEntries, setKbEntries] = useState<ChatbotKbEntry[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_GREETING]);
  const [input, setInput] = useState('');
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const loadKb = useCallback(async () => {
    const { data, error } = await supabase
      .from('chatbot_kb')
      .select('*')
      .eq('is_active', true)
      .order('hit_count', { ascending: false })
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data)) {
      setKbEntries(data.map((r) => mapKbRow(r as Record<string, unknown>)));
    }
  }, []);

  useEffect(() => {
    loadKb();
  }, [loadKb, revision]);

  useEffect(() => {
    if (!open) return;
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const starterChips = useMemo(() => kbEntries.slice(0, 4), [kbEntries]);

  const handleActionClick = (rawUrl: string) => {
    const target = rawUrl.trim();
    if (!target) return;

    if (target.startsWith('/#')) {
      const sectionId = target.slice(2);
      setOpen(false);
      if (pathname !== '/') {
        navigate(`/#${sectionId}`);
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }, 140);
      } else {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    if (target.startsWith('#')) {
      const sectionId = target.slice(1);
      setOpen(false);
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (target.startsWith('/')) {
      setOpen(false);
      navigate(target);
      return;
    }

    if (isSafeExternalUrl(target)) {
      window.open(target, '_blank', 'noopener,noreferrer');
    }
  };

  const handleContactChanukya = (questionText?: string) => {
    setOpen(false);
    const subject = questionText
      ? `Question: ${questionText.slice(0, 120)}`
      : 'Portfolio Question';

    if (isSectionVisible('in_site_mail')) {
      openComposer(subject);
      return;
    }

    if (pathname !== '/') {
      navigate('/#contact');
      window.setTimeout(() => {
        document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
      }, 140);
    } else {
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const submitQuestion = async (rawQuestion: string) => {
    const clean = rawQuestion.trim();
    if (!clean) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: clean,
    };

    const match = matchChatbotQuestion(clean, kbEntries);

    if (match) {
      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: match.entry.answer,
        actionLabel: match.entry.action_label,
        actionUrl: match.entry.action_url,
      };
      setMessages((prev) => [...prev, userMsg, botMsg]);
      setInput('');

      // Fire-and-forget hit telemetry
      void supabase
        .rpc('increment_chatbot_hit', { p_id: match.entry.id })
        .then(() => {}, () => {});
      return;
    }

    const fallbackMsg: ChatMessage = {
      id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'assistant',
      text: "I'm sorry I'm unable to help with that right now. You can contact Chanukya directly below.",
      unmatchedQuestion: clean,
    };
    setMessages((prev) => [...prev, userMsg, fallbackMsg]);
    setInput('');

    // Fire-and-forget unanswered question logging
    void supabase
      .rpc('log_unanswered_question', { p_question: clean })
      .then(() => {}, () => {});
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion(input);
  };

  const handleReset = () => {
    setMessages([INITIAL_GREETING]);
    setInput('');
  };

  // Avoid overlapping the floating Compose Mail composer when it is open
  if (isComposerOpen) return null;

  return (
    <div className="no-print fixed bottom-5 right-5 z-40 flex flex-col items-end">
      {open && (
        <section
          aria-label="Portfolio Q&A Assistant"
          className="mb-3 flex max-h-[78vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-black/15 bg-[#FFFFFF] shadow-[0_24px_60px_rgba(15,17,21,0.18)] sm:w-[390px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0A0B0E] px-4 py-3 text-[#F4F5F7]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#111216] text-[#60A5FA]">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-xs font-semibold tracking-tight text-[#F4F5F7]">
                  Portfolio Assistant
                </h2>
                <p className="truncate font-mono text-[10px] text-[#9CA3AF]">
                  Instant Q&amp;A · Knowledge Base
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#9CA3AF] transition-engineered hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close assistant"
                aria-label="Close assistant"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#9CA3AF] transition-engineered hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3.5 overflow-y-auto bg-[#F8F9FA] p-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'rounded-br-sm bg-[#0F1115] text-white'
                      : 'rounded-bl-sm border border-black/10 bg-white text-[#0F1115] shadow-2xs'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>

                  {msg.role === 'assistant' && msg.actionLabel && msg.actionUrl && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(msg.actionUrl!)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/25 bg-[#2563EB]/[0.08] px-3 py-1 font-mono text-[11px] font-medium text-[#2563EB] transition-engineered hover:bg-[#2563EB] hover:text-white"
                    >
                      <span>{msg.actionLabel}</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}

                  {msg.role === 'assistant' && msg.unmatchedQuestion && (
                    <button
                      type="button"
                      onClick={() => handleContactChanukya(msg.unmatchedQuestion)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#0F1115] px-3.5 py-1.5 text-[11px] font-semibold text-white transition-engineered hover:bg-[#2563EB]"
                    >
                      <Mail className="h-3 w-3" aria-hidden="true" />
                      <span>Contact Chanukya</span>
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Starter Question Chips */}
            {messages.length === 1 && starterChips.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#525866]">
                  Suggested Questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {starterChips.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => void submitQuestion(chip.question)}
                      className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-left text-[11px] font-medium text-[#374151] transition-engineered hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      {chip.question}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="flex items-center gap-2 border-t border-black/10 bg-white px-3 py-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about stack, projects, CV, blog..."
              aria-label="Ask a question"
              className="editorial-input flex-1 rounded-full px-3.5 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send question"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F1115] text-white transition-engineered hover:bg-[#2563EB] disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* Floating Launcher Pill */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Close Q&A assistant' : 'Open Q&A assistant'}
        className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-[#0F1115] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_12px_32px_rgba(15,17,21,0.22)] transition-engineered hover:-translate-y-0.5 hover:border-[#2563EB] hover:bg-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
      >
        {open ? (
          <X className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <MessageCircle className="h-4 w-4 shrink-0 text-[#60A5FA]" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{open ? 'Close Chat' : 'Ask Q&A'}</span>
      </button>
    </div>
  );
}
