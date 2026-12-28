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
export const LEGAL_LAST_UPDATED = 'December 10, 2026';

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
    title: 'Terms of Service – Auction Pitch',
    metaDescription: 'Review the Auction Pitch Terms of Service for free online IPL & cricket auction simulator gameplay, accounts, and acceptable use.',
    h1: 'Terms of Service',
    badge: 'Usage Terms',
    lastUpdated: LEGAL_LAST_UPDATED,
    schemaType: 'WebPage',
    intro:
      'By accessing Auction Pitch (' +
      BASE_URL +
      ') and playing online rooms, you agree to these Terms of Service. Please read them carefully.',
    sections: [
      {
        heading: '1. Online Virtual Simulation',
        paragraphs: [
          'Auction Pitch is a free online IPL & T20 cricket auction simulation game created for entertainment and strategy practice (not the trick-taking card game Setback / Auction Pitch). All in-game budgets (₹100 Cr standard / ₹125 Cr hourly Mini Auctions), bids, player valuations, and leaderboard points are 100% virtual and carry zero real-world monetary value.',
        ],
      },
      {
        heading: '2. Independent Fan Project Notice',
        paragraphs: [
          'Auction Pitch is an independent fan-built game created by Divye Lalwani. It is not affiliated with, sponsored by, authorized by, or endorsed by the Board of Control for Cricket in India (BCCI), the Indian Premier League (IPL), or any individual cricket franchise or player.',
        ],
      },
      {
        heading: '3. Acceptable Use & Multiplayer Conduct',
        paragraphs: [
          'To keep public rooms and private lobbies enjoyable for everyone, you agree not to:',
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
          'Auction Pitch is provided "as is" and "as available" without warranties of uninterrupted uptime or error-free operation.',
        ],
      },
      {
        heading: '7. Contact Regarding Terms',
        paragraphs: [
          'If you have questions about these Terms of Service, please contact Divye Lalwani directly at ' +
            SITE_CONTACT_EMAIL +
            '.',
        ],
      },
    ],
  },

  '/about': {
    slug: '/about',
    title: 'About Auction Pitch – Free Online IPL Auction Game',
    metaDescription: 'Learn the story behind Auction Pitch, created by Divye Lalwani in New Delhi — a free online IPL & cricket auction simulator game (not the card game Setback).',
    h1: 'About Auction Pitch',
    badge: 'Our Story',
    lastUpdated: LEGAL_LAST_UPDATED,
    schemaType: 'AboutPage',
    intro:
      'Auction Pitch is a free browser-based IPL & T20 cricket auction simulation game (not the trick-taking card game Setback / Auction Pitch), founded by Divye Lalwani in New Delhi, India.',
    sections: [
      {
        heading: 'Why Auction Pitch Exists',
        paragraphs: [
          'Traditional fantasy cricket apps let every user pick the exact same superstars under static credits, missing the best part of cricket team-building: live price discovery, bidding wars, scarce roles, and tight purse math.',
          'Auction Pitch was created to give cricket fans a fast, zero-download auction floor that works identically on mobile phones and desktops.',
        ],
      },
      {
        heading: 'Meet the Creator: Divye Lalwani',
        paragraphs: [
          'Auction Pitch is independently designed, developed, and maintained by Divye Lalwani, based in New Delhi, India.',
        ],
        bulletPoints: [
          'Creator of Auction Pitch (https://auctionpitch.vercel.app/)',
          'Based in New Delhi, India — Direct Contact: ' + SITE_CONTACT_EMAIL,
          'LinkedIn: https://www.linkedin.com/in/divyelalwani',
        ],
      },
      {
        heading: 'How Our Online Simulation Engine Works',
        paragraphs: [
          'Auction Pitch combines a responsive React interface with real-time cloud room synchronization for multiplayer tables and an instant zero-latency local engine for solo AI matches:',
        ],
        bulletPoints: [
          'Authentic IPL Purse & Squad Math: Standard rooms start with ₹100 Cr; free hourly Mini Auctions use ₹125 Cr with 18–25 squad limits and max 8 overseas.',
          'Fair Overtime Gavel: Choose 10s, 15s, or 30s timers. Any late bid extends the clock cleanly so no player is stolen unfairly by network jitter.',
          'Smart AI Opponents: Solo and hybrid lobbies feature realistic purse-aware bots that preserve funds for a complete squad.',
          'Original Strategy Library: Alongside the game, we publish original auction strategy guides and budget frameworks.',
        ],
      },
      {
        heading: 'Our Commitment to Fair Play',
        paragraphs: [
          'Auction Pitch remains free and accessible to everyone with zero pay-to-win advantages and zero real-money wagering.',
        ],
      },
    ],
  },

  '/contact': {
    slug: '/contact',
    title: 'Contact Auction Pitch – Support & Feedback',
    metaDescription: 'Contact Divye Lalwani for Auction Pitch feedback, bug reports, or privacy requests.',
    h1: 'Contact Auction Pitch',
    badge: 'Support Desk',
    lastUpdated: LEGAL_LAST_UPDATED,
    schemaType: 'ContactPage',
    intro:
      'Have questions, bug reports, or feedback about Auction Pitch? Reach creator Divye Lalwani directly below.',
    showContactForm: true,
    sections: [
      {
        heading: 'Direct Contact Channels',
        paragraphs: [
          'You can reach Auction Pitch directly through these official channels:',
        ],
        bulletPoints: [
          'Email Support & Feedback: ' + SITE_CONTACT_EMAIL + ' (typical response time: 24 hours)',
          'Community Updates & Live Alerts: Telegram Community (https://t.me/+SFengSbGUOUyNmQ1)',
          'Creator Profile: LinkedIn (https://www.linkedin.com/in/divyelalwani)',
          'Base: New Delhi, India',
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
