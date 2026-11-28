export interface SeoRouteMetaPayload {
  title: string;
  description: string;
  canonicalPath: string;
  ogType?: 'website' | 'article' | 'product';
  imageUrl?: string;
  robots?: string;
  publishedTime?: string;
  modifiedTime?: string;
  authorName?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

function getOriginSafe(): string {
  if (typeof window === 'undefined') return '';
  return window.location.origin;
}

export function toAbsoluteAssetUrl(urlOrPath?: string | null): string {
  const raw = (urlOrPath || '').trim();
  const origin = getOriginSafe();
  if (!raw) {
    return origin ? `${origin}/brand/cs-monogram-badge.png` : '/brand/cs-monogram-badge.png';
  }
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('/')) return origin ? `${origin}${raw}` : raw;
  return origin ? `${origin}/${raw}` : `/${raw}`;
}

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertRouteJsonLd(payload?: Record<string, unknown> | Array<Record<string, unknown>>): void {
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
  const origin = getOriginSafe();
  const cleanPath = meta.canonicalPath.startsWith('/')
    ? meta.canonicalPath
    : `/${meta.canonicalPath}`;
  const canonicalUrl = origin ? `${origin}${cleanPath}` : cleanPath;
  const absImage = toAbsoluteAssetUrl(meta.imageUrl);

  document.title = meta.title;
  upsertMetaTag('name', 'description', meta.description);
  upsertMetaTag('name', 'robots', meta.robots || 'index, follow');

  upsertCanonicalLink(canonicalUrl);

  upsertMetaTag('property', 'og:title', meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:type', meta.ogType || 'website');
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:image', absImage);
  upsertMetaTag('property', 'og:site_name', 'CHOUDHARY & SONS');

  if (meta.publishedTime) {
    upsertMetaTag('property', 'article:published_time', meta.publishedTime);
  }
  if (meta.modifiedTime) {
    upsertMetaTag('property', 'article:modified_time', meta.modifiedTime);
  }
  if (meta.authorName) {
    upsertMetaTag('property', 'article:author', meta.authorName);
  }

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);
  upsertMetaTag('name', 'twitter:image', absImage);

  upsertRouteJsonLd(meta.jsonLd);
}
