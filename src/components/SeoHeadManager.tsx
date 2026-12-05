import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  createDefaultSeoSettings,
  mapSeoSettingsRow,
  supabase,
  type SeoSettings,
} from '@/lib/supabase';
import { toMaskedMediaUrl } from '@/utils/mediaUrl';
import { usePortfolio } from '@/context/PortfolioContext';
import { useSeo } from '@/context/SeoContext';

const JSON_LD_SCRIPT_ID = 'portfolio-seo-jsonld';

function upsertMetaByName(name: string, content: string | null | undefined) {
  const selector = `meta[name="${name}"]`;
  const existing = document.head.querySelector<HTMLMetaElement>(selector);
  const clean = (content ?? '').trim();
  if (!clean) {
    if (existing) existing.remove();
    return;
  }
  if (existing) {
    existing.content = clean;
    return;
  }
  const meta = document.createElement('meta');
  meta.setAttribute('name', name);
  meta.content = clean;
  document.head.appendChild(meta);
}

function upsertMetaByProperty(property: string, content: string | null | undefined) {
  const selector = `meta[property="${property}"]`;
  const existing = document.head.querySelector<HTMLMetaElement>(selector);
  const clean = (content ?? '').trim();
  if (!clean) {
    if (existing) existing.remove();
    return;
  }
  if (existing) {
    existing.content = clean;
    return;
  }
  const meta = document.createElement('meta');
  meta.setAttribute('property', property);
  meta.content = clean;
  document.head.appendChild(meta);
}

function upsertCanonicalLink(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = href;
}

