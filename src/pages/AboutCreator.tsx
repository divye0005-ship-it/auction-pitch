import React from 'react';

export default function AboutCreator() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Person",
    "name": "Divye Lalwani",
    "jobTitle": "Founder of numystic.in & Creator of Auction Pitch",
    "founder": {
      "@type": "Organization",
      "name": "numystic.in",
      "url": "https://numystic.in"
    },
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "New Delhi",
      "addressCountry": "India"
    },
    "url": "https://auctionpitch.vercel.app/about",
    "sameAs": [
      "https://numystic.in",
      "https://www.linkedin.com/in/divyelalwani"
    ],
    "description": "Divye Lalwani is the Founder of numystic.in, Creator of Auction Pitch, and Organizer of Real Auction – Offline IPL-Style Auction Event in Delhi."
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans">
      <title>About Divye Lalwani — Founder of numystic.in & Organizer of Real Auction Delhi</title>
      <meta name="description" content="Meet Divye Lalwani, Founder of numystic.in, Creator of Auction Pitch, and organizer of Real Auction – Offline IPL-Style Auction Event in Delhi." />
      <script type="application/ld+json">
        {JSON.stringify(structuredData)}
      </script>

      <main className="max-w-3xl mx-auto px-6 py-16">
        <div className="bg-slate-800 rounded-3xl p-10 border border-slate-700 shadow-2xl relative overflow-hidden">
          {/* Decorative background glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-blob"></div>
          <div className="absolute top-0 left-0 w-64 h-64 bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-blob animation-delay-2000"></div>

          <header className="text-center mb-10 relative z-10">
            <h1 className="text-4xl md:text-5xl font-black text-white mb-4">
              About Divye Lalwani
            </h1>
            <p className="text-sm font-bold text-cyan-400 uppercase tracking-widest mb-4">
              Founder of numystic.in • Creator of Auction Pitch • Organizer of Real Auction Delhi
            </p>
            <div className="h-1 w-20 bg-gradient-to-r from-cyan-400 to-blue-500 mx-auto rounded-full"></div>
          </header>

          <article className="prose prose-invert prose-lg max-w-none relative z-10">
            <h2 className="text-2xl font-bold text-cyan-400">Who is Divye Lalwani?</h2>
            <p className="text-slate-300 leading-relaxed">
              I am <strong>Divye Lalwani</strong> — entrepreneur, independent builder, and <strong>Founder of <a href="https://numystic.in" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">numystic.in</a></strong>, based in New Delhi, India. I specialize in building high-engagement digital products, community experiences, and modern web applications.
            </p>

            <h2 className="text-2xl font-bold text-cyan-400 mt-8">Organizing REAL AUCTION — Offline IPL-Style Event in Delhi</h2>
            <p className="text-slate-300 leading-relaxed">
              Bringing the thrill of Auction Pitch off the screen and onto a live stage, I am organizing <strong>Auction Pitch Presents: REAL AUCTION – Offline IPL-Style Auction Event in Delhi</strong> (Audience Tickets ₹999, MRP ₹4,999). Every booking is protected by a clear <strong>100% Refund Guarantee</strong>: if we do not get the required number of responses to host the event, we will refund the full ticket price.
            </p>

            <h2 className="text-2xl font-bold text-cyan-400 mt-8">Why I Built Auction Pitch</h2>
            <p className="text-slate-300 leading-relaxed">
              Like millions of Indians, I am a massive cricket fan who finds the IPL mega auction to be the ultimate high-stakes game of strategy, purse math, and psychology. I built <strong>Auction Pitch</strong> so fans can experience real-time multiplayer and AI-powered auction rooms anytime, and now connect in person in Delhi.
            </p>
          </article>

          <div className="mt-12 text-center relative z-10 flex flex-wrap justify-center gap-4">
            <a 
              href="https://numystic.in" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-black font-black py-3.5 px-7 rounded-full text-base transition-all transform hover:-translate-y-1 shadow-lg"
            >
              Visit numystic.in
            </a>
            <a 
              href="https://www.linkedin.com/in/divyelalwani" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center gap-3 bg-[#0077b5] hover:bg-[#005582] text-white font-bold py-3.5 px-7 rounded-full text-base transition-all transform hover:-translate-y-1 shadow-lg"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
              </svg>
              Connect with Divye on LinkedIn
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
