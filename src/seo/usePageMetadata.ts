import { useEffect } from 'react';

export interface PageMetadataConfig {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType?: string;
  ogImage?: string;
  schema?: Record<string, unknown> | Array<Record<string, unknown>>;
  enabled?: boolean;
}

export function usePageMetadata({
  title,
  description,
  canonicalUrl,
  ogType = 'website',
  ogImage = 'https://auctionpitch.vercel.app/android-chrome-512x512.png',
  schema,
  enabled = true,
}: PageMetadataConfig) {
  useEffect(() => {
    if (!enabled) return;

    // 1. Update Document Title
    document.title = title;

    // Helper to set or update meta tag by name
    const setMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('name', name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // Helper to set or update meta tag by property (Open Graph)
    const setPropertyMeta = (property: string, content: string) => {
      let el = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('property', property);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // 2. Standard Meta Tags
    setMeta('description', description);

    // 3. Canonical Tag
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    // 4. Open Graph Tags
    setPropertyMeta('og:title', title);
    setPropertyMeta('og:description', description);
    setPropertyMeta('og:url', canonicalUrl);
    setPropertyMeta('og:type', ogType);
    setPropertyMeta('og:site_name', 'Auction Pitch');
    setPropertyMeta('og:locale', 'en_IN');
    if (ogImage) {
      setPropertyMeta('og:image', ogImage);
    }

    // 5. Twitter Tags
    setMeta('twitter:card', 'summary_large_image');
    setMeta('twitter:title', title);
    setMeta('twitter:description', description);
    if (ogImage) {
      setMeta('twitter:image', ogImage);
    }

    // 6. JSON-LD Schema (replace existing ld+json scripts so hydration never duplicates graphs)
    const schemaId = 'dynamic-seo-schema';
    document.querySelectorAll('script[type="application/ld+json"]').forEach((el) => {
      if (el.id !== schemaId) el.remove();
    });
    let scriptEl = document.getElementById(schemaId) as HTMLScriptElement | null;
    if (schema) {
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = schemaId;
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = JSON.stringify(schema);
    } else if (scriptEl) {
      scriptEl.remove();
    }

    // Cleanup on unmount
    return () => {
      const existingScript = document.getElementById(schemaId);
      if (existingScript) {
        existingScript.remove();
      }
    };
  }, [title, description, canonicalUrl, ogType, ogImage, schema, enabled]);
}
