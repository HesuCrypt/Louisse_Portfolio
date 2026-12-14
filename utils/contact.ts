export interface GeneralInquiryData {
  name: string;
  email: string;
  inquiryType: string;
  message: string;
}

export interface ProjectInquiryData {
  name: string;
  email: string;
  projectType: string;
  budget: string;
  timeline: string;
  message: string;
}

interface BuiltEmail {
  subject: string;
  body: string;
}

export function buildGeneralInquiryEmail(data: GeneralInquiryData): BuiltEmail {
  return {
    subject: `New Inquiry: ${data.inquiryType}`,
    body: `Name: ${data.name}
Email: ${data.email}
Inquiry Type: ${data.inquiryType}

Message:
${data.message}`,
  };
}

export function buildProjectInquiryEmail(data: ProjectInquiryData): BuiltEmail {
  return {
    subject: `New Project Inquiry: ${data.projectType}`,
    body: `Name: ${data.name}
Email: ${data.email}
Project Type: ${data.projectType}
Budget: ${data.budget}
Timeline: ${data.timeline}

Project Details:
${data.message}`,
  };
}

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

const DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'hotmal.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'icloud.con': 'icloud.com',
  'icoud.com': 'icloud.com',
};

export interface EmailValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
  suggestion?: string;
}

export function validateEmailAddress(raw: string): EmailValidationResult {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) {
    return { valid: false, normalized, error: 'Email address is required.' };
  }

  if (!EMAIL_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Enter a valid email address (e.g. name@domain.com).',
    };
  }

  const [localPart, domain] = normalized.split('@');
  if (!localPart || !domain) {
    return {
      valid: false,
      normalized,
      error: 'Enter a valid email address.',
    };
  }

  const tld = domain.split('.').pop() || '';
  if (tld.length < 2) {
    return {
      valid: false,
      normalized,
      error: 'Email domain appears incomplete.',
    };
  }

  const suggestedDomain = DOMAIN_TYPOS[domain];
  if (suggestedDomain) {
    return {
      valid: false,
      normalized,
      suggestion: `${localPart}@${suggestedDomain}`,
      error: `Did you mean ${localPart}@${suggestedDomain}?`,
    };
  }

  return { valid: true, normalized };
}

/**
 * Checks whether the email domain has MX (or fallback A) DNS records via DNS-over-HTTPS.
 * Fails open (returns true) if DNS-over-HTTPS is unreachable or times out.
 */
export async function verifyEmailDomainMx(email: string): Promise<boolean> {
  const domain = email.trim().toLowerCase().split('@')[1];
  if (!domain) return false;
  if (typeof fetch !== 'function') return true;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`,
      { signal: controller.signal }
    );
    if (!res.ok) return true;
    const data = (await res.json()) as { Status?: number; Answer?: unknown[] };
    // Status 3 = NXDOMAIN (domain does not exist)
    if (data.Status === 3) return false;
    if (Array.isArray(data.Answer) && data.Answer.length > 0) return true;

    // Fallback: some mail domains rely on A record if no explicit MX record is returned
    const aRes = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A`,
      { signal: controller.signal }
    );
    if (!aRes.ok) return true;
    const aData = (await aRes.json()) as { Status?: number; Answer?: unknown[] };
    if (aData.Status === 3) return false;
    return Array.isArray(aData.Answer) && aData.Answer.length > 0;
  } catch {
    return true;
  } finally {
    clearTimeout(timeout);
  }
}
