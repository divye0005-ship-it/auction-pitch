import { BASE_URL } from './seoPagesData';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bulletPoints?: string[];
}

export interface LegalPageData {
  slug: '/privacy-policy' | '/terms-of-service' | '/about' | '/contact' | '/disclaimer';
  title: string;
  metaDescription: string;
  h1: string;
  badge: string;
  lastUpdated: string;
  schemaType: 'WebPage' | 'AboutPage' | 'ContactPage';
  intro: string;
  sections: LegalSection[];
  showContactForm?: boolean;
}

export const SITE_CONTACT_EMAIL = 'divye0005@gmail.com';
export const SITE_BRAND_NAME = 'Auction Pitch';
export const LEGAL_LAST_UPDATED = 'December 3, 2026';

export const LEGAL_PAGES: Record<string, LegalPageData> = {
  '/privacy-policy': {
    slug: '/privacy-policy',
    title: 'Privacy Policy – Auction Pitch Cricket Auction Game',
    metaDescription: 'Read the Auction Pitch Privacy Policy covering Firebase authentication, Google Analytics 4 measurement, cookies, Google AdSense disclosures, and user data rights.',
    h1: 'Privacy Policy',
    badge: 'Legal & Privacy',
    lastUpdated: LEGAL_LAST_UPDATED,
    schemaType: 'WebPage',
    intro:
      'At Auction Pitch (accessible from ' +
      BASE_URL +
      '), protecting your privacy is a core priority. This Privacy Policy explains what information is collected when you play our online IPL and cricket auction simulation game, how Google Analytics 4, cookies, and third-party advertising services (including Google AdSense) operate, and how you can control your preferences.',
    sections: [
      {
        heading: '1. Information We Collect',
        paragraphs: [
          'Auction Pitch is designed so you can explore our guides and play as a Guest with minimal data collection. Depending on how you use the site, we may process the following categories of information:',
        ],
        bulletPoints: [
          'Account Information (Optional): If you sign in with Google via Firebase Authentication, we receive your public display name, email address, profile photo URL, and unique Firebase user ID to maintain your profile and global leaderboard score.',
          'Guest Session Data: If you use Guest Play, Firebase creates a temporary anonymous identifier and your browser stores local session preferences (such as mute status, active room code, and cookie consent choice) in localStorage or sessionStorage.',
          'Gameplay & Room State: In multiplayer rooms, your display name, bids, virtual purse balance, acquired virtual squad, and in-room chat messages are stored temporarily in Cloud Firestore so participants stay synchronized. Inactive rooms are automatically deleted after 1 hour.',
          'Standard Log & Device Information: Like most web applications hosted on Vercel, standard server access logs (such as IP address, browser type, referring URL, and timestamps) may be processed for security, abuse prevention, and performance.',
        ],
      },
      {
        heading: '2. Cookies & Local Browser Storage',
        paragraphs: [
          'Auction Pitch uses browser storage (localStorage and sessionStorage) and cookies to remember your audio mute setting, cookie consent preferences, cached leaderboard data, and active auction room state so an accidental refresh does not disconnect you mid-game.',
          'You can change your cookie consent preference at any time by clicking "Cookie Settings" in the site footer, or by clearing cookies and site data in your browser settings.',
        ],
      },
      {
        heading: '3. Google Analytics 4 (Traffic & Gameplay Measurement)',
        paragraphs: [
          'Auction Pitch uses Google Analytics 4 (GA4), a web analytics service provided by Google LLC, to understand aggregate site traffic, popular cricket auction guides, and high-level gameplay flows (such as room creation and auction completion) so we can improve performance and user experience.',
          'Google Analytics 4 uses first-party cookies and aggregated usage signals. We never send personally identifiable information (such as your email address, real name, or account password) to Google Analytics, and we integrate Google Consent Mode v2 so visitors in the EEA and UK or anyone selecting "Essential Only" in our Cookie Settings can decline analytics storage.',
          'You can learn how Google uses data when you use our site at https://policies.google.com/technologies/partner-sites, and you can opt out of Google Analytics across all websites at any time using the official Google Analytics Opt-out Browser Add-on at https://tools.google.com/dlpage/gaoptout.',
        ],
      },
      {
        heading: '4. Google AdSense & Third-Party Advertising Cookies',
        paragraphs: [
          'To keep Auction Pitch 100% free to play, we may display third-party advertisements served by Google AdSense and its certified ad technology partners on content pages and post-match screens.',
          'Third-party vendors, including Google, use cookies to serve ads based on a user’s prior visits to Auction Pitch or other websites on the Internet. Google’s use of advertising cookies (including the DoubleClick cookie) enables it and its partners to serve ads to users based on their visit to this site and/or other sites on the Internet.',
          'Users may opt out of personalized advertising at any time by visiting Google Ads Settings (https://www.google.com/settings/ads) or by opting out of third-party vendor cookies for personalized advertising at https://www.aboutads.info/choices/. If you decline non-essential cookies via our consent banner, Auction Pitch requests non-personalized ads where supported.',
        ],
      },
      {
        heading: '5. How We Use Information',
        paragraphs: [
          'We use collected information strictly to operate, improve, and protect Auction Pitch:',
        ],
        bulletPoints: [
          'Run real-time multiplayer auction rooms, solo AI simulations, and global leaderboards.',
          'Measure aggregate traffic and page engagement via Google Analytics 4 to improve guides and game stability.',
          'Prevent spam, invalid traffic, automated abuse, and database quota exhaustion.',
          'Remember user preferences such as sound mute toggles and cookie consent choices.',
          'Respond to support messages, bug reports, or privacy requests sent to our contact email.',
        ],
      },
      {
        heading: '6. Data Retention & Automatic Room Deletion',
        paragraphs: [
          'We do not sell your personal information. Temporary auction rooms and inactive lobbies are automatically deleted after 1 hour of inactivity. Profile records for signed-in Google accounts remain active so your leaderboard points persist across sessions until you request account deletion.',
        ],
      },
      {
        heading: '7. GDPR, CCPA & Your Privacy Rights',
        paragraphs: [
          'Depending on your location (including the European Economic Area, the United Kingdom, and California), you may have the right to access, correct, or delete personal data associated with your account, restrict or object to processing, or withdraw cookie consent at any time.',
          'To request deletion of your Auction Pitch profile and associated Firestore user document, email us at ' +
            SITE_CONTACT_EMAIL +
            ' from the email address linked to your account. We process verified deletion requests promptly.',
        ],
      },
      {
        heading: '8. Children’s Privacy',
        paragraphs: [
          'Auction Pitch is a general-audience cricket strategy game and does not knowingly collect personal information from children under the age of 13 (or the applicable digital age of consent in your jurisdiction). If you believe a child has submitted personal data through our sign-in feature, please contact us immediately so we can remove the record.',
        ],
      },
      {
        heading: '9. Policy Updates & Contact',
        paragraphs: [
          'We may update this Privacy Policy periodically to reflect new features, legal obligations, or analytics and advertising partner disclosures. Any changes will be posted on this page with an updated effective date. Questions can be sent directly to ' +
            SITE_CONTACT_EMAIL +
            '.',
        ],
      },
    ],
  },

  '/terms-of-service': {
    slug: '/terms-of-service',
    title: 'Terms of Service – Auction Pitch Online Cricket Game',
    metaDescription: 'Review the Auction Pitch Terms of Service covering free virtual-currency gameplay, multiplayer fair play, user chat conduct, and intellectual property rules.',
    h1: 'Terms of Service',
    badge: 'Usage Terms',
    lastUpdated: LEGAL_LAST_UPDATED,
    schemaType: 'WebPage',
    intro:
      'By accessing or playing Auction Pitch (' +
      BASE_URL +
      '), you agree to these Terms of Service. Please read them carefully before creating rooms, signing in, or participating in live multiplayer auctions.',
    sections: [
      {
        heading: '1. Free Virtual Simulation Only (No Real-Money Gambling)',
        paragraphs: [
          'Auction Pitch is a free-to-play cricket auction simulation game created solely for entertainment and strategy practice. All budgets (such as the ₹100 Crore starting purse), bids, player prices, and leaderboard points are 100% virtual and carry zero real-world monetary value.',
          'Auction Pitch does not offer real-money wagering, cash prizes, paid entry contests, or gambling of any kind. Virtual currency cannot be bought, sold, traded, or redeemed for cash.',
        ],
      },
      {
        heading: '2. Independent Fan Project Notice',
        paragraphs: [
          'Auction Pitch is an independent fan-built web application. It is not affiliated with, sponsored by, authorized by, or endorsed by the Board of Control for Cricket in India (BCCI), the Indian Premier League (IPL), or any individual cricket franchise or player.',
        ],
      },
      {
        heading: '3. Acceptable Use & Multiplayer Conduct',
        paragraphs: [
          'To keep public and private auction rooms enjoyable for everyone, you agree not to:',
        ],
        bulletPoints: [
          'Post abusive, hateful, harassing, spammy, or illegal content in live room chat or display names.',
          'Attempt to disrupt rooms, bypass Firestore security rules, automate malicious traffic, or exploit bugs to manipulate leaderboard rankings.',
          'Generate invalid ad clicks or encourage other users to click advertisements.',
          'Scrape, mirror, or redistribute Auction Pitch source code or editorial guides without permission.',
        ],
      },
      {
        heading: '4. Accounts, Guest Sessions & Room Expiration',
        paragraphs: [
          'You are responsible for activity under your signed-in account. To maintain server stability and keep public lobbies current, inactive rooms are automatically deleted after 1 hour. We reserve the right to remove abusive usernames, reset manipulated scores, or restrict access if these Terms are violated.',
        ],
      },
      {
        heading: '5. Intellectual Property & Third-Party Links',
        paragraphs: [
          'The Auction Pitch application design, custom game engine, original strategy guides, and branding belong to the site creator. External links (such as social platforms or advertiser links) lead to third-party sites governed by their own terms and privacy policies.',
        ],
      },
      {
        heading: '6. Service Availability & Limitation of Liability',
        paragraphs: [
          'Auction Pitch is provided "as is" and "as available" without warranties of uninterrupted uptime or error-free operation. To the fullest extent permitted by law, Auction Pitch and its creator are not liable for any indirect or incidental damages arising from your use of the website.',
        ],
      },
      {
        heading: '7. Contact Regarding Terms',
        paragraphs: [
          'If you have questions about these Terms of Service or need to report abuse, please contact us at ' +
            SITE_CONTACT_EMAIL +
            '.',
        ],
      },
    ],
  },

  '/about': {
    slug: '/about',
    title: 'About Auction Pitch – Free Online IPL Auction Simulator',
    metaDescription: 'Learn the story behind Auction Pitch, created by Divye Lalwani in New Delhi to bring free real-time multiplayer IPL & cricket auction bidding to every browser.',
    h1: 'About Auction Pitch',
    badge: 'Our Story & Mission',
    lastUpdated: LEGAL_LAST_UPDATED,
    schemaType: 'AboutPage',
    intro:
      'Auction Pitch is a free browser-based IPL and T20 cricket auction simulation game built for cricket strategists, friend groups, and fans who love the high-pressure chess match of auction day.',
    sections: [
      {
        heading: 'Why Auction Pitch Exists',
        paragraphs: [
          'Traditional fantasy cricket apps let every user pick the exact same superstars under static credits, missing the best part of cricket team-building: live price discovery, bidding wars, scarce roles, and tight ₹100 Crore purse math.',
          'Auction Pitch was created to give cricket fans a fast, zero-download auction floor that works identically on mobile phones and desktops. Whether you have 10 minutes for a solo session against adaptive AI bots or an evening to host a 6-character private room with friends on WhatsApp, every table brings real gavel tension.',
        ],
      },
      {
        heading: 'How Our Simulation Engine Works',
        paragraphs: [
          'Auction Pitch combines a responsive React interface with real-time cloud room synchronization for multiplayer tables and an instant zero-latency local engine for solo AI matches:',
        ],
        bulletPoints: [
          '₹100 Crore Virtual Purse: Every manager begins on equal footing and must balance star signings with squad depth across Batters, Bowlers, All-Rounders, and Wicket-Keepers.',
          'Fair Overtime Gavel: Choose 10s, 15s, or 30s timers. Any bid placed under 3.5 seconds extends the clock to 4 seconds so no player is stolen unfairly by network jitter.',
          'Smart AI Opponents: Solo and hybrid lobbies feature budget-aware bots that weigh player auction scores, role needs, and remaining purses.',
          'Original Strategy Library: Alongside the game, we publish original auction strategy guides, budget frameworks, and format walkthroughs to help players improve.',
        ],
      },
      {
        heading: 'Meet the Creator',
        paragraphs: [
          'Auction Pitch is independently designed and developed by Divye Lalwani, a builder and digital strategist based in New Delhi, India. Built out of a deep passion for T20 cricket analytics and interactive web engineering, the project is continuously refined based on real player feedback from our community.',
        ],
      },
      {
        heading: 'Our Commitment to Free & Fair Play',
        paragraphs: [
          'Auction Pitch is 100% free to play with zero pay-to-win upgrades and zero real-money gambling. Optional community support and ethical, non-intrusive web advertising help cover hosting and database costs while keeping every game mode open to everyone.',
        ],
      },
    ],
  },

  '/contact': {
    slug: '/contact',
    title: 'Contact Us – Support, Feedback & Inquiries | Auction Pitch',
    metaDescription: 'Contact the Auction Pitch team for bug reports, feature suggestions, copyright or privacy requests, and community links.',
    h1: 'Contact Auction Pitch',
    badge: 'Support & Feedback',
    lastUpdated: LEGAL_LAST_UPDATED,
    schemaType: 'ContactPage',
    intro:
      'Have a bug report, feature idea, privacy/data request, or partnership inquiry? Reach out directly using the form below or email us anytime—we read every message.',
    showContactForm: true,
    sections: [
      {
        heading: 'Direct Contact Channels',
        paragraphs: [
          'You can reach the Auction Pitch developer directly through the following official channels:',
        ],
        bulletPoints: [
          'Email Support & Inquiries: ' + SITE_CONTACT_EMAIL + ' (typical response time: 24–48 hours)',
          'Community Updates & Bug Reports: Telegram Community (https://t.me/+SFengSbGUOUyNmQ1)',
          'Developer Profile: LinkedIn (https://www.linkedin.com/in/divyelalwani)',
          'Location: New Delhi, India',
        ],
      },
      {
        heading: 'What to Include for Faster Help',
        paragraphs: [
          'If you are reporting a gameplay bug or room issue, including your device/browser (for example, Android Chrome or Desktop Safari), whether you were playing Solo AI or Multiplayer, and a brief description of what happened helps us fix it much faster.',
          'For privacy, data deletion, or copyright/trademark inquiries, please include "Privacy Request" or "Copyright Notice" in the subject line so we prioritize your email immediately.',
        ],
      },
    ],
  },

  '/disclaimer': {
    slug: '/disclaimer',
    title: 'Disclaimer – Independent Fan Simulation | Auction Pitch',
    metaDescription: 'Important disclaimer for Auction Pitch: independent fan-built cricket auction simulator, no BCCI or IPL affiliation, virtual currency only, and fair-use stats notice.',
    h1: 'Disclaimer',
    badge: 'Transparency Notice',
    lastUpdated: LEGAL_LAST_UPDATED,
    schemaType: 'WebPage',
    intro:
      'Please read this Disclaimer carefully to understand the independent, non-commercial simulation nature of Auction Pitch.',
    sections: [
      {
        heading: '1. No Official BCCI or IPL Affiliation',
        paragraphs: [
          'Auction Pitch is an independent, fan-made cricket auction simulation game built for entertainment, educational strategy practice, and community play. Auction Pitch is NOT affiliated with, associated with, authorized by, endorsed by, or in any way officially connected with the Board of Control for Cricket in India (BCCI), the Indian Premier League (IPL), or any official IPL franchise.',
          'All references to "IPL", cricket tournaments, team formats, and player statistics are used strictly for descriptive, commentary, and simulation context. All trademarks and registered trademarks remain the property of their respective owners.',
        ],
      },
      {
        heading: '2. Virtual Currency & No Gambling',
        paragraphs: [
          'All auction budgets (₹100 Crore purse), bid increments, player valuations, and points on Auction Pitch are strictly fictional in-game numbers. No real money is wagered, won, lost, or exchanged on this platform.',
        ],
      },
      {
        heading: '3. Statistical & Simulation Accuracy',
        paragraphs: [
          'Player auction scores, base prices, and T20 statistics inside Auction Pitch are curated for balanced gameplay simulation and strategy practice. While we strive to keep profiles engaging and accurate, figures may not reflect real-time official match updates or actual real-world franchise contract values.',
        ],
      },
      {
        heading: '4. Copyright & Removal Requests',
        paragraphs: [
          'We respect intellectual property rights. If you are a rights holder and believe any content, name, or image referenced on Auction Pitch should be updated or removed, please email ' +
            SITE_CONTACT_EMAIL +
            ' with details and we will review and act promptly.',
        ],
      },
    ],
  },
};

export const LEGAL_SLUGS = Object.keys(LEGAL_PAGES) as LegalPageData['slug'][];
