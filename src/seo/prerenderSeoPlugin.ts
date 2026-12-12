import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { BASE_URL, SEO_CATEGORIES, SEO_PAGES, SEO_SLUGS, type SeoPageData } from './seoPagesData';
import { LEGAL_PAGES, type LegalPageData } from './legalPagesData';
import { OFFLINE_EVENT_CONFIG } from '../data/offlineEvent';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildPageSchema(page: SeoPageData, canonicalUrl: string): Record<string, unknown> {
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: page.title,
      description: page.metaDescription,
      inLanguage: 'en-US',
      isPartOf: {
        '@type': 'WebSite',
        '@id': `${BASE_URL}/#website`,
        name: 'Auction Pitch',
        url: BASE_URL,
      },
      breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL },
        { '@type': 'ListItem', position: 2, name: 'Cricket Auction Hub', item: `${BASE_URL}/cricket-auction-hub` },
        { '@type': 'ListItem', position: 3, name: page.h1, item: canonicalUrl },
      ],
    },
    {
      '@type': 'SoftwareApplication',
      name: 'Auction Pitch',
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web, iOS, Android, Desktop',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      description: 'Free online IPL auction simulator and cricket squad management game with live bidding and AI bots.',
    },
    {
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      mainEntity: page.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    },
  ];

  if (page.howToSteps && page.howToSteps.length > 0) {
    graph.push({
      '@type': 'HowTo',
      '@id': `${canonicalUrl}#howto`,
      name: `How to Play: ${page.h1}`,
      description: page.metaDescription,
      step: page.howToSteps.map((s, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        name: s.title,
        text: s.detail,
      })),
    });
  }

  if (page.isOfflineEventPage) {
    graph.push(
      {
        '@type': 'Event',
        '@id': `${canonicalUrl}#event`,
        name: `${OFFLINE_EVENT_CONFIG.brandTitle} – ${OFFLINE_EVENT_CONFIG.subtitle}`,
        startDate: OFFLINE_EVENT_CONFIG.tentativeDateIso,
        description: `${OFFLINE_EVENT_CONFIG.subtitle}. Tentative Date: ${OFFLINE_EVENT_CONFIG.tentativeDate} at ${OFFLINE_EVENT_CONFIG.venueStatus}. Audience Ticket ₹${OFFLINE_EVENT_CONFIG.ticketPrice} (MRP ₹${OFFLINE_EVENT_CONFIG.originalPrice}). Organized by ${OFFLINE_EVENT_CONFIG.organizerName} (Founder of ${OFFLINE_EVENT_CONFIG.organizerCompany}). ${OFFLINE_EVENT_CONFIG.refundShort}`,
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        eventStatus: 'https://schema.org/EventScheduled',
        image: [`${BASE_URL}${OFFLINE_EVENT_CONFIG.bannerPath}`],
        location: {
          '@type': 'Place',
          name: 'Delhi (Venue revealing soon)',
          address: {
            '@type': 'PostalAddress',
            addressLocality: 'New Delhi',
            addressRegion: 'Delhi',
            addressCountry: 'IN',
          },
        },
        organizer: {
          '@type': 'Person',
          name: OFFLINE_EVENT_CONFIG.organizerName,
          url: `${BASE_URL}${OFFLINE_EVENT_CONFIG.organizerSeoSlug}`,
          sameAs: [OFFLINE_EVENT_CONFIG.organizerCompanyUrl, 'https://www.linkedin.com/in/divyelalwani'],
        },
        offers: {
          '@type': 'Offer',
          name: 'Audience Ticket – Real Auction Delhi',
          price: String(OFFLINE_EVENT_CONFIG.ticketPrice),
          priceCurrency: 'INR',
          availability: 'https://schema.org/InStock',
          url: canonicalUrl,
        },
      },
      {
        '@type': 'Person',
        '@id': `${BASE_URL}/#divye-lalwani`,
        name: OFFLINE_EVENT_CONFIG.organizerName,
        jobTitle: 'Founder of numystic.in & Creator of Auction Pitch',
        url: `${BASE_URL}${OFFLINE_EVENT_CONFIG.organizerSeoSlug}`,
        sameAs: [OFFLINE_EVENT_CONFIG.organizerCompanyUrl, 'https://www.linkedin.com/in/divyelalwani'],
        founder: {
          '@type': 'Organization',
          name: OFFLINE_EVENT_CONFIG.organizerCompany,
          url: OFFLINE_EVENT_CONFIG.organizerCompanyUrl,
        },
      }
    );
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

function buildLegalSchema(page: LegalPageData, canonicalUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': page.schemaType,
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: page.title,
        description: page.metaDescription,
        inLanguage: 'en-US',
        isPartOf: {
          '@type': 'WebSite',
          '@id': `${BASE_URL}/#website`,
          name: 'Auction Pitch',
          url: BASE_URL,
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL },
          { '@type': 'ListItem', position: 2, name: page.h1, item: canonicalUrl },
        ],
      },
    ],
  };
}

