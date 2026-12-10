import React, { useState } from 'react';
import { SEO_CATEGORIES, SEO_PAGES, SEO_SLUGS, BASE_URL } from './seoPagesData';
import { usePageMetadata } from './usePageMetadata';
import AdUnit from '../components/AdUnit';
import { ADSENSE_SLOTS } from '../lib/adsense';
import OfflineEventBanner from '../components/OfflineEventBanner';
import OfflineEventBookingModal from '../components/OfflineEventBookingModal';
import {
  Layers,
  Search,
  Play,
  ChevronRight,
  Trophy,
  Users,
  Wallet,
  Home,
  Cookie,
  Ticket,
} from 'lucide-react';

interface SeoHubPageProps {
  onNavigate: (path: string) => void;
  onStartPlay?: () => void;
  onOpenCookieSettings?: () => void;
}

export default function SeoHubPage({
  onNavigate,
  onStartPlay,
  onOpenCookieSettings,
}: SeoHubPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showOfflineModal, setShowOfflineModal] = useState(false);

  const hubCanonical = `${BASE_URL}/cricket-auction-hub`;
  const totalGuides = SEO_SLUGS.length;

  usePageMetadata({
    title: 'IPL Cricket Auction Hub – Complete Simulator & Strategy Guides',
    description: `Explore all ${totalGuides} free IPL & cricket auction game guides, live bidding tactics, team-building blueprints, and multiplayer walkthroughs on Auction Pitch.`,
    canonicalUrl: hubCanonical,
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${hubCanonical}#collection`,
          url: hubCanonical,
          name: 'IPL Cricket Auction Hub – Complete Simulator & Strategy Guides',
          description: `Directory of all ${totalGuides} cricket auction game guides and simulations.`,
          isPartOf: {
            '@type': 'WebSite',
            '@id': `${BASE_URL}/#website`,
            name: 'Auction Pitch',
            url: BASE_URL,
          },
        },
        {
          '@type': 'BreadcrumbList',
          '@id': `${hubCanonical}#breadcrumb`,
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
              item: hubCanonical,
            },
          ],
        },
      ],
    },
  });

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

  const allSlugs = Object.keys(SEO_PAGES);

  const filteredSlugs = allSlugs.filter((slug) => {
    const page = SEO_PAGES[slug];
    const matchesCategory =
      selectedCategory === 'All' || page.category === selectedCategory;
    const matchesQuery =
      searchQuery.trim() === '' ||
      page.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      page.h1.toLowerCase().includes(searchQuery.toLowerCase()) ||
      page.metaDescription.toLowerCase().includes(searchQuery.toLowerCase()) ||
      slug.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 font-sans selection:bg-cyan-500 selection:text-black">
      {/* Top Header */}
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
                Strategy Hub
              </span>
            </div>
          </a>

          <div className="flex items-center gap-3">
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
        <ol className="flex items-center gap-2 text-xs text-slate-400">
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
          <li className="text-cyan-400 font-semibold" aria-current="page">
            Cricket Auction Hub
          </li>
        </ol>
      </nav>

      {/* Hero Header */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <header className="max-w-4xl mx-auto text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-black uppercase tracking-wider mb-6">
            <Layers className="w-3.5 h-3.5" />
            <span>Master Knowledge Directory</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-[1.15] mb-6 font-display">
            IPL Cricket Auction & Strategy Hub
          </h1>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto mb-8">
            The definitive resource for mastering real-time IPL cricket auction simulations, squad combinations, purse math, and live bidding psychology.
          </p>

          {/* Search & Filter Bar */}
          <div className="max-w-xl mx-auto mb-6">
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search topics (e.g. strategy, mini auction, bots, team builder)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition-colors text-sm"
              />
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {['All', 'Offline Event · Delhi', 'IPL Auction Game', 'Quick Play & Game Modes', 'Team Building & Strategy', 'IPL & Cricket Gaming'].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? cat === 'Offline Event · Delhi'
                      ? 'bg-amber-400 text-black shadow-[0_0_15px_rgba(245,158,11,0.4)]'
                      : 'bg-cyan-500 text-black shadow-[0_0_15px_rgba(6,182,212,0.4)]'
                    : cat === 'Offline Event · Delhi'
                      ? 'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300'
                      : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </header>

        {/* Featured Delhi Offline Event Poster Banner */}
        <div className="mb-14">
          <OfflineEventBanner
            variant="hero"
            onBookTicket={() => setShowOfflineModal(true)}
            onNavigate={onNavigate}
          />
        </div>

        {/* Directory Grid */}
        <section aria-label="Guides Directory" className="mb-20">
          {filteredSlugs.length === 0 ? (
            <div className="text-center py-16 p-8 rounded-3xl bg-[#0c1017] border border-white/10">
              <p className="text-slate-400 text-sm mb-4">No topics matched your search.</p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="px-4 py-2 rounded-xl bg-cyan-500/20 text-cyan-400 text-xs font-bold"
              >
                Reset Search Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSlugs.map((slug) => {
                const page = SEO_PAGES[slug];
                return (
                  <article
                    key={slug}
                    className="p-6 rounded-3xl bg-[#0c1017]/80 border border-white/10 hover:border-cyan-500/40 hover:bg-cyan-500/5 transition-all flex flex-col justify-between group shadow-xl"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-md bg-white/5 text-cyan-400">
                          {page.category}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 uppercase">
                          {page.badge}
                        </span>
                      </div>

                      <h2 className="text-lg font-black text-white tracking-tight mb-2 group-hover:text-cyan-400 transition-colors">
                        <a
                          href={slug}
                          onClick={(e) => handleLinkClick(e, slug)}
                          className="cursor-pointer"
                        >
                          {page.title.split('–')[0].trim()}
                        </a>
                      </h2>

                      <p className="text-xs text-slate-400 leading-relaxed line-clamp-3 mb-6">
                        {page.metaDescription}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                      <a
                        href={slug}
                        onClick={(e) => handleLinkClick(e, slug)}
                        className="text-xs font-black text-cyan-400 uppercase tracking-wider inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform cursor-pointer"
                      >
                        <span>Read Full Guide</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Policy-Safe Hub Ad Slot (renders only when AdSense is configured + consented) */}
        <AdUnit slot={ADSENSE_SLOTS.hub} format="horizontal" />

        {/* Categories Overview Section */}
        <section className="mb-20 space-y-12">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-black text-cyan-400 uppercase tracking-widest block mb-2">
              Structured Learning Paths
            </span>
            <h2 className="text-3xl font-black text-white tracking-tight font-display">
              Complete Pillars of Auction Mastery
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SEO_CATEGORIES.map((cat, idx) => (
              <div
                key={idx}
                className="p-7 rounded-3xl bg-gradient-to-b from-[#0c1017] to-[#080b10] border border-white/10"
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-6 ${idx === 0 ? 'bg-amber-500/15 border border-amber-400/30 text-amber-300' : 'bg-cyan-500/10 border border-cyan-500/20 text-cyan-400'}`}>
                  {idx === 0 && <Ticket className="w-6 h-6" />}
                  {idx === 1 && <Wallet className="w-6 h-6" />}
                  {idx === 2 && <Play className="w-6 h-6" />}
                  {idx === 3 && <Trophy className="w-6 h-6" />}
                  {idx >= 4 && <Users className="w-6 h-6" />}
                </div>

                <h3 className="text-xl font-black text-white mb-2">{cat.name}</h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-6">{cat.description}</p>

                <ul className="space-y-2 border-t border-white/5 pt-4">
                  {cat.slugs.map((s) => {
                    const p = SEO_PAGES[s];
                    return (
                      <li key={s}>
                        <a
                          href={s}
                          onClick={(e) => handleLinkClick(e, s)}
                          className="text-xs text-slate-300 hover:text-cyan-400 flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-3 h-3 text-cyan-400 shrink-0" />
                          <span className="truncate">{p?.badge || s}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Direct Play Banner */}
        <section className="p-8 sm:p-12 rounded-[2.5rem] bg-gradient-to-r from-cyan-950/60 via-[#0c1017] to-blue-950/60 border border-cyan-500/30 text-center relative shadow-2xl">
          <div className="max-w-2xl mx-auto">
            <h2 className="text-3xl font-black text-white tracking-tight mb-4 font-display">
              Ready to Put Theory Into Practice?
            </h2>
            <p className="text-sm text-slate-300 mb-8 leading-relaxed">
              Launch Auction Pitch now and test your bidding skills against intelligent AI bots or challenge your friends in private multiplayer rooms.
            </p>
            <button
              onClick={handlePlayClick}
              className="px-8 py-4 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-black uppercase text-xs tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(34,211,238,0.4)] inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play Auction Pitch Free</span>
            </button>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#05070b] py-12 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-slate-400">
          <div className="flex flex-col items-center md:items-start gap-1">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="text-base font-black text-white font-display hover:text-cyan-400 transition-colors cursor-pointer"
            >
              Auction Pitch
            </a>
            <p className="text-[11px] text-slate-500">
              Free online IPL auction simulator and cricket squad management game.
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
              href="/ipl-auction-game"
              onClick={(e) => handleLinkClick(e, '/ipl-auction-game')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              IPL Auction Game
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
            <p className="text-[10px] text-slate-600">
              Organized by Divye Lalwani (Founder, numystic.in). 100% ticket refund if minimum responses are not met.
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
