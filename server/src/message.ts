import { z } from "zod";

import {
  analyzeScanInput,
  classifyRiskScore,
  type IndicatorSeverity,
  type RiskLevel,
} from "./scan.js";

export const messageRequestSchema = z.object({
  text: z.string().trim().min(1).max(8000),
});

export const MAX_MESSAGE_LENGTH = 8000;

export type MessageCategory =
  | "urgency"
  | "secrecy"
  | "impersonation"
  | "payment"
  | "credentials"
  | "too_good"
  | "link"
  | "contact";

const CATEGORY_LABELS: Record<MessageCategory, string> = {
  urgency: "Urgency & pressure",
  secrecy: "Secrecy & isolation",
  impersonation: "Impersonation",
  payment: "Payment request",
  credentials: "Credentials & personal data",
  too_good: "Too good to be true",
  link: "Links & attachments",
  contact: "Contact redirection",
};

const CATEGORY_RECOMMENDATIONS: Record<MessageCategory, string> = {
  urgency:
    "Slow down. Legitimate organizations give you time to verify a request through official channels.",
  secrecy:
    "Tell someone you trust. No legitimate bank, agency or company asks you to keep a request secret.",
  impersonation:
    "Contact the organization using a number, app or website you find yourself, never the contact details in the message.",
  payment:
    "Do not send money, gift cards, cryptocurrency or wire transfers based on this message. Verify the request independently first.",
  credentials:
    "Never share passwords, PINs or one-time codes. If you already entered them on a linked page, change the password and contact the provider.",
  too_good:
    "Treat unexpected prizes, windfalls and high-return offers as scams until they are verified independently.",
  link: "Do not open links or attachments in the message. Reach the organization through its official app or website instead.",
  contact:
    "Keep the conversation inside the official platform and be cautious of requests to move to WhatsApp, Telegram or a different phone number.",
};

export type MessageIndicator = {
  code: string;
  title: string;
  category: MessageCategory;
  categoryLabel: string;
  severity: IndicatorSeverity;
  weight: number;
  explanation: string;
  /** Short excerpt of the user-supplied message that matched this pattern. */
  evidence?: string;
};

export type MessageCategorySummary = {
  id: MessageCategory;
  label: string;
  count: number;
};

export type MessageExtractedUrl = {
  url: string;
  hostname: string;
  riskLevel: RiskLevel;
  riskLabel: "Low risk" | "Suspicious" | "High risk";
  riskScore: number;
  indicatorCount: number;
  indicatorTitles: string[];
};

export type MessageScanResult = {
  riskLevel: RiskLevel;
  riskLabel: "Low risk" | "Suspicious" | "High risk";
  riskScore: number;
  assessment: string;
  method: "heuristic";
  aiAnalyzed: false;
  indicators: MessageIndicator[];
  indicatorCount: number;
  categories: MessageCategorySummary[];
  extractedUrls: MessageExtractedUrl[];
  recommendations: string[];
  stats: { characters: number; words: number; links: number };
  analyzedAt: string;
};

type MessageRule = {
  code: string;
  title: string;
  category: MessageCategory;
  severity: IndicatorSeverity;
  weight: number;
  patterns: RegExp[];
  explanation: string;
};