function wrapVisiblePrerenderShell(innerHtml: string): string {
  return `<div id="root"><div style="min-height:100vh;background:#07090e;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;padding:32px 20px;max-width:960px;margin:0 auto;line-height:1.65">${innerHtml}</div></div>`;
}

function buildPageInnerHtml(page: SeoPageData): string {
  const quickFactsHtml = page.quickFacts?.length
    ? `\n      <ul>${page.quickFacts
        .map((f) => `<li><strong>${escapeHtml(f.label)}:</strong> ${escapeHtml(f.value)}</li>`)
        .join('')}</ul>`
    : '';

  const highlightsHtml = page.keyHighlights
    .map((h) => `<li><strong>${escapeHtml(h.title)}:</strong> ${escapeHtml(h.description)}</li>`)
    .join('\n          ');

  const stepsHtml = page.howToSteps?.length
    ? `\n      <h2>How to Get Started</h2>\n      <ol>\n        ${page.howToSteps
        .map((s) => `<li><strong>${escapeHtml(s.title)}:</strong> ${escapeHtml(s.detail)}</li>`)
        .join('\n        ')}\n      </ol>`
    : '';

  const tableHtml = page.comparisonTable
    ? `\n      <h2>${escapeHtml(page.comparisonTable.heading)}</h2>\n      <table>\n        <thead><tr>${page.comparisonTable.columns
        .map((c) => `<th>${escapeHtml(c)}</th>`)
        .join('')}</tr></thead>\n        <tbody>${page.comparisonTable.rows
        .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
        .join('')}</tbody>\n      </table>`
    : '';

  const sectionsHtml = page.sections
    .map((sec) => {
      const paras = sec.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n      ');
      const bullets = sec.bulletPoints?.length
        ? `\n      <ul>${sec.bulletPoints.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
        : '';
      return `<h2>${escapeHtml(sec.heading)}</h2>\n      ${paras}${bullets}`;
    })
    .join('\n      ');

  const faqsHtml = page.faqs
    .map((faq) => `<h3>${escapeHtml(faq.question)}</h3>\n      <p>${escapeHtml(faq.answer)}</p>`)
    .join('\n      ');

  const relatedHtml = page.relatedSlugs
    .filter((slug) => Boolean(SEO_PAGES[slug]))
    .map((slug) => `<li><a href="${escapeHtml(slug)}" style="color:#22d3ee">${escapeHtml(SEO_PAGES[slug].h1)}</a></li>`)
    .join('\n          ');

  return `<main>
        <p><a href="/" style="color:#22d3ee;font-weight:700">Auction Pitch</a> · <a href="/cricket-auction-hub" style="color:#22d3ee">All Cricket Auction Guides</a></p>
        <h1 style="font-size:2rem;font-weight:900;margin:12px 0">${escapeHtml(page.h1)}</h1>
        <p style="font-size:1.1rem;color:#cbd5e1">${escapeHtml(page.introLead)}</p>
        <p style="color:#94a3b8">${escapeHtml(page.introDescription)}</p>
        <p><a href="/" style="color:#22d3ee;font-weight:800">Play Auction Pitch Free Online →</a></p>${quickFactsHtml}
        <h2>Key Features</h2>
        <ul>
          ${highlightsHtml}
        </ul>${stepsHtml}${tableHtml}
        ${sectionsHtml}
        <h2>Pro Strategy Tip: ${escapeHtml(page.tacticalTip.title)}</h2>
        <p>${escapeHtml(page.tacticalTip.advice)}</p>
        <h2>Frequently Asked Questions</h2>
        ${faqsHtml}
        <nav aria-label="Related Guides">
          <h2>Related Guides &amp; Site Info</h2>
          <ul>
            <li><a href="/cricket-auction-hub" style="color:#22d3ee">Cricket Auction Hub</a></li>
            ${relatedHtml}
            <li><a href="/about" style="color:#94a3b8">About Auction Pitch</a></li>
            <li><a href="/privacy-policy" style="color:#94a3b8">Privacy Policy</a></li>
            <li><a href="/terms-of-service" style="color:#94a3b8">Terms of Service</a></li>
            <li><a href="/disclaimer" style="color:#94a3b8">Disclaimer</a></li>
            <li><a href="/contact" style="color:#94a3b8">Contact Us</a></li>
          </ul>
        </nav>
      </main>`;
}

function buildLegalInnerHtml(page: LegalPageData): string {
  const sectionsHtml = page.sections
    .map((sec) => {
      const paras = sec.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n      ');
      const bullets = sec.bulletPoints?.length
        ? `\n      <ul>${sec.bulletPoints.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
        : '';
      return `<h2>${escapeHtml(sec.heading)}</h2>\n      ${paras}${bullets}`;
    })
    .join('\n      ');

  return `<main>
        <p><a href="/" style="color:#22d3ee;font-weight:700">Auction Pitch Home</a></p>
        <h1 style="font-size:2rem;font-weight:900;margin:12px 0">${escapeHtml(page.h1)}</h1>
        <p>Last Updated: ${escapeHtml(page.lastUpdated)}</p>
        <p>${escapeHtml(page.intro)}</p>
        ${sectionsHtml}
        <nav aria-label="Site Navigation">
          <ul>
            <li><a href="/" style="color:#22d3ee">Home – Play Auction Pitch</a></li>
            <li><a href="/cricket-auction-hub" style="color:#22d3ee">Cricket Auction Hub</a></li>
            <li><a href="/about" style="color:#94a3b8">About</a></li>
            <li><a href="/privacy-policy" style="color:#94a3b8">Privacy Policy</a></li>
            <li><a href="/terms-of-service" style="color:#94a3b8">Terms of Service</a></li>
            <li><a href="/disclaimer" style="color:#94a3b8">Disclaimer</a></li>
            <li><a href="/contact" style="color:#94a3b8">Contact</a></li>
          </ul>
        </nav>
      </main>`;
}

function buildHubInnerHtml(): string {
  const categoryHtml = SEO_CATEGORIES.map((cat) => {
    const items = cat.slugs
      .filter((slug) => Boolean(SEO_PAGES[slug]))
      .map((slug) => `<li><a href="${escapeHtml(slug)}" style="color:#22d3ee">${escapeHtml(SEO_PAGES[slug].title)}</a></li>`)
      .join('\n          ');
    return `<h2>${escapeHtml(cat.name)}</h2>\n      <p>${escapeHtml(cat.description)}</p>\n      <ul>\n        ${items}\n      </ul>`;
  }).join('\n      ');

  return `<main>
        <h1 style="font-size:2rem;font-weight:900;margin:12px 0">IPL Cricket Auction &amp; Strategy Hub</h1>
        <p>Explore all ${SEO_SLUGS.length} free IPL &amp; cricket auction game guides, live bidding tactics, team-building blueprints, offline Delhi event details, and multiplayer walkthroughs on Auction Pitch.</p>
        <p><a href="/" style="color:#22d3ee;font-weight:800">Play Auction Pitch Free Online →</a></p>
        ${categoryHtml}
        <nav aria-label="Legal & Info">
          <ul>
            <li><a href="/about" style="color:#94a3b8">About</a></li>
            <li><a href="/privacy-policy" style="color:#94a3b8">Privacy Policy</a></li>
            <li><a href="/terms-of-service" style="color:#94a3b8">Terms of Service</a></li>
            <li><a href="/disclaimer" style="color:#94a3b8">Disclaimer</a></li>
            <li><a href="/contact" style="color:#94a3b8">Contact</a></li>
          </ul>
        </nav>
      </main>`;
}

function buildHomepageInnerHtml(): string {
  const links = SEO_SLUGS.map(
    (slug) => `<li><a href="${escapeHtml(slug)}" style="color:#22d3ee">${escapeHtml(SEO_PAGES[slug].title)}</a></li>`
  ).join('\n          ');

  return `<main>
        <h1 style="font-size:2rem;font-weight:900;margin:12px 0">Auction Pitch – Free Online IPL &amp; Cricket Auction Game</h1>
        <p>Play the free real-time multiplayer IPL auction game and cricket auction simulator in your browser. Bid live with a ₹100 Cr or ₹125 Cr purse against friends or smart AI bots with zero download required.</p>
        <h2>Top Features of Auction Pitch</h2>
        <ul>
          <li>Real-time multiplayer private rooms with 6-character WhatsApp share codes and live room chat</li>
          <li>Daily Free IPL Mini Auctions and highlighted ₹9 IPL Mega Auctions with exciting prizes</li>
          <li>Instant Free Solo mode against 9 smart budget-aware IPL franchise AI teams</li>
          <li>Auction Pitch Presents REAL AUCTION – Offline IPL-Style Event in Delhi (Tentative 27 December, Venue revealing soon) organized by Divye Lalwani (Founder of numystic.in), ₹999 tickets with 100% Refund Guarantee</li>
        </ul>
        <nav aria-label="Explore Auction Pitch Guides">
          <h2>Explore All IPL Auction Guides &amp; Offline Event Pages</h2>
          <ul>
            <li><a href="/cricket-auction-hub" style="color:#22d3ee">IPL Cricket Auction Master Hub</a></li>
            ${links}
            <li><a href="/about" style="color:#94a3b8">About Auction Pitch</a></li>
            <li><a href="/privacy-policy" style="color:#94a3b8">Privacy Policy</a></li>
            <li><a href="/terms-of-service" style="color:#94a3b8">Terms of Service</a></li>
            <li><a href="/disclaimer" style="color:#94a3b8">Disclaimer</a></li>
            <li><a href="/contact" style="color:#94a3b8">Contact Us</a></li>
          </ul>
        </nav>
      </main>`;
}

function buildGeneratedSitemapXml(): string {
  const today = new Date().toISOString().slice(0, 10);
  const urls: Array<{ loc: string; changefreq: string; priority: string }> = [
    { loc: `${BASE_URL}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${BASE_URL}/cricket-auction-hub`, changefreq: 'weekly', priority: '0.9' },
  ];

  for (const slug of SEO_SLUGS) {
    const clean = slug.replace(/^\/+|\/+$/g, '');
    if (!clean) continue;
    const page = SEO_PAGES[slug];
    const priority = page?.isOfflineEventPage
      ? '0.95'
      : ['/ipl-auction-2026', '/ipl-mock-auction-online', '/ipl-auction-game-with-friends', '/ipl-2026-mega-auction-simulator', '/ipl-auction-game', '/cricket-auction-game'].includes(slug)
        ? '0.95'
        : '0.85';
    urls.push({
      loc: `${BASE_URL}/${clean}`,
      changefreq: page?.isOfflineEventPage ? 'daily' : 'weekly',
      priority,
    });
  }

  for (const legal of Object.values(LEGAL_PAGES)) {
    const clean = legal.slug.replace(/^\/+|\/+$/g, '');
    if (!clean) continue;
    urls.push({
      loc: `${BASE_URL}/${clean}`,
      changefreq: 'monthly',
      priority: clean === 'about' ? '0.75' : '0.6',
    });
  }

  const entries = urls
    .map(
      (u) => `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

function injectAdSenseAccountMeta(html: string, clientId: string): string {
  if (!/^ca-pub-\d{10,}$/.test(clientId)) return html;
  if (html.includes('name="google-adsense-account"')) return html;
  return html.replace(
    /<\/head>/i,
    `    <meta name="google-adsense-account" content="${escapeHtml(clientId)}" />\n  </head>`
  );
}

function injectRouteSeo(
  baseHtml: string,
  opts: {
    title: string;
    description: string;
    canonicalUrl: string;
    ogImage?: string;
    schema: Record<string, unknown>;
    innerHtml: string;
  }
): string {
  const safeTitle = escapeHtml(opts.title);
  const safeDesc = escapeHtml(opts.description);
  const safeCanonical = escapeHtml(opts.canonicalUrl);
  const schemaJson = JSON.stringify(opts.schema).replace(/<\/script/gi, '<\\/script');

  let html = baseHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${safeTitle}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    () => `<link rel="canonical" href="${safeCanonical}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:url" content="${safeCanonical}" />`
  );
  if (opts.ogImage) {
    const safeOgImage = escapeHtml(opts.ogImage);
    html = html.replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:image" content="${safeOgImage}" />`
    );
    html = html.replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="twitter:image" content="${safeOgImage}" />`
    );
  }
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="twitter:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="twitter:description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    () => `<script type="application/ld+json">\n    ${schemaJson}\n    </script>`
  );
  // Inject visible semantic HTML directly inside <div id="root"> so Googlebot crawls full content on byte 1
  html = html.replace(/<div\s+id="root"><\/div>/i, () => wrapVisiblePrerenderShell(opts.innerHtml));
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, () => `<noscript>${opts.innerHtml}</noscript>`);

  return html;
}

export function prerenderSeoRoutesPlugin(adSenseClientId = ''): Plugin {
  let outDir = 'dist';
  const cleanedId = adSenseClientId.trim();
  const validClientId = /^ca-pub-\d{10,}$/.test(cleanedId)
    ? cleanedId
    : /^pub-\d{10,}$/.test(cleanedId)
      ? `ca-${cleanedId}`
      : '';

  return {
    name: 'prerender-seo-routes',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const indexPath = path.join(outDir, 'index.html');
      if (!fs.existsSync(indexPath)) return;

      let baseHtml = fs.readFileSync(indexPath, 'utf-8');

      // If VITE_ADSENSE_CLIENT_ID is set, inject official AdSense account meta tag and populate dist/ads.txt
      if (validClientId) {
        baseHtml = injectAdSenseAccountMeta(baseHtml, validClientId);

        const publisherId = validClientId.replace(/^ca-/, '');
        const adsTxtContent = `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0\n`;
        fs.writeFileSync(path.join(outDir, 'ads.txt'), adsTxtContent, 'utf-8');
      }

      // 0. Inject visible prerendered HTML into homepage dist/index.html so Googlebot crawls every internal link immediately
      const homepageHtml = baseHtml.replace(
        /<div\s+id="root"><\/div>/i,
        () => wrapVisiblePrerenderShell(buildHomepageInnerHtml())
      );
      fs.writeFileSync(indexPath, homepageHtml, 'utf-8');

      // 1. Emit static HTML for /cricket-auction-hub
      const hubCanonical = `${BASE_URL}/cricket-auction-hub`;
      const hubTitle = 'IPL Cricket Auction Hub – Complete Simulator & Strategy Guides';
      const hubDesc = `Explore all ${SEO_SLUGS.length} free IPL & cricket auction game guides, live bidding tactics, team-building blueprints, and multiplayer walkthroughs on Auction Pitch.`;
      const hubSchema = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            '@id': `${hubCanonical}#collection`,
            url: hubCanonical,
            name: hubTitle,
            description: hubDesc,
            isPartOf: { '@type': 'WebSite', '@id': `${BASE_URL}/#website`, name: 'Auction Pitch', url: BASE_URL },
          },
          {
            '@type': 'BreadcrumbList',
            '@id': `${hubCanonical}#breadcrumb`,
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL },
              { '@type': 'ListItem', position: 2, name: 'Cricket Auction Hub', item: hubCanonical },
            ],
          },
        ],
      };

      const hubHtml = injectRouteSeo(baseHtml, {
        title: hubTitle,
        description: hubDesc,
        canonicalUrl: hubCanonical,
        schema: hubSchema,
        innerHtml: buildHubInnerHtml(),
      });
      fs.writeFileSync(path.join(outDir, 'cricket-auction-hub.html'), hubHtml, 'utf-8');

      // 2. Emit static HTML for every SEO landing page
      for (const page of Object.values(SEO_PAGES)) {
        const cleanSlug = page.slug.replace(/^\/+|\/+$/g, '');
        if (!cleanSlug) continue;

        const canonicalUrl = `${BASE_URL}/${cleanSlug}`;
        const pageHtml = injectRouteSeo(baseHtml, {
          title: page.title,
          description: page.metaDescription,
          canonicalUrl,
          ogImage: page.isOfflineEventPage ? `${BASE_URL}${OFFLINE_EVENT_CONFIG.bannerPath}` : undefined,
          schema: buildPageSchema(page, canonicalUrl),
          innerHtml: buildPageInnerHtml(page),
        });

        fs.writeFileSync(path.join(outDir, `${cleanSlug}.html`), pageHtml, 'utf-8');
      }

      // 3. Emit static HTML for every Trust & Legal page (/about, /privacy-policy, /terms-of-service, /contact, /disclaimer)
      for (const legalPage of Object.values(LEGAL_PAGES)) {
        const cleanSlug = legalPage.slug.replace(/^\/+|\/+$/g, '');
        if (!cleanSlug) continue;

        const canonicalUrl = `${BASE_URL}/${cleanSlug}`;
        const legalHtml = injectRouteSeo(baseHtml, {
          title: legalPage.title,
          description: legalPage.metaDescription,
          canonicalUrl,
          schema: buildLegalSchema(legalPage, canonicalUrl),
          innerHtml: buildLegalInnerHtml(legalPage),
        });

        fs.writeFileSync(path.join(outDir, `${cleanSlug}.html`), legalHtml, 'utf-8');
      }

      // 4. Emit always-synced sitemap.xml covering homepage, hub, all SEO pages, and all legal pages
      fs.writeFileSync(path.join(outDir, 'sitemap.xml'), buildGeneratedSitemapXml(), 'utf-8');
    },
  };
}
