import React, { useState } from 'react';
import { LegalPageData, SITE_CONTACT_EMAIL } from './legalPagesData';
import { BASE_URL } from './seoPagesData';
import { usePageMetadata } from './usePageMetadata';
import OfflineEventBanner from '../components/OfflineEventBanner';
import OfflineEventBookingModal from '../components/OfflineEventBookingModal';
import {
  Play,
  Home,
  ChevronRight,
  ShieldCheck,
  Mail,
  Copy,
  Check,
  Send,
  Layers,
  CheckCircle2,
  Cookie,
} from 'lucide-react';

interface LegalPageProps {
  page: LegalPageData;
  onNavigate: (path: string) => void;
  onStartPlay?: () => void;
  onOpenCookieSettings?: () => void;
}

export default function LegalPage({
  page,
  onNavigate,
  onStartPlay,
  onOpenCookieSettings,
}: LegalPageProps) {
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('General Feedback');
  const [message, setMessage] = useState('');
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [showOfflineModal, setShowOfflineModal] = useState(false);

  const canonicalUrl = `${BASE_URL}${page.slug}`;

  const schema = {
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

  usePageMetadata({
    title: page.title,
    description: page.metaDescription,
    canonicalUrl,
    schema,
  });

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  const handlePlayClick = () => {
    if (onStartPlay) onStartPlay();
    else onNavigate('/');
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SITE_CONTACT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setFormNotice(`Email us directly at ${SITE_CONTACT_EMAIL}`);
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !message.trim()) {
      setFormNotice('Please enter your name and message before sending.');
      return;
    }
    const subject = encodeURIComponent(`[Auction Pitch] ${topic} from ${name.trim()}`);
    const body = encodeURIComponent(`Name: ${name.trim()}\nTopic: ${topic}\n\n${message.trim()}`);
    window.location.href = `mailto:${SITE_CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    setFormNotice('Opening your email client with your prefilled message. You can also copy our email address above.');
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 font-sans selection:bg-cyan-500 selection:text-black">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 bg-[#07090e]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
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
              <span>Guides Hub</span>
            </a>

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

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="max-w-4xl mx-auto px-4 sm:px-6 pt-6">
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
            {page.h1}
          </li>
        </ol>
      </nav>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <header className="mb-10 pb-8 border-b border-white/10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-black uppercase tracking-wider mb-5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{page.badge}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight mb-4 font-display">
            {page.h1}
          </h1>

          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-5">
            Last Updated: {page.lastUpdated}
          </p>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
            {page.intro}
          </p>
        </header>

        <article className="space-y-8">
          {page.sections.map((section, idx) => (
            <section
              key={idx}
              className="p-6 sm:p-8 rounded-3xl bg-[#0c1017]/80 border border-white/10 shadow-lg"
            >
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight mb-4 font-display">
                {section.heading}
              </h2>

              <div className="space-y-3.5 text-sm sm:text-base text-slate-300 leading-relaxed">
                {section.paragraphs.map((p, pIdx) => (
                  <p key={pIdx}>{p}</p>
                ))}
              </div>

              {section.bulletPoints && section.bulletPoints.length > 0 && (
                <ul className="mt-5 space-y-2.5 pt-4 border-t border-white/5">
                  {section.bulletPoints.map((point, bIdx) => (
                    <li key={bIdx} className="flex items-start gap-3 text-xs sm:text-sm text-slate-300">
                      <CheckCircle2 className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {/* Interactive Contact Helper for /contact */}
          {page.showContactForm && (
            <section className="p-6 sm:p-8 rounded-3xl bg-gradient-to-b from-cyan-950/30 to-[#0c1017] border border-cyan-500/30 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-white font-display">
                    Send Us a Message
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Compose your message below or copy our direct support email.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-cyan-300 transition-all cursor-pointer self-start"
                >
                  {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedEmail ? 'Email Copied!' : SITE_CONTACT_EMAIL}</span>
                </button>
              </div>

              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-bold text-slate-300 mb-1.5">
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your name"
                      maxLength={80}
                      className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition-colors"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-topic" className="block text-xs font-bold text-slate-300 mb-1.5">
                      Topic
                    </label>
                    <select
                      id="contact-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-[#0c1017] border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-400 transition-colors"
                    >
                      <option value="Offline Delhi Event Ticket / Refund">Offline Delhi Event Ticket / Refund</option>
                      <option value="General Feedback">General Feedback</option>
                      <option value="Bug Report">Bug Report</option>
                      <option value="Privacy / Data Request">Privacy / Data Request</option>
                      <option value="Copyright / Trademark Notice">Copyright / Trademark Notice</option>
                      <option value="Business / Sponsorship">Business / Sponsorship</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-bold text-slate-300 mb-1.5">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us how we can help..."
                    maxLength={1500}
                    className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition-colors resize-y"
                  />
                </div>

                {formNotice && (
                  <p className="text-xs font-medium text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 rounded-xl px-4 py-3">
                    {formNotice}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-black uppercase text-xs tracking-wider hover:scale-105 active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Open Email Draft</span>
                  </button>
                  <a
                    href={`mailto:${SITE_CONTACT_EMAIL}`}
                    className="px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 hover:text-white flex items-center gap-2 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Direct Mailto</span>
                  </a>
                </div>
              </form>
            </section>
          )}
        </article>

        {/* Delhi Offline Event Banner with 100% Refund Guarantee */}
        <div className="mt-10">
          <OfflineEventBanner
            variant="compact"
            onBookTicket={() => setShowOfflineModal(true)}
            onNavigate={onNavigate}
          />
        </div>
      </main>

      {/* Footer with Full Legal & Trust Links */}
      <footer className="mt-16 border-t border-white/10 bg-[#05070b] py-10 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto flex flex-col gap-6 text-xs text-slate-400">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="text-base font-black text-white font-display hover:text-cyan-400 transition-colors cursor-pointer"
            >
              Auction Pitch
            </a>

            <nav aria-label="Legal and Site Navigation" className="flex flex-wrap items-center justify-center gap-5 font-bold">
              <a href="/" onClick={(e) => handleLinkClick(e, '/')} className="hover:text-white transition-colors">
                Play Game
              </a>
              <a href="/offline-ipl-auction-delhi" onClick={(e) => handleLinkClick(e, '/offline-ipl-auction-delhi')} className="text-amber-300 hover:text-amber-200 transition-colors">
                Delhi Offline Event
              </a>
              <a href="/cricket-auction-hub" onClick={(e) => handleLinkClick(e, '/cricket-auction-hub')} className="hover:text-cyan-400 transition-colors">
                Guides Hub
              </a>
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
                  <Cookie className="w-3.5 h-3.5" />
                  <span>Cookie Settings</span>
                </button>
              )}
            </nav>
          </div>

          <p className="text-[11px] text-slate-600 text-center">
            Auction Pitch &amp; Real Auction Delhi — Organized by Divye Lalwani (Founder, numystic.in). 100% refund guaranteed if required minimum responses are not met. Not affiliated with BCCI or IPL.
          </p>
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
