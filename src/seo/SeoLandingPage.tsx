import React, { useState } from 'react';
import { SeoPageData, SEO_PAGES, SEO_SLUGS, BASE_URL } from './seoPagesData';
import { usePageMetadata } from './usePageMetadata';
import AdUnit from '../components/AdUnit';
import { ADSENSE_SLOTS } from '../lib/adsense';
import OfflineEventBanner from '../components/OfflineEventBanner';
import OfflineEventBookingModal from '../components/OfflineEventBookingModal';
import { OFFLINE_EVENT_CONFIG, buildOfflineEventUpiLinks } from '../data/offlineEvent';
import {
  Wallet,
  Users,
  Bot,
  Trophy,
  Timer,
  Shield,
  Play,
  ArrowRight,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Lightbulb,
  Home,
  Layers,
  CheckCircle2,
  Cookie,
  Smartphone,
  Ticket,
} from 'lucide-react';

interface SeoLandingPageProps {
  page: SeoPageData;
  onNavigate: (path: string) => void;
  onStartPlay?: () => void;
  onOpenCookieSettings?: () => void;
}

export default function SeoLandingPage({
  page,
  onNavigate,
  onStartPlay,
  onOpenCookieSettings,
}: SeoLandingPageProps) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const offlineUpi = buildOfflineEventUpiLinks(1);

  const canonicalUrl = `${BASE_URL}${page.slug}`;
  const totalGuides = SEO_SLUGS.length;

  // Structured Data Schema for Search Engines
  const schemaGraph: Record<string, unknown>[] = [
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
      breadcrumb: {
        '@id': `${canonicalUrl}#breadcrumb`,
      },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: BASE_URL,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Cricket Auction Hub',
          item: `${BASE_URL}/cricket-auction-hub`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: page.h1,
          item: canonicalUrl,
        },
      ],
    },
    {
      '@type': 'SoftwareApplication',
      name: 'Auction Pitch',
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web, iOS, Android, Desktop',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'INR',
      },
      description: 'Free online IPL auction simulator and cricket squad management game with live bidding and AI bots.',
    },
    {
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      mainEntity: page.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    },
  ];

  if (page.howToSteps && page.howToSteps.length > 0) {
    schemaGraph.push({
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
    schemaGraph.push(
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

  usePageMetadata({
    title: page.title,
    description: page.metaDescription,
    canonicalUrl,
    ogImage: page.isOfflineEventPage ? `${BASE_URL}${OFFLINE_EVENT_CONFIG.bannerPath}` : undefined,
    schema: {
      '@context': 'https://schema.org',
      '@graph': schemaGraph,
    },
  });

  const getHighlightIcon = (iconName: string) => {
    switch (iconName) {
      case 'wallet':
        return <Wallet className="w-6 h-6 text-yellow-400" />;
      case 'timer':
        return <Timer className="w-6 h-6 text-cyan-400" />;
      case 'bot':
        return <Bot className="w-6 h-6 text-purple-400" />;
      case 'users':
        return <Users className="w-6 h-6 text-green-400" />;
      case 'trophy':
        return <Trophy className="w-6 h-6 text-amber-400" />;
      case 'shield':
      default:
        return <Shield className="w-6 h-6 text-blue-400" />;
    }
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  const handlePlayClick = () => {
    if (onStartPlay) {
      onStartPlay();
    } else {
      onNavigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 font-sans selection:bg-cyan-500 selection:text-black">
      {/* Top Header / Sticky Navigation Bar */}
      <header className="sticky top-0 z-50 bg-[#07090e]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="flex items-center gap-2.5 group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center font-black text-black text-base shadow-[0_0_15px_rgba(6,182,212,0.4)] group-hover:scale-105 transition-transform">
              AP
            </div>
            <div className="flex flex-col">
              <span className="text-base font-black tracking-tight text-white font-display group-hover:text-cyan-400 transition-colors">
                Auction Pitch
              </span>
              <span className="text-[9px] font-bold text-cyan-400 uppercase tracking-widest -mt-0.5">
                IPL Cricket Simulator
              </span>
            </div>
          </a>

          <div className="flex items-center gap-3">
            <a
              href="/cricket-auction-hub"
              onClick={(e) => handleLinkClick(e, '/cricket-auction-hub')}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 hover:text-white transition-all cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>All Guides & Hub</span>
            </a>

            {page.isOfflineEventPage && (
              <a
                href={offlineUpi.any}
                target={offlineUpi.linkTarget}
                rel={offlineUpi.linkTarget ? 'noopener noreferrer' : undefined}
                className="px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-black font-black uppercase text-xs tracking-wider hover:brightness-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(245,158,11,0.35)] flex items-center gap-1.5 whitespace-nowrap"
              >
                <Ticket className="w-3.5 h-3.5" />
                <span>Buy Ticket ₹999</span>
              </a>
            )}

            <button
              onClick={handlePlayClick}
              className="px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-black uppercase text-xs tracking-wider hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(34,211,238,0.35)] flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play Game</span>
            </button>
          </div>
        </div>
      </header>

      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
        <ol className="flex items-center flex-wrap gap-2 text-xs text-slate-400">
          <li className="flex items-center gap-1.5">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="flex items-center gap-1 hover:text-cyan-400 transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </a>
            <ChevronRight className="w-3 h-3 text-slate-600" />
          </li>
          <li className="flex items-center gap-1.5">
            <a
              href="/cricket-auction-hub"
              onClick={(e) => handleLinkClick(e, '/cricket-auction-hub')}
              className="hover:text-cyan-400 transition-colors cursor-pointer"
            >
              Cricket Auction Hub
            </a>
            <ChevronRight className="w-3 h-3 text-slate-600" />
          </li>
          <li className="text-cyan-400 font-semibold truncate max-w-[200px] sm:max-w-none" aria-current="page">
            {page.badge}
          </li>
        </ol>
      </nav>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Hero Section */}
        <header className="max-w-4xl mx-auto text-center mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-black uppercase tracking-wider mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{page.badge} • {page.category}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black text-white tracking-tight leading-[1.15] mb-6 font-display">
            {page.h1}
          </h1>

          <p className="text-lg sm:text-xl font-medium text-slate-300 leading-relaxed max-w-3xl mx-auto mb-4">
            {page.introLead}
          </p>

          <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-2xl mx-auto mb-8">
            {page.introDescription}
          </p>

          {/* Primary Action Buttons */}
          {page.isOfflineEventPage ? (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <a
                  href={offlineUpi.any}
                  target={offlineUpi.linkTarget}
                  rel={offlineUpi.linkTarget ? 'noopener noreferrer' : undefined}
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-black font-black uppercase text-sm tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(245,158,11,0.45)] flex items-center justify-center gap-2"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Buy Ticket · Pay ₹999 via UPI</span>
                </a>

                <button
                  type="button"
                  onClick={() => setShowOfflineModal(true)}
                  className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-amber-400/40 text-amber-200 font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Ticket className="w-4 h-4 text-amber-300" />
                  <span>Confirm Seat / Scan QR</span>
                </button>
              </div>
              <p className="text-[11px] text-emerald-300 font-semibold">
                Instant UPI App Pay (₹999 prefilled to {OFFLINE_EVENT_CONFIG.upiId}) • Tentative Date: {OFFLINE_EVENT_CONFIG.tentativeDate}, Delhi • 100% Refund Guarantee if minimum responses are not met
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button
                  onClick={handlePlayClick}
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-cyan-400 via-cyan-300 to-blue-500 text-black font-black uppercase text-sm tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(34,211,238,0.4)] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Launch Auction Now Free</span>
                </button>

                <a
                  href="/cricket-auction-hub"
                  onClick={(e) => handleLinkClick(e, '/cricket-auction-hub')}
                  className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-sm tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-cyan-400" />
                  <span>Explore All {totalGuides} Guides</span>
                </a>
              </div>

              {/* Notice of authenticity */}
              <p className="text-[11px] text-slate-500 mt-4">
                * 100% Free browser simulation • No downloads or mandatory accounts required • Virtual in-game currency
              </p>
            </>
          )}

          {/* Optional Quick Facts Strip */}
          {page.quickFacts && page.quickFacts.length > 0 && (
            <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-3xl mx-auto">
              {page.quickFacts.map((fact, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-[#0c1017]/90 border border-white/10 text-center"
                >
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
                    {fact.label}
                  </div>
                  <div className="text-sm sm:text-base font-black text-cyan-300 font-display">
                    {fact.value}
                  </div>
                </div>
              ))}
            </div>
          )}
        </header>

        {/* Featured Delhi Offline Event Poster Banner (Hero on offline event pages) */}
        {page.isOfflineEventPage && (
          <div className="mb-14 sm:mb-16">
            <OfflineEventBanner
              variant="hero"
              directUpi
              onBookTicket={() => setShowOfflineModal(true)}
              onNavigate={onNavigate}
            />
          </div>
        )}

        {/* 4 Feature Highlights Grid */}
        <section aria-label="Key Simulation Features" className="mb-16 sm:mb-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {page.keyHighlights.map((highlight, idx) => (
              <div
                key={idx}
                className="p-6 rounded-3xl bg-[#0c1017]/80 border border-white/10 hover:border-cyan-500/30 transition-all group shadow-lg"
              >
                <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  {getHighlightIcon(highlight.icon)}
                </div>
                <h3 className="text-base font-black text-white uppercase tracking-tight mb-2">
                  {highlight.title}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {highlight.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Optional Step-by-Step How-To Walkthrough */}
        {page.howToSteps && page.howToSteps.length > 0 && (
          <section aria-label="How to Play Step by Step" className="mb-16 sm:mb-20">
            <div className="text-center max-w-2xl mx-auto mb-8">
              <span className="text-xs font-black text-cyan-400 uppercase tracking-widest block mb-2">
                Step-by-Step Guide
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight font-display">
                How to Get Started in Minutes
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {page.howToSteps.map((item, idx) => (
                <div
                  key={idx}
                  className="p-6 rounded-3xl bg-[#0c1017]/80 border border-white/10 hover:border-cyan-500/30 transition-all"
                >
                  <div className="text-2xl font-black text-cyan-400/90 font-display mb-3">
                    {item.step}
                  </div>
                  <h3 className="text-base font-black text-white tracking-tight mb-2">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Content Layout: Main Article + Sticky Strategy Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 mb-16 sm:mb-20">
          {/* Main Article Content */}
          <article className="lg:col-span-8 space-y-10">
            {page.comparisonTable && (
              <section className="p-6 sm:p-8 rounded-3xl bg-[#0c1017]/80 border border-cyan-500/20 shadow-xl overflow-hidden">
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-2 font-display">
                  {page.comparisonTable.heading}
                </h2>
                {page.comparisonTable.subheading && (
                  <p className="text-xs font-bold text-cyan-400 uppercase tracking-wider mb-6">
                    {page.comparisonTable.subheading}
                  </p>
                )}
                <div className="overflow-x-auto -mx-2 px-2">
                  <table className="w-full text-left border-collapse min-w-[520px]">
                    <thead>
                      <tr className="border-b border-white/10">
                        {page.comparisonTable.columns.map((col, cIdx) => (
                          <th
                            key={cIdx}
                            className="py-3 px-3 text-[11px] font-black uppercase tracking-wider text-cyan-300 bg-white/[0.03]"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-xs sm:text-sm">
                      {page.comparisonTable.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-white/[0.02] transition-colors">
                          {row.map((cell, cellIdx) => (
                            <td
                              key={cellIdx}
                              className={`py-3.5 px-3 align-top ${
                                cellIdx === 0 ? 'font-bold text-white' : 'text-slate-300'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {page.sections.map((section, idx) => (
              <section
                key={idx}
                className="p-6 sm:p-8 rounded-3xl bg-[#0c1017]/70 border border-white/10 shadow-xl"
              >
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-2 font-display">
                  {section.heading}
                </h2>
                {section.subheading && (
                  <p className="text-xs font-bold text-cyan-400 uppercase tracking-wider mb-6">
                    {section.subheading}
                  </p>
                )}

                <div className="space-y-4 text-slate-300 text-sm sm:text-base leading-relaxed">
                  {section.paragraphs.map((p, pIdx) => (
                    <p key={pIdx}>{p}</p>
                  ))}
                </div>

                {section.bulletPoints && section.bulletPoints.length > 0 && (
                  <ul className="mt-6 space-y-2.5 pt-4 border-t border-white/5">
                    {section.bulletPoints.map((point, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-3 text-xs sm:text-sm text-slate-300">
                        <CheckCircle2 className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {section.callout && (
                  <div className="mt-6 p-4 sm:p-5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-start gap-3">
                    <Lightbulb className="w-5 h-5 text-cyan-400 mt-0.5 shrink-0" />
                    <p className="text-xs sm:text-sm text-cyan-200 font-medium">
                      {section.callout}
                    </p>
                  </div>
                )}
              </section>
            ))}
          </article>

          {/* Sticky Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            {/* Tactical Tip Box */}
            <div className="p-6 rounded-3xl bg-gradient-to-b from-yellow-400/10 to-amber-500/5 border border-yellow-400/30 shadow-xl">
              <div className="flex items-center gap-2 text-yellow-400 mb-3">
                <Lightbulb className="w-5 h-5" />
                <span className="text-xs font-black uppercase tracking-wider">Tactical Master Tip</span>
              </div>
              <h3 className="text-lg font-black text-white tracking-tight mb-2">
                {page.tacticalTip.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-4">
                {page.tacticalTip.advice}
              </p>
              <button
                onClick={handlePlayClick}
                className="w-full py-3 rounded-xl bg-yellow-400/20 hover:bg-yellow-400/30 border border-yellow-400/40 text-yellow-300 font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Try This In Game</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick Game Specs Card */}
            <div className="p-6 rounded-3xl bg-[#0c1017]/90 border border-white/10 shadow-lg space-y-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
                Auction Pitch Fast Facts
              </h3>
              <div className="divide-y divide-white/5 text-xs">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-400">Platform</span>
                  <span className="text-white font-bold">Web (Mobile + PC)</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-400">Cost</span>
                  <span className="text-emerald-400 font-black">100% Free</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-400">Starting Purse</span>
                  <span className="text-white font-bold">₹100 Crore</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-400">Timer Intervals</span>
                  <span className="text-white font-bold">10s / 15s / 30s</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-400">Multiplayer</span>
                  <span className="text-cyan-400 font-bold">Private Rooms & Codes</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-400">AI Opponents</span>
                  <span className="text-purple-400 font-bold">Adaptive Bots Included</span>
                </div>
              </div>

              {page.isOfflineEventPage ? (
                <a
                  href={offlineUpi.any}
                  target={offlineUpi.linkTarget}
                  rel={offlineUpi.linkTarget ? 'noopener noreferrer' : undefined}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-105 text-black font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Buy Ticket · Pay ₹999 UPI</span>
                </a>
              ) : (
                <button
                  onClick={handlePlayClick}
                  className="w-full py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-cyan-400 fill-current" />
                  <span>Start Playing</span>
                </button>
              )}
            </div>
          </aside>
        </div>

        {/* Policy-Safe Content Ad Slot (renders only when AdSense is configured + consented) */}
        <AdUnit slot={ADSENSE_SLOTS.article} format="auto" />

        {/* Frequently Asked Questions Section */}
        <section aria-labelledby="faq-heading" className="max-w-4xl mx-auto mb-16 sm:mb-20">
          <div className="text-center mb-10">
            <span className="text-xs font-black text-cyan-400 uppercase tracking-widest block mb-2">
              Got Questions?
            </span>
            <h2 id="faq-heading" className="text-3xl font-black text-white tracking-tight font-display">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {page.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#0c1017]/80 border border-white/10 overflow-hidden transition-colors"
                >
                  <button
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full p-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="text-sm sm:text-base font-bold text-white">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-cyan-400 transition-transform duration-200 shrink-0 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-white/5 pt-3">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Related Guides / Internal Links Section */}
        <section aria-labelledby="related-heading" className="mb-16 sm:mb-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-black text-cyan-400 uppercase tracking-widest block mb-1">
                Explore More
              </span>
              <h2 id="related-heading" className="text-2xl sm:text-3xl font-black text-white tracking-tight font-display">
                Related Cricket Auction Topics
              </h2>
            </div>
            <a
              href="/cricket-auction-hub"
              onClick={(e) => handleLinkClick(e, '/cricket-auction-hub')}
              className="text-xs font-bold text-cyan-400 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>View All {totalGuides} Topics</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {page.relatedSlugs.map((slug) => {
              const relPage = SEO_PAGES[slug];
              if (!relPage) return null;
              return (
                <a
                  key={slug}
                  href={slug}
                  onClick={(e) => handleLinkClick(e, slug)}
                  className="p-5 rounded-2xl bg-[#0c1017]/80 border border-white/10 hover:border-cyan-500/40 hover:bg-cyan-500/5 transition-all flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <span className="text-[10px] font-black text-cyan-400 uppercase tracking-wider block mb-2">
                      {relPage.badge}
                    </span>
                    <h3 className="text-sm font-black text-white tracking-tight mb-2 group-hover:text-cyan-400 transition-colors">
                      {relPage.title.split('–')[0].trim()}
                    </h3>
                    <p className="text-xs text-slate-400 line-clamp-2 mb-4">
                      {relPage.metaDescription}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-cyan-400 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    <span>Read Guide</span>
                    <ChevronRight className="w-3 h-3" />
                  </span>
                </a>
              );
            })}
          </div>
        </section>

        {/* Offline Delhi Event Banner on All Standard SEO Guides */}
        {!page.isOfflineEventPage && (
          <div className="mb-14 sm:mb-16">
            <OfflineEventBanner
              variant="compact"
              onBookTicket={() => setShowOfflineModal(true)}
              onNavigate={onNavigate}
            />
          </div>
        )}

        {/* Final High-Contrast CTA Banner */}
        {page.isOfflineEventPage ? (
          <section className="p-8 sm:p-12 rounded-[2.5rem] bg-gradient-to-r from-amber-950/60 via-[#0c1017] to-yellow-950/50 border border-amber-400/40 text-center relative overflow-hidden shadow-2xl">
            <div className="max-w-2xl mx-auto relative z-10">
              <span className="text-xs font-black text-amber-300 uppercase tracking-[0.25em] block mb-3">
                Tentative Date: {OFFLINE_EVENT_CONFIG.tentativeDate} · Delhi
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight mb-4 font-display">
                Book Your Offline IPL Auction Ticket Now
              </h2>
              <p className="text-sm sm:text-base text-slate-300 mb-8 leading-relaxed">
                Pay ₹999 directly via UPI (Google Pay, PhonePe, Paytm, BHIM) to reserve your audience seat for Real Auction Delhi organized by {OFFLINE_EVENT_CONFIG.organizerName}. 100% refund guaranteed if minimum required responses are not reached.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <a
                  href={offlineUpi.any}
                  target={offlineUpi.linkTarget}
                  rel={offlineUpi.linkTarget ? 'noopener noreferrer' : undefined}
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-black font-black uppercase text-xs tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(245,158,11,0.4)] flex items-center justify-center gap-2"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Buy Ticket · Pay ₹999 via UPI</span>
                </a>
                <button
                  type="button"
                  onClick={() => setShowOfflineModal(true)}
                  className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  Confirm Seat / Scan QR
                </button>
              </div>
            </div>
          </section>
        ) : (
          <section className="p-8 sm:p-12 rounded-[2.5rem] bg-gradient-to-r from-cyan-950/60 via-[#0c1017] to-blue-950/60 border border-cyan-500/30 text-center relative overflow-hidden shadow-2xl">
            <div className="max-w-2xl mx-auto relative z-10">
              <span className="text-xs font-black text-cyan-400 uppercase tracking-[0.25em] block mb-3">
                Ready to Win the Auction?
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight mb-4 font-display">
                Step Into the Gavel Room Right Now
              </h2>
              <p className="text-sm sm:text-base text-slate-300 mb-8 leading-relaxed">
                No registration needed. Start with ₹100 Crore, place live bids, and craft your championship cricket squad in minutes.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button
                  onClick={handlePlayClick}
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-black uppercase text-xs tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(34,211,238,0.4)] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play Auction Pitch Free</span>
                </button>
                <a
                  href="/cricket-auction-hub"
                  onClick={(e) => handleLinkClick(e, '/cricket-auction-hub')}
                  className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  Browse All Guides
                </a>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-20 border-t border-white/10 bg-[#05070b] py-12 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-slate-400">
          <div className="flex flex-col items-center md:items-start gap-1">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="text-base font-black text-white font-display hover:text-cyan-400 transition-colors cursor-pointer"
            >
              Auction Pitch
            </a>
            <p className="text-[11px] text-slate-500 text-center md:text-left">
              The #1 free online IPL cricket auction simulation and team builder game.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-bold">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Game Home
            </a>
            <a
              href="/cricket-auction-hub"
              onClick={(e) => handleLinkClick(e, '/cricket-auction-hub')}
              className="hover:text-cyan-400 transition-colors cursor-pointer"
            >
              Topic Hub
            </a>
            <a
              href="/play-auction-game"
              onClick={(e) => handleLinkClick(e, '/play-auction-game')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Play Auction Game
            </a>
            <a
              href="/ipl-auction-game"
              onClick={(e) => handleLinkClick(e, '/ipl-auction-game')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              IPL Auction Game
            </a>
            <a
              href="/best-ipl-auction-game"
              onClick={(e) => handleLinkClick(e, '/best-ipl-auction-game')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Best IPL Game
            </a>
            <a
              href="/build-your-ipl-team"
              onClick={(e) => handleLinkClick(e, '/build-your-ipl-team')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Build Your Team
            </a>
            <a
              href="/offline-ipl-auction-delhi"
              onClick={(e) => handleLinkClick(e, '/offline-ipl-auction-delhi')}
              className="text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
            >
              Delhi Offline Event
            </a>
            <a
              href="/divye-lalwani-auction-pitch"
              onClick={(e) => handleLinkClick(e, '/divye-lalwani-auction-pitch')}
              className="hover:text-cyan-400 transition-colors cursor-pointer"
            >
              Divye Lalwani (numystic.in)
            </a>
            <a
              href="/ipl-auction-strategy"
              onClick={(e) => handleLinkClick(e, '/ipl-auction-strategy')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Strategy Guide
            </a>
          </div>

          <div className="flex flex-col items-center md:items-end gap-2">
            <div className="flex flex-wrap items-center justify-center md:justify-end gap-4 text-[11px] font-bold text-slate-400">
              <a href="/about" onClick={(e) => handleLinkClick(e, '/about')} className="hover:text-white transition-colors">
                About
              </a>
              <a href="/privacy-policy" onClick={(e) => handleLinkClick(e, '/privacy-policy')} className="hover:text-white transition-colors">
                Privacy Policy
              </a>
              <a href="/terms-of-service" onClick={(e) => handleLinkClick(e, '/terms-of-service')} className="hover:text-white transition-colors">
                Terms &amp; Refunds
              </a>
              <a href="/disclaimer" onClick={(e) => handleLinkClick(e, '/disclaimer')} className="hover:text-white transition-colors">
                Disclaimer
              </a>
              <a href="/contact" onClick={(e) => handleLinkClick(e, '/contact')} className="hover:text-white transition-colors">
                Contact
              </a>
              {onOpenCookieSettings && (
                <button
                  type="button"
                  onClick={onOpenCookieSettings}
                  className="inline-flex items-center gap-1 hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  <Cookie className="w-3 h-3" />
                  <span>Cookie Settings</span>
                </button>
              )}
            </div>
            <p className="text-[10px] text-slate-600 text-center md:text-right">
              Organized by Divye Lalwani (Founder, numystic.in). 100% ticket refund if minimum responses are not met. Not affiliated with BCCI/IPL.
            </p>
          </div>
        </div>
      </footer>

      <OfflineEventBookingModal
        isOpen={showOfflineModal}
        onClose={() => setShowOfflineModal(false)}
        onNavigate={onNavigate}
      />
    </div>
  );
}
