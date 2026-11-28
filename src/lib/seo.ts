import {
  CANONICAL_SITE_ORIGIN,
  DEFAULT_APPLE_TOUCH_ICON_URL,
  DEFAULT_BRAND_ORG_NAME,
  DEFAULT_SEO_KEYWORDS,
} from '../config/seoConfig';

export interface SeoRouteMetaPayload {
  title: string;
  description: string;
  canonicalPath: string;
  keywords?: string | string[];
  ogType?: 'website' | 'article' | 'product';
  imageUrl?: string;
  faviconUrl?: string;
  appleTouchIconUrl?: string;
  robots?: string;
  publishedTime?: string;
  modifiedTime?: string;
  authorName?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function getCanonicalBaseOrigin(): string {
  return CANONICAL_SITE_ORIGIN;
}

export function toAbsoluteAssetUrl(urlOrPath?: string | null): string {
  const raw = (urlOrPath || '').trim();
  const origin = getCanonicalBaseOrigin();
  if (!raw) {
    return `${origin}/brand/cs-monogram-badge.png`;
  }
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('/')) return `${origin}${raw}`;
  return `${origin}/${raw}`;
}

export function resolveCanonicalUrl(canonicalPathOrUrl: string): string {
  const raw = (canonicalPathOrUrl || '/').trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  const origin = getCanonicalBaseOrigin();
  const cleanPath = raw.startsWith('/') ? raw : `/${raw}`;
  return `${origin}${cleanPath}`;
}

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string): void {
  if (typeof document === 'undefined') return;
  const matches = document.head.querySelectorAll<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  let el: HTMLMetaElement;
  if (matches.length === 0) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  } else {
    el = matches[0];
    // Clean up any accidental duplicate tags
    for (let i = 1; i < matches.length; i += 1) {
      matches[i].remove();
    }
  }
  el.setAttribute('content', content);
}

function removeMetaTag(attrName: 'name' | 'property', attrValue: string): void {
  if (typeof document === 'undefined') return;
  const matches = document.head.querySelectorAll<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  matches.forEach((node) => node.remove());
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  const links = document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]');
  let link: HTMLLinkElement;
  if (links.length === 0) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  } else {
    link = links[0];
    for (let i = 1; i < links.length; i += 1) {
      links[i].remove();
    }
  }
  link.setAttribute('href', href);
}

function syncCustomFaviconLinks(faviconUrl?: string, appleTouchIconUrl?: string): void {
  if (typeof document === 'undefined') return;
  const customFav = (faviconUrl || '').trim();
  const customApple = (appleTouchIconUrl || customFav).trim();

  const iconLinks = document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"]');
  iconLinks.forEach((link) => {
    const sizes = link.getAttribute('sizes') || '';
    if (!link.dataset.defaultHref) {
      link.dataset.defaultHref = link.getAttribute('href') || '';
    }
    if (customFav) {
      if (sizes !== 'any') {
        link.setAttribute('href', customFav);
      }
    } else if (link.dataset.defaultHref) {
      link.setAttribute('href', link.dataset.defaultHref);
    }
  });

  const appleLink = document.head.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (appleLink) {
    if (!appleLink.dataset.defaultHref) {
      appleLink.dataset.defaultHref = appleLink.getAttribute('href') || DEFAULT_APPLE_TOUCH_ICON_URL;
    }
    appleLink.setAttribute('href', customApple || appleLink.dataset.defaultHref);
  }
}

function upsertRouteJsonLd(
  payload?: Record<string, unknown> | Array<Record<string, unknown>>
): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('cs-route-jsonld');
  if (!payload) {
    if (existing) existing.remove();
    return;
  }
  const script =
    existing instanceof HTMLScriptElement ? existing : document.createElement('script');
  script.id = 'cs-route-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(payload);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function applySeoMeta(meta: SeoRouteMetaPayload): void {
  if (typeof document === 'undefined') return;
  const canonicalUrl = resolveCanonicalUrl(meta.canonicalPath);
  const absImage = toAbsoluteAssetUrl(meta.imageUrl);
  const keywordList = Array.isArray(meta.keywords)
    ? meta.keywords
    : typeof meta.keywords === 'string' && meta.keywords.trim()
      ? meta.keywords.split(',').map((k) => k.trim()).filter(Boolean)
      : DEFAULT_SEO_KEYWORDS;
  const keywordsStr = keywordList.join(', ');

  document.title = meta.title;
  upsertMetaTag('name', 'description', meta.description);
  upsertMetaTag('name', 'keywords', keywordsStr);
  upsertMetaTag('name', 'robots', meta.robots || 'index, follow');

  upsertCanonicalLink(canonicalUrl);
  syncCustomFaviconLinks(meta.faviconUrl, meta.appleTouchIconUrl);

  upsertMetaTag('property', 'og:title', meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:type', meta.ogType || 'website');
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:image', absImage);
  upsertMetaTag('property', 'og:site_name', DEFAULT_BRAND_ORG_NAME);

  if (meta.ogType === 'article') {
    if (meta.publishedTime) {
      upsertMetaTag('property', 'article:published_time', meta.publishedTime);
    } else {
      removeMetaTag('property', 'article:published_time');
    }
    if (meta.modifiedTime) {
      upsertMetaTag('property', 'article:modified_time', meta.modifiedTime);
    } else {
      removeMetaTag('property', 'article:modified_time');
    }
    if (meta.authorName) {
      upsertMetaTag('property', 'article:author', meta.authorName);
    } else {
      removeMetaTag('property', 'article:author');
    }
  } else {
    removeMetaTag('property', 'article:published_time');
    removeMetaTag('property', 'article:modified_time');
    removeMetaTag('property', 'article:author');
  }

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);
  upsertMetaTag('name', 'twitter:image', absImage);

  upsertRouteJsonLd(meta.jsonLd);
}
