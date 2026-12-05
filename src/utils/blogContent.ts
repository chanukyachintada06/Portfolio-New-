import DOMPurify from 'dompurify';
import type { BlogPost } from '@/types/portfolio';
import { toMaskedMediaUrl } from '@/utils/mediaUrl';

export function isBlogPostPubliclyVisible(post: BlogPost, nowMs = Date.now()): boolean {
  if (post.is_hidden) return false;
  if (post.status === 'published') return true;
  if (post.status === 'scheduled' && post.scheduled_for) {
    const schedMs = new Date(post.scheduled_for).getTime();
    return Number.isFinite(schedMs) && schedMs <= nowMs;
  }
  return false;
}

const ALLOWED_BLOG_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'p',
  'br',
  'hr',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'del',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'a',
  'img',
  'figure',
  'figcaption',
  'span',
  'div',
];

const ALLOWED_BLOG_ATTR = [
  'href',
  'target',
  'rel',
  'src',
  'alt',
  'class',
  'data-font',
  'draggable',
  'referrerpolicy',
];

export function isLikelyHtmlBlogContent(value: string): boolean {
  return /<\/?(p|h[1-4]|ul|ol|li|blockquote|pre|code|strong|b|em|i|u|s|del|strike|a|img|div|span|br)\b[^>]*>/i.test(
    value
  );
}

export function sanitizePortfolioBlogHtml(dirtyHtml: string): string {
  const clean = DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS: ALLOWED_BLOG_TAGS,
    ALLOWED_ATTR: ALLOWED_BLOG_ATTR,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });

  if (typeof window === 'undefined') return clean;

  const doc = new DOMParser().parseFromString(clean, 'text/html');
  doc.querySelectorAll('a').forEach((anchor) => {
    const href = (anchor.getAttribute('href') || '').trim();
    if (!/^https?:\/\/|^\/(?!\/)/i.test(href)) {
      anchor.removeAttribute('href');
    } else {
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    }
  });

  doc.querySelectorAll('img').forEach((img) => {
    const rawSrc = (img.getAttribute('src') || '').trim();
    const masked = toMaskedMediaUrl(rawSrc);
    if (!/^https?:\/\/|^\/media\//i.test(masked)) {
      img.remove();
      return;
    }
    img.setAttribute('src', masked);
    img.setAttribute('draggable', 'false');
    img.setAttribute('referrerpolicy', 'no-referrer');
  });

  return doc.body.innerHTML;
}
