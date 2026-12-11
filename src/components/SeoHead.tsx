import { useEffect } from 'react';
import type { PageRoute } from '../types';
import {
  buildSeoMetadata,
  type SeoContext,
  type WatchSeoContext,
} from '../utils/seo';

interface SeoHeadProps {
  route: PageRoute;
  watchContext?: WatchSeoContext;
  context?: SeoContext;
}

function upsertMetaTag(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  const matches = document.head.querySelectorAll<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  let tag = matches[0];
  for (let i = 1; i < matches.length; i += 1) {
    matches[i].remove();
  }
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function removeMetaTag(attrName: 'name' | 'property', attrValue: string): void {
  const tags = document.head.querySelectorAll<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  tags.forEach((tag) => tag.remove());
}

function upsertCanonical(href: string): void {
  const links = document.head.querySelectorAll<HTMLLinkElement>(
    'link[rel="canonical"]'
  );
  let link = links[0];
  for (let i = 1; i < links.length; i += 1) {
    links[i].remove();
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function removeCanonical(): void {
  document.head
    .querySelectorAll<HTMLLinkElement>('link[rel="canonical"]')
    .forEach((link) => link.remove());
}

export function SeoHead({ route, watchContext, context }: SeoHeadProps) {
  const resolvedContext: SeoContext | undefined = watchContext
    ? { ...context, watch: watchContext }
    : context;
  const meta = buildSeoMetadata(route, resolvedContext);

  useEffect(() => {
    document.title = meta.title;

    if (meta.noindex) {
      removeCanonical();
      removeMetaTag('property', 'og:url');
      removeMetaTag('name', 'twitter:url');
    } else {
      upsertCanonical(meta.canonicalUrl);
      upsertMetaTag('property', 'og:url', meta.canonicalUrl);
      upsertMetaTag('name', 'twitter:url', meta.canonicalUrl);
    }

    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag(
      'name',
      'robots',
      meta.noindex ? 'noindex, nofollow' : 'index, follow'
    );

    upsertMetaTag('property', 'og:type', meta.ogType);
    upsertMetaTag('property', 'og:site_name', 'StreamWorld');
    upsertMetaTag('property', 'og:locale', meta.ogLocale);
    upsertMetaTag('property', 'og:title', meta.title);
    upsertMetaTag('property', 'og:description', meta.description);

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
    meta.ogLocale,
    meta.ogType,
    meta.structuredData,
    meta.title,
  ]);

  return null;
}