function upsertJsonLd(payload: Record<string, unknown>) {
  let script = document.head.querySelector<HTMLScriptElement>(`#${JSON_LD_SCRIPT_ID}`);
  if (!script) {
    script = document.createElement('script');
    script.id = JSON_LD_SCRIPT_ID;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

function normalizeBaseUrl(raw?: string | null): string {
  const clean = String(raw ?? '').trim() || 'https://www.chanukyachintada.xyz';
  const withProto = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
  return withProto.replace(/\/+$/, '');
}

function resolveAbsoluteImageUrl(
  rawUrl: string | null | undefined,
  canonicalBase: string
): string | null {
  const clean = String(rawUrl ?? '').trim();
  if (!clean) return null;
  const masked = toMaskedMediaUrl(clean);
  if (/^https?:\/\//i.test(masked)) return masked;
  if (masked.startsWith('/')) return `${canonicalBase}${masked}`;
  return `${canonicalBase}/${masked}`;
}

export function SeoHeadManager() {
  const { pathname } = useLocation();
  const { revision } = usePortfolio();
  const { routeSeoOverride } = useSeo();

  const [settingsByScope, setSettingsByScope] = useState<Record<string, SeoSettings>>({
    global: createDefaultSeoSettings('global'),
    home: createDefaultSeoSettings('home'),
    blog: createDefaultSeoSettings('blog'),
  });

  useEffect(() => {
    let active = true;
    async function loadSeoSettings() {
      const { data, error } = await supabase.from('seo_settings').select('*');
      if (!active || error || !Array.isArray(data)) return;

      const next: Record<string, SeoSettings> = {
        global: createDefaultSeoSettings('global'),
        home: createDefaultSeoSettings('home'),
        blog: createDefaultSeoSettings('blog'),
      };
      for (const row of data) {
        const mapped = mapSeoSettingsRow(row as Record<string, unknown>);
        next[mapped.scope_key] = mapped;
      }
      setSettingsByScope(next);
    }

    void loadSeoSettings();
    return () => {
      active = false;
    };
  }, [revision]);

  useEffect(() => {
    const globalSettings = settingsByScope.global ?? createDefaultSeoSettings('global');
    const scopeKey =
      pathname === '/' ? 'home' : pathname.startsWith('/blog') ? 'blog' : 'global';
    const scopeSettings = settingsByScope[scopeKey] ?? globalSettings;

    const canonicalBase = normalizeBaseUrl(
      scopeSettings.canonical_base_url || globalSettings.canonical_base_url
    );
    const siteName = scopeSettings.site_name || globalSettings.site_name || 'Chanukya Chintada';

    const routeFallbackTitle =
      pathname === '/projects'
        ? `Projects & Systems Architecture | ${siteName}`
        : pathname === '/cv'
          ? `Curriculum Vitae | ${siteName}`
          : pathname === '/privacy-policy'
            ? `Privacy Policy | ${siteName}`
            : pathname === '/terms-and-conditions'
              ? `Terms & Conditions | ${siteName}`
              : pathname === '/information-sharing'
                ? `Information Sharing Policy | ${siteName}`
                : scopeSettings.default_title || globalSettings.default_title;

    const activeTitle = routeSeoOverride?.title?.trim() || routeFallbackTitle;
    const activeDescription =
      routeSeoOverride?.description?.trim() ||
      scopeSettings.meta_description ||
      globalSettings.meta_description;
    const activeKeywords =
      routeSeoOverride?.keywords && routeSeoOverride.keywords.length > 0
        ? routeSeoOverride.keywords
        : scopeSettings.keywords?.length
          ? scopeSettings.keywords
          : globalSettings.keywords;

    const activeCanonical =
      routeSeoOverride?.canonicalUrl?.trim() ||
      `${canonicalBase}${pathname === '/' ? '' : pathname}`;

    const activeOgImage = resolveAbsoluteImageUrl(
      routeSeoOverride?.ogImage || scopeSettings.og_image || globalSettings.og_image,
      canonicalBase
    );

    const robotsValue =
      scopeSettings.robots_index !== false && globalSettings.robots_index !== false
        ? 'index, follow'
        : 'noindex, nofollow';

    const ogType = routeSeoOverride?.type || (pathname.startsWith('/blog/') ? 'article' : 'website');

    document.title = activeTitle;
    upsertMetaByName('description', activeDescription);
    upsertMetaByName('keywords', activeKeywords.join(', '));
    upsertMetaByName('robots', robotsValue);
    upsertMetaByName(
      'google-site-verification',
      globalSettings.google_site_verification || scopeSettings.google_site_verification
    );
    upsertMetaByName(
      'msvalidate.01',
      globalSettings.bing_site_verification || scopeSettings.bing_site_verification
    );

    upsertCanonicalLink(activeCanonical);

    upsertMetaByProperty('og:title', activeTitle);
    upsertMetaByProperty('og:description', activeDescription);
    upsertMetaByProperty('og:type', ogType);
    upsertMetaByProperty('og:url', activeCanonical);
    upsertMetaByProperty('og:site_name', siteName);
    upsertMetaByProperty('og:image', activeOgImage);

    upsertMetaByName('twitter:card', activeOgImage ? 'summary_large_image' : 'summary');
    upsertMetaByName('twitter:title', activeTitle);
    upsertMetaByName('twitter:description', activeDescription);
    upsertMetaByName('twitter:image', activeOgImage);

    if (ogType === 'article' && pathname.startsWith('/blog/')) {
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: activeTitle,
        description: activeDescription,
        url: activeCanonical,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': activeCanonical,
        },
        ...(activeOgImage ? { image: [activeOgImage] } : {}),
        ...(routeSeoOverride?.publishedAt
          ? { datePublished: routeSeoOverride.publishedAt }
          : {}),
        ...(routeSeoOverride?.updatedAt || routeSeoOverride?.publishedAt
          ? { dateModified: routeSeoOverride.updatedAt || routeSeoOverride.publishedAt }
          : {}),
        ...(activeKeywords.length > 0 ? { keywords: activeKeywords.join(', ') } : {}),
        author: {
          '@type': 'Person',
          name: routeSeoOverride?.authorName || siteName,
          url: canonicalBase,
        },
        publisher: {
          '@type': 'Person',
          name: siteName,
          url: canonicalBase,
        },
      });
    } else if (pathname === '/') {
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Person',
            name: siteName,
            url: canonicalBase,
            jobTitle: 'Staff Systems & Full-Stack Engineer',
            description: activeDescription,
          },
          {
            '@type': 'WebSite',
            name: siteName,
            url: canonicalBase,
            description: activeDescription,
          },
        ],
      });
    } else if (pathname === '/blog') {
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@type': 'Blog',
        name: activeTitle,
        description: activeDescription,
        url: activeCanonical,
        publisher: {
          '@type': 'Person',
          name: siteName,
          url: canonicalBase,
        },
      });
    } else {
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: activeTitle,
        description: activeDescription,
        url: activeCanonical,
      });
    }
  }, [pathname, routeSeoOverride, settingsByScope]);

  return null;
}
