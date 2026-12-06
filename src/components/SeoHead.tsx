import { useEffect } from 'react';
import type { PageRoute } from '../types';
import { buildSeoMetadata, type WatchSeoContext } from '../utils/seo';

interface SeoHeadProps {
  route: PageRoute;
  watchContext?: WatchSeoContext;
}

function upsertMetaTag(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  let tag = document.head.querySelector<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function removeMetaTag(attrName: 'name' | 'property', attrValue: string): void {
  const tag = document.head.querySelector<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  if (tag) {
    tag.remove();
  }
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function SeoHead({ route, watchContext }: SeoHeadProps) {
  const meta = buildSeoMetadata(route, watchContext);

  useEffect(() => {
    document.title = meta.title;
    upsertCanonical(meta.canonicalUrl);

    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag(
      'name',
      'robots',
      meta.noindex ? 'noindex, nofollow' : 'index, follow'
    );

    upsertMetaTag('property', 'og:type', meta.ogType);
    upsertMetaTag('property', 'og:site_name', 'StreamWorld');
    upsertMetaTag('property', 'og:title', meta.title);
    upsertMetaTag('property', 'og:description', meta.description);
    upsertMetaTag('property', 'og:url', meta.canonicalUrl);

    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', meta.title);
    upsertMetaTag('name', 'twitter:description', meta.description);

    if (meta.ogImage) {
      upsertMetaTag('property', 'og:image', meta.ogImage);
      upsertMetaTag('name', 'twitter:image', meta.ogImage);
      if (meta.ogImageAlt) {
        upsertMetaTag('property', 'og:image:alt', meta.ogImageAlt);
        upsertMetaTag('name', 'twitter:image:alt', meta.ogImageAlt);
      } else {
        removeMetaTag('property', 'og:image:alt');
        removeMetaTag('name', 'twitter:image:alt');
      }
    } else {
      removeMetaTag('property', 'og:image');
      removeMetaTag('property', 'og:image:alt');
      removeMetaTag('name', 'twitter:image');
      removeMetaTag('name', 'twitter:image:alt');
    }

    // Replace route-scoped JSON-LD structured data cleanly
    const existingScripts = document.head.querySelectorAll(
      'script[data-streamworld-seo="jsonld"]'
    );
    existingScripts.forEach((node) => node.remove());

    for (const schema of meta.structuredData) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.dataset.streamworldSeo = 'jsonld';
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    }
  }, [
    meta.canonicalUrl,
    meta.description,
    meta.noindex,
    meta.ogImage,
    meta.ogImageAlt,
    meta.ogType,
    meta.structuredData,
    meta.title,
  ]);

  return null;
}
