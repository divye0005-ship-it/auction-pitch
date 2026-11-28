import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { BASE_URL, SEO_CATEGORIES, SEO_PAGES, SEO_SLUGS, type SeoPageData } from './seoPagesData';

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

  return { '@context': 'https://schema.org', '@graph': graph };
}

function buildPageNoscriptHtml(page: SeoPageData): string {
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
    .map((slug) => `<li><a href="${escapeHtml(slug)}">${escapeHtml(SEO_PAGES[slug].h1)}</a></li>`)
    .join('\n          ');

  return `<noscript>
      <main>
        <h1>${escapeHtml(page.h1)}</h1>
        <p>${escapeHtml(page.introLead)}</p>
        <p>${escapeHtml(page.introDescription)}</p>
        <p><a href="/">Play Auction Pitch Free Online</a></p>
        <h2>Key Features</h2>
        <ul>
          ${highlightsHtml}
        </ul>${stepsHtml}${tableHtml}
        ${sectionsHtml}
        <h2>Frequently Asked Questions</h2>
        ${faqsHtml}
        <nav>
          <h2>Related Guides</h2>
          <ul>
            <li><a href="/cricket-auction-hub">Cricket Auction Hub</a></li>
            ${relatedHtml}
          </ul>
        </nav>
      </main>
    </noscript>`;
}

function buildHubNoscriptHtml(): string {
  const categoryHtml = SEO_CATEGORIES.map((cat) => {
    const items = cat.slugs
      .filter((slug) => Boolean(SEO_PAGES[slug]))
      .map((slug) => `<li><a href="${escapeHtml(slug)}">${escapeHtml(SEO_PAGES[slug].title)}</a></li>`)
      .join('\n          ');
    return `<h2>${escapeHtml(cat.name)}</h2>\n      <p>${escapeHtml(cat.description)}</p>\n      <ul>\n        ${items}\n      </ul>`;
  }).join('\n      ');

  return `<noscript>
      <main>
        <h1>IPL Cricket Auction &amp; Strategy Hub</h1>
        <p>Explore all ${SEO_SLUGS.length} free IPL &amp; cricket auction game guides, live bidding tactics, team-building blueprints, and multiplayer walkthroughs on Auction Pitch.</p>
        <p><a href="/">Play Auction Pitch Free Online</a></p>
        ${categoryHtml}
      </main>
    </noscript>`;
}

function injectRouteSeo(
  baseHtml: string,
  opts: {
    title: string;
    description: string;
    canonicalUrl: string;
    schema: Record<string, unknown>;
    noscriptHtml: string;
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
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, () => opts.noscriptHtml);

  return html;
}

export function prerenderSeoRoutesPlugin(): Plugin {
  let outDir = 'dist';

  return {
    name: 'prerender-seo-routes',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const indexPath = path.join(outDir, 'index.html');
      if (!fs.existsSync(indexPath)) return;

      const baseHtml = fs.readFileSync(indexPath, 'utf-8');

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
        noscriptHtml: buildHubNoscriptHtml(),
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
          schema: buildPageSchema(page, canonicalUrl),
          noscriptHtml: buildPageNoscriptHtml(page),
        });

        fs.writeFileSync(path.join(outDir, `${cleanSlug}.html`), pageHtml, 'utf-8');
      }
    },
  };
}
