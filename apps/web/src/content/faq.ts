export interface Faq {
  q: string;
  a: string;
}

export const homeFaqs: Faq[] = [
  {
    q: 'Which sources does MyDigitalToma cover?',
    a: 'Online news, Google News, RSS feeds, YouTube, X, Instagram and Facebook. TikTok is available through smart search. The sources you can use depend on your plan.',
  },
  {
    q: 'Will it find every mention?',
    a: 'No. Coverage depends on what each source makes publicly available and on the search words you choose. MyDigitalToma gives you a consistent record of what it finds.',
  },
  {
    q: 'How accurate is the AI analysis?',
    a: 'AI analysis can be wrong. Your team can correct sentiment, topic, language, relevance and the summary, and corrected fields are marked.',
  },
  {
    q: 'Which languages are supported?',
    a: 'Analysis recognises English, Hausa, Nigerian Pidgin, Yoruba and Igbo. Other languages are grouped as Other.',
  },
  {
    q: 'Are briefings sent on a schedule?',
    a: 'No. You generate a briefing on demand for any period from 1 to 30 days. Monthly PDF reports can be automated.',
  },
  {
    q: 'How do I pay?',
    a: 'Plans are billed monthly in naira through Paystack from the billing page in your workspace.',
  },
];

export const pricingFaqs: Faq[] = [
  {
    q: 'How does payment work?',
    a: 'Create a workspace, open Billing and choose a plan. You complete payment on Paystack, and the plan becomes active once the payment is verified.',
  },
  {
    q: 'When do monthly allowances reset?',
    a: 'Usage resets at the start of each calendar month (UTC). You are notified at 80% and 100% of metered allowances.',
  },
  {
    q: 'Can I add more without changing plan?',
    a: 'Add-on packs can extend allowances such as mentions, search words, seats and competitors. The packs available are listed in your workspace.',
  },
  {
    q: 'Do Exclude words use my search-word limit?',
    a: 'No. Only Track words count.',
  },
  {
    q: 'What happens if I change plans?',
    a: 'Changing plans starts a new full-price monthly payment. There is no proration.',
  },
  {
    q: 'Can I cancel?',
    a: 'Yes. A paid plan stays active until the end of the current period. After it ends, monitoring pauses and your records remain readable.',
  },
];