const MESSAGE_RULES: MessageRule[] = [
  {
    code: "urgency_language",
    title: "Urgent or pressuring language",
    category: "urgency",
    severity: "medium",
    weight: 10,
    patterns: [
      /\b(act now|act immediately|act fast|reply immediately|respond immediately|as soon as possible|asap|urgent(?:ly)?|right away|without delay|time is running out)\b/i,
    ],
    explanation:
      "Pressure to act quickly is a common tactic used to stop you from checking a request independently.",
  },
  {
    code: "account_threat_deadline",
    title: "Threat of account closure or a deadline",
    category: "urgency",
    severity: "high",
    weight: 20,
    patterns: [
      /\bwithin (?:the next |the )?\d+\s*(?:hours?|minutes?|days?)\b/i,
      /\b(?:final (?:notice|warning|reminder)|last (?:chance|warning)|expires? (?:today|soon|in \d+))\b/i,
      /\b(?:account|profile|card|subscription|service) (?:will|is going to|is about to) be (?:closed|suspended|locked|deactivated|terminated|blocked|cancell?ed)\b/i,
      /\b(?:suspend|deactivate|close|lock|terminate|block) (?:your|the) account\b/i,
      /\b(?:failure to (?:comply|respond|verify|pay|confirm))\b/i,
    ],
    explanation:
      "Threatening account closure or a tight deadline pressures people into acting before they verify the message.",
  },
  {
    code: "secrecy_request",
    title: "Request for secrecy",
    category: "secrecy",
    severity: "high",
    weight: 22,
    patterns: [
      /\b(?:don'?t|do not) (?:tell|share (?:this|it) with) (?:anyone|anybody)\b/i,
      /\bkeep (?:this|it) (?:a )?secret\b/i,
      /\bkeep this (?:confidential|between us|private|to yourself)\b/i,
      /\b(?:just )?between us\b/i,
      /\b(?:don'?t|do not) (?:inform|mention (?:this|it) to)\b/i,
      /\bwithout telling anyone\b/i,
    ],
    explanation:
      "Legitimate banks, companies and agencies do not ask you to keep a payment or request secret from family, staff or authorities.",
  },
  {
    code: "isolation_request",
    title: "Tries to isolate you from help",
    category: "secrecy",
    severity: "high",
    weight: 24,
    patterns: [
      /\b(?:don'?t|do not) (?:contact|call|notify) (?:the |your )?(?:police|bank|authorit(?:y|ies)|anyone)\b/i,
      /\bstay on the (?:phone|line)\b/i,
      /\b(?:do not|don'?t) hang up\b/i,
      /\byou are being (?:watched|monitored)\b/i,
      /\b(?:covert|secret) (?:operation|investigation)\b/i,
    ],
    explanation:
      "Attempts to stop you contacting your bank, police or family are a strong sign of a scam or coercion.",
  },
  {
    code: "brand_mention",
    title: "Mentions a well-known brand or authority",
    category: "impersonation",
    severity: "low",
    weight: 8,
    patterns: [
      /\b(?:apple(?: id| account)?|icloud|microsoft|windows|google|gmail|amazon|paypal|netflix|facebook|instagram|whatsapp|dhl|fedex|ups|usps|irs|hmrc|medicare|social security|ssa|customs|interpol|europol|binance|coinbase|cash app|venmo|zelle|bank of america|chase|wells fargo|citibank|barclays|hsbc|santander)\b/i,
    ],
    explanation:
      "Scammers often name well-known companies, delivery firms, banks or agencies to borrow their trust. A mention alone is not proof of impersonation.",
  },
  {
    code: "official_claim",
    title: "Claims to be an official department",
    category: "impersonation",
    severity: "low",
    weight: 8,
    patterns: [
      /\b(?:official (?:notice|communication|message|correspondence)|security (?:alert|team|department|center)|fraud (?:team|department|prevention)|customer (?:support|service|care) (?:team|department)?|account (?:review|security|verification) team|billing department|legal department|compliance (?:team|department)|from the desk of|we are contacting you (?:regarding|about))\b/i,
    ],
    explanation:
      "Claiming to be an official team is easy to fake in a message. Verify through the organization's official contact channel.",
  },
  {
    code: "account_scare",
    title: "Account security scare",
    category: "impersonation",
    severity: "medium",
    weight: 14,
    patterns: [
      /\b(?:unauthori[sz]ed (?:login|access|transaction|activity|purchase|charge))\b/i,
      /\b(?:suspicious|unusual) (?:activity|login|sign[- ]in|transaction)\b/i,
      /\bsecurity alert\b/i,
      /\byour (?:account|card) (?:has been|was|may have been) (?:compromised|limited|locked|flagged)\b/i,
      /\bsomeone (?:has )?(?:logged in|signed in|tried to)\b/i,
    ],
    explanation:
      "Claims of suspicious activity create fear and are commonly used to push people toward a fake login page or support line.",
  },
  {
    code: "generic_greeting",
    title: "Generic greeting",
    category: "impersonation",
    severity: "low",
    weight: 6,
    patterns: [
      /\b(?:dear (?:customer|client|user|member|account holder|sir|madam)|valued customer|dear sir\/madam|attention (?:customer|user|account holder))\b/i,
    ],
    explanation:
      "Generic greetings such as \"Dear customer\" are common in bulk phishing messages where the sender does not know your name.",
  },
  {
    code: "gift_card_payment",
    title: "Gift card payment request",
    category: "payment",
    severity: "high",
    weight: 24,
    patterns: [
      /\b(?:gift cards?|itunes cards?|steam cards?|google play (?:gift )?cards?|amazon (?:gift )?cards?|prepaid cards?|paysafe|vanilla visa|e-?gift card)\b/i,
    ],
    explanation:
      "Gift cards are hard to trace and payments are usually irreversible, which is why scammers ask for them.",
  },
  {
    code: "crypto_payment",
    title: "Cryptocurrency payment mention",
    category: "payment",
    severity: "high",
    weight: 20,
    patterns: [
      /\b(?:bitcoin|btc|ethereum|eth|crypto(?:currency)?|usdt|tether|wallet address|crypto wallet|binance pay)\b/i,
    ],
    explanation:
      "Cryptocurrency transfers are usually irreversible and are frequently requested in scams and extortion attempts.",
  },
  {
    code: "money_transfer",
    title: "Money transfer request",
    category: "payment",
    severity: "high",
    weight: 20,
    patterns: [
      /\b(?:wire transfer|bank transfer|western union|moneygram|zelle|venmo|cash app|money order|cash deposit)\b/i,
      /\bsend (?:me |us )?(?:money|funds|cash|\$ ?\d)\b/i,
      /\btransfer (?:funds|money|the money)\b/i,
    ],
    explanation:
      "Requests to transfer money quickly, especially through payment apps or wire services, are common in impersonation and invoice scams.",
  },
  {
    code: "upfront_fee",
    title: "Upfront payment or fee request",
    category: "payment",
    severity: "medium",
    weight: 16,
    patterns: [
      /\b(?:processing fee|small fee|clearance fee|release fee|shipping fee|redelivery fee|delivery fee|customs (?:fee|duty|charge|payment)|pay (?:a|the|this) (?:small )?fee|must pay|outstanding (?:balance|payment|fee)|activation fee|tax (?:payment|fee))\b/i,
    ],
    explanation:
      "Requests for an upfront fee to release a prize, parcel, refund or account are a classic advance-fee scam pattern.",
  },
  {
    code: "credential_request",
    title: "Pushes you to verify account details",
    category: "credentials",
    severity: "high",
    weight: 22,
    patterns: [
      /\b(?:verify|confirm|validate|update|re-?activate|restore) your (?:account|identity|details|information|payment|billing|profile|login)\b/i,
      /\b(?:login|log in|sign in) (?:here|now|below)\b/i,
      /\bre-?enter your (?:password|details)\b/i,
      /\bconfirm your (?:password|identity|details)\b/i,
    ],
    explanation:
      "Messages that push you to verify or update account details usually lead to fake login pages that steal credentials.",
  },
  {
    code: "otp_request",
    title: "Request for a verification code",
    category: "credentials",
    severity: "high",
    weight: 28,
    patterns: [
      /\b(?:one[- ]time (?:code|password|pin)|otp|verification code|security code|2fa code|authentication code|auth code)\b/i,
      /\b(?:share|send|text|give|read) (?:me |us )?(?:the|this|your) code\b/i,
    ],
    explanation:
      "No legitimate organization needs your one-time code. Sharing it can give an attacker access to your account.",
  },
  {
    code: "sensitive_info_request",
    title: "Sensitive personal or financial information",
    category: "credentials",
    severity: "high",
    weight: 24,
    patterns: [
      /\b(?:ssn|social security (?:number|no\.?)|national insurance|tax id|date of birth|mother'?s maiden name|passport (?:number|details|copy)|driver'?s licen[cs]e)\b/i,
      /\b(?:bank (?:account|details|login)|routing number|account number|credit card (?:number|details)|card number|cvv|security pin|pin number)\b/i,
    ],
    explanation:
      "Requests for identity numbers, card data or banking details in a message are rarely legitimate and are a strong phishing signal.",
  },
  {
    code: "prize_winnings",
    title: "Unexpected prize or winnings claim",
    category: "too_good",
    severity: "high",
    weight: 20,
    patterns: [
      /\byou(?:'ve| have)? won\b/i,
      /\byou are (?:a |the )?(?:winner|selected)\b/i,
      /\b(?:winner|winning (?:prize|amount|number)|lottery|sweepstakes|jackpot)\b/i,
      /\bclaim (?:your|the) (?:prize|reward|winnings|gift)\b/i,
      /\bfree (?:gift|iphone|vacation|cruise|trip)\b/i,
    ],
    explanation:
      "Messages claiming you won a prize or lottery you never entered are almost always scams.",
  },
  {
    code: "windfall_story",
    title: "Inheritance or windfall story",
    category: "too_good",
    severity: "high",
    weight: 20,
    patterns: [
      /\b(?:inheritance|unclaimed (?:funds?|money|assets)|compensation (?:fund|payment)|beneficiary|next of kin|diplomatic (?:courier|bag|package)|confidential business (?:proposal|transaction)|fund transfer (?:proposal|business))\b/i,
    ],
    explanation:
      "Stories about inheritance, unclaimed funds or confidential transfers are a well-known advance-fee fraud format.",
  },
  {
    code: "investment_promise",
    title: "Investment or high-return promise",
    category: "too_good",
    severity: "medium",
    weight: 16,
    patterns: [
      /\b(?:guaranteed (?:returns?|profit|income)|double your (?:money|investment)|risk[- ]free (?:investment|returns?|profit)|high returns?|huge (?:returns?|profits?)|investment (?:opportunity|plan|scheme)|trading (?:signals?|platform)|forex|binary options?)\b/i,
    ],
    explanation:
      "Promises of guaranteed or unusually high returns are a hallmark of investment fraud.",
  },
  {
    code: "easy_money_job",
    title: "Unusual job or easy-money offer",
    category: "too_good",
    severity: "low",
    weight: 10,
    patterns: [
      /\b(?:work from home|easy money|part[- ]time job offer|mystery shopper|package (?:reship|reshipment)|reship(?:ping)? packages?|earn (?:up to )?\$?\d[\d,]*k? ?(?:per|a|\/) ?(?:day|week|month|hour))\b/i,
    ],
    explanation:
      "Unexpected job offers and easy-money pitches are often used to recruit money mules or collect personal details.",
  },
  {
    code: "channel_redirect",
    title: "Pushes the conversation to another channel",
    category: "contact",
    severity: "medium",
    weight: 14,
    patterns: [
      /\b(?:contact|message|text|dm|inbox) (?:us|me) (?:on|via|at) (?:whatsapp|telegram|signal)\b/i,
      /\bwhatsapp (?:me|us|number)\b/i,
      /\badd me on (?:whatsapp|telegram|signal)\b/i,
      /\b(?:telegram|signal) (?:me|us|channel|group|@)\b/i,
      /\bcall (?:this|the|me on this) (?:number|phone)\b/i,
      /\btext (?:this|the) number\b/i,
      /\breply (?:with )?["']?(?:yes|stop|help|ok)["']?\b/i,
    ],
    explanation:
      "Scammers move conversations to messaging apps or unofficial numbers to avoid platform protections and verification.",
  },
  {
    code: "link_prompt",
    title: "Pushes you to click a link or open an attachment",
    category: "link",
    severity: "medium",
    weight: 12,
    patterns: [
      /\b(?:click|tap) (?:here|this link|the link|below|the button)\b/i,
      /\bfollow (?:this|the) link\b/i,
      /\bopen (?:the|this) (?:attached|attachment|link)\b/i,
      /\b(?:verify|login|sign in) (?:here|now)\b/i,
      /\bdownload (?:the )?attachment\b/i,
      /\bscan the qr code\b/i,
    ],
    explanation:
      "Unexpected prompts to click a link or open an attachment are commonly used to deliver phishing pages or malware.",
  },
];

const URL_PATTERN =
  /(?:https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|(?<![@\w.-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,}|xn--[a-z0-9-]{2,})(?::\d{1,5})?(?:[/?#][^\s<>"']*)?)/gi;

function clipEvidence(value: string): string | undefined {
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (!cleaned) return undefined;
  return cleaned.length > 64 ? `${cleaned.slice(0, 61)}...` : cleaned;
}

function extractUrls(text: string): string[] {
  const matches = text.match(URL_PATTERN) ?? [];
  const seen = new Set<string>();
  const urls: string[] = [];

  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;:!?)\]}>"']+$/g, "");
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    urls.push(cleaned);
    if (urls.length >= 6) break;
  }

  return urls;
}

function analyzeExtractedUrls(text: string): MessageExtractedUrl[] {
  return extractUrls(text).flatMap((url) => {
    const outcome = analyzeScanInput(url);
    if (!outcome.ok) return [];
    const result = outcome.result;
    return [
      {
        url: result.normalizedUrl,
        hostname: result.hostname,
        riskLevel: result.riskLevel,
        riskLabel: result.riskLabel,
        riskScore: result.riskScore,
        indicatorCount: result.indicatorCount,
        indicatorTitles: result.indicators,
      },
    ];
  });
}

/**
 * Analyze a message for common scam patterns using local, deterministic
 * heuristics. No AI provider is contacted and no network request is made.
 */
export function analyzeMessage(text: string): MessageScanResult {
  const normalized = text.trim();
  const indicators: MessageIndicator[] = [];

  for (const rule of MESSAGE_RULES) {
    let evidence: string | undefined;
    let matched = false;

    for (const pattern of rule.patterns) {
      const match = normalized.match(pattern);
      if (match) {
        matched = true;
        evidence = clipEvidence(match[0]);
        break;
      }
    }

    if (matched) {
      indicators.push({
        code: rule.code,
        title: rule.title,
        category: rule.category,
        categoryLabel: CATEGORY_LABELS[rule.category],
        severity: rule.severity,
        weight: rule.weight,
        explanation: rule.explanation,
        ...(evidence ? { evidence } : {}),
      });
    }
  }

  const extractedUrls = analyzeExtractedUrls(normalized);
  const riskyUrls = extractedUrls.filter((entry) => entry.indicatorCount > 0);

  if (riskyUrls.length > 0) {
    const highestRisk = riskyUrls.some((entry) => entry.riskLevel === "high")
      ? "high"
      : riskyUrls.some((entry) => entry.riskLevel === "suspicious")
        ? "suspicious"
        : "low";
    const titles = Array.from(
      new Set(riskyUrls.flatMap((entry) => entry.indicatorTitles)),
    );
    const linkSeverity: IndicatorSeverity =
      highestRisk === "high"
        ? "high"
        : highestRisk === "suspicious"
          ? "medium"
          : "low";
    indicators.push({
      code: "embedded_link_risk",
      title:
        highestRisk === "high"
          ? "Embedded link shows strong warning signs"
          : highestRisk === "suspicious"
            ? "Embedded link shows warning signs"
            : "Embedded link shows minor warning signs",
      category: "link",
      categoryLabel: CATEGORY_LABELS.link,
      severity: linkSeverity,
      weight: highestRisk === "high" ? 24 : highestRisk === "suspicious" ? 16 : 8,
      explanation: `A link in the message shows warning signs: ${titles.join(", ")}. NUVOR did not open the link.`,
      evidence: clipEvidence(
        Array.from(new Set(riskyUrls.map((entry) => entry.hostname))).join(", "),
      ),
    });
  }

  const riskScore = Math.min(
    100,
    indicators.reduce((total, indicator) => total + indicator.weight, 0),
  );
  const { riskLevel, riskLabel } = classifyRiskScore(riskScore);
  const indicatorCount = indicators.length;

  const categoryCounts = new Map<MessageCategory, number>();
  for (const indicator of indicators) {
    categoryCounts.set(
      indicator.category,
      (categoryCounts.get(indicator.category) ?? 0) + 1,
    );
  }
  const categories = Array.from(categoryCounts.entries()).map(
    ([id, count]) => ({ id, label: CATEGORY_LABELS[id], count }),
  );

  const recommendations: string[] = [];
  const addRecommendation = (value: string) => {
    if (!recommendations.includes(value)) recommendations.push(value);
  };

  addRecommendation(
    "Do not send money, gift cards, cryptocurrency or personal information in response to this message.",
  );
  for (const category of categoryCounts.keys()) {
    addRecommendation(CATEGORY_RECOMMENDATIONS[category]);
  }
  addRecommendation(
    "Verify the sender independently using an official app, website or phone number you already know.",
  );
  addRecommendation(
    "If you already shared information or paid, contact your bank immediately and report it to your local cybercrime authority.",
  );

  let assessment: string;
  if (riskLevel === "high") {
    assessment =
      "This message matches multiple patterns commonly used in scams. Treat it as high risk: do not act on its requests, links or contact details.";
  } else if (riskLevel === "suspicious") {
    assessment =
      "This message contains patterns often seen in scams. Verify the sender independently before responding, paying or clicking anything.";
  } else if (indicatorCount > 0) {
    assessment =
      "Only minor or common patterns were detected, but no match does not guarantee safety. Verify unexpected requests independently.";
  } else {
    assessment =
      "No common scam patterns were matched. This does not guarantee the message is safe. Verify unexpected requests through an official channel.";
  }

  const words = normalized.split(/\s+/).filter(Boolean).length;

  return {
    riskLevel,
    riskLabel,
    riskScore,
    assessment,
    method: "heuristic",
    aiAnalyzed: false,
    indicators,
    indicatorCount,
    categories,
    extractedUrls,
    recommendations,
    stats: {
      characters: normalized.length,
      words,
      links: extractedUrls.length,
    },
    analyzedAt: new Date().toISOString(),
  };
}

export { CATEGORY_LABELS, CATEGORY_RECOMMENDATIONS };
