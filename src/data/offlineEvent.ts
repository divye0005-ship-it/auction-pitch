export const OFFLINE_EVENT_CONFIG = {
  bannerPath: '/assets/aistudio/file_0000000093e8820a991a67b79bd8d757_915c0e7f.png',
  bannerAlt:
    'Auction Pitch Presents Real Auction – Offline IPL-Style Auction Event in Delhi, Audience Ticket ₹999 Only (MRP ₹4,999)',
  brandTitle: 'Auction Pitch Presents: Real Auction',
  subtitle: 'Offline IPL-Style Auction Event in Delhi',
  city: 'Delhi, India',
  tentativeDate: '27 December',
  tentativeDateIso: '2026-12-27',
  venueStatus: 'Delhi (Venue revealing soon)',
  scheduleBadge: 'Tentative Date: 27 December · Delhi (Venue revealing soon)',
  originalPrice: 4999,
  ticketPrice: 999,
  upiId: 'divye64@oksbi',
  upiPayeeName: 'Divye Lalwani',
  contactEmail: 'divye0005@gmail.com',
  organizerName: 'Divye Lalwani',
  organizerCompany: 'numystic.in',
  organizerCompanyUrl: 'https://numystic.in',
  organizerLinkedIn: 'https://www.linkedin.com/in/divyelalwani',
  organizerInstagram: 'https://www.instagram.com/divyay_18',
  organizerTelegram: 'https://t.me/+SFengSbGUOUyNmQ1',
  primarySeoSlug: '/offline-ipl-auction-delhi',
  organizerSeoSlug: '/divye-lalwani-auction-pitch',
  ticketsSeoSlug: '/offline-cricket-auction-tickets',
  highlights: [
    'Live Auction Action',
    'Exciting Prizes',
    'Network with Cricket Fans',
    'Unforgettable Experience',
  ],
  refundShort:
    '100% Refund Guarantee: If we do not receive the required minimum number of responses, your full ₹999 ticket price will be refunded.',
  refundDetailed:
    'If the offline Real Auction event in Delhi does not reach the required minimum number of confirmed registrations/responses, 100% of your ₹999 ticket price will be refunded directly to your original payment method (UPI/Bank) with zero deductions.',
} as const;

export function buildOfflineEventUpiLinks(ticketQty = 1) {
  const totalAmount = ticketQty * OFFLINE_EVENT_CONFIG.ticketPrice;
  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const upiQuery = [
    `pa=${encodeURIComponent(OFFLINE_EVENT_CONFIG.upiId)}`,
    `pn=${encodeURIComponent(OFFLINE_EVENT_CONFIG.upiPayeeName)}`,
    `am=${totalAmount}.00`,
    `cu=INR`,
    `tn=${encodeURIComponent(
      `Real Auction Delhi 27 Dec - ${ticketQty} Ticket${ticketQty > 1 ? 's' : ''}`
    )}`,
  ].join('&');

  const any = `upi://pay?${upiQuery}`;

  return {
    totalAmount,
    isInIframe,
    linkTarget: isInIframe ? ('_blank' as const) : undefined,
    any,
    gpay: isAndroid
      ? `intent://pay?${upiQuery}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`
      : `tez://upi/pay?${upiQuery}`,
    phonepe: isAndroid
      ? `intent://pay?${upiQuery}#Intent;scheme=upi;package=com.phonepe.app;end`
      : `phonepe://pay?${upiQuery}`,
    paytm: isAndroid
      ? `intent://pay?${upiQuery}#Intent;scheme=upi;package=net.one97.paytm;end`
      : `paytmmp://pay?${upiQuery}`,
    qrImageUrl: `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
      any
    )}`,
  };
}

