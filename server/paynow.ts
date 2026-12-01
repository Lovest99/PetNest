import crypto from 'node:crypto';
import type { Request } from 'express';
import { Paynow } from 'paynow';

export type PaynowChannel = 'web' | 'ecocash' | 'onemoney' | 'innbucks';

export interface PaynowInnbucksInfo {
  authorizationcode: string;
  deep_link_url: string;
  qr_code: string;
  expires_at?: string;
}

export interface PaynowInitOutcome {
  success: boolean;
  error?: string;
  redirectUrl?: string;
  pollUrl?: string;
  instructions?: string;
  innbucksInfo?: PaynowInnbucksInfo;
  status?: string;
}

export interface PaynowPollOutcome {
  success: boolean;
  paid: boolean;
  status: string;
  paynowReference?: string;
  amount?: string;
  error?: string;
}

export interface PaynowServerConfig {
  configured: boolean;
  integrationId: string;
  integrationKey: string;
  authEmailOverride?: string;
  resultUrl: string;
  returnUrlBase: string;
}

const PAID_STATUSES = new Set(['paid', 'awaiting delivery', 'delivered']);
const TERMINAL_FAILED_STATUSES = new Set(['cancelled', 'failed', 'disputed', 'refunded']);

export function resolvePublicBaseUrl(req?: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured !== 'MY_APP_URL' && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/$/, '');
  }
  if (req) {
    const proto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim() || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() || req.get('host');
    if (host) {
      return `${proto}://${host}`.replace(/\/$/, '');
    }
  }
  return 'http://localhost:3000';
}

export function getPaynowConfig(req?: Request): PaynowServerConfig {
  const integrationId = (process.env.PAYNOW_INTEGRATION_ID || '').trim();
  const integrationKey = (process.env.PAYNOW_INTEGRATION_KEY || '').trim();
  const authEmailOverride = (process.env.PAYNOW_AUTH_EMAIL || '').trim() || undefined;
  const baseUrl = resolvePublicBaseUrl(req);
  const resultUrl = (process.env.PAYNOW_RESULT_URL || '').trim() || `${baseUrl}/api/paynow/result`;
  const returnUrlBase = (process.env.PAYNOW_RETURN_URL || '').trim() || `${baseUrl}/dashboard/payments`;

  return {
    configured: Boolean(integrationId && integrationKey),
    integrationId,
    integrationKey,
    authEmailOverride,
    resultUrl,
    returnUrlBase,
  };
}

export function normalizeZimbabwePhone(rawPhone: string): string | null {
  const digits = String(rawPhone || '').replace(/[^\d]/g, '');
  if (digits.startsWith('263') && digits.length === 12) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('07') && digits.length === 10) {
    return digits;
  }
  if (digits.startsWith('7') && digits.length === 9) {
    return `0${digits}`;
  }
  return null;
}

export function isSafePaynowPollUrl(urlString?: string): boolean {
  if (!urlString) return false;
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'www.paynow.co.zw' || host === 'paynow.co.zw';
  } catch {
    return false;
  }
}

export function isPaynowStatusPaid(status?: string): boolean {
  return PAID_STATUSES.has(String(status || '').trim().toLowerCase());
}

export function isPaynowStatusFailed(status?: string): boolean {
  return TERMINAL_FAILED_STATUSES.has(String(status || '').trim().toLowerCase());
}

/**
 * Verifies the SHA-512 hash on incoming Paynow server-to-server resultUrl webhooks
 * using constant-time comparison against PAYNOW_INTEGRATION_KEY.
 */
export function verifyPaynowWebhookHash(
  payload: Record<string, unknown>,
  integrationKey: string
): boolean {
  const incomingHash = typeof payload.hash === 'string' ? payload.hash.trim().toUpperCase() : '';
  if (!incomingHash || !integrationKey) return false;

  let concatenated = '';
  for (const [key, value] of Object.entries(payload)) {
    if (key.toLowerCase() === 'hash') continue;
    concatenated += value == null ? '' : String(value);
  }
  concatenated += integrationKey.toLowerCase();

  const expectedHash = crypto.createHash('sha512').update(concatenated).digest('hex').toUpperCase();
  const incomingBuf = Buffer.from(incomingHash, 'utf8');
  const expectedBuf = Buffer.from(expectedHash, 'utf8');
  if (incomingBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(incomingBuf, expectedBuf);
}

export async function initiatePaynowCheckout(params: {
  req: Request;
  reference: string;
  itemLabel: string;
  amountUsd: number;
  customerEmail: string;
  channel: PaynowChannel;
  phone?: string;
}): Promise<PaynowInitOutcome> {
  const cfg = getPaynowConfig(params.req);
  if (!cfg.configured) {
    return {
      success: false,
      error: 'Paynow Integration ID and Integration Key are not configured on the server.',
    };
  }

  const returnUrlSeparator = cfg.returnUrlBase.includes('?') ? '&' : '?';
  const returnUrl = `${cfg.returnUrlBase}${returnUrlSeparator}paynow_ref=${encodeURIComponent(params.reference)}`;

  // Initialize official Paynow Node.js SDK exactly per Paynow docs
  const paynow = new Paynow(cfg.integrationId, cfg.integrationKey, cfg.resultUrl, returnUrl);
  paynow.resultUrl = cfg.resultUrl;
  paynow.returnUrl = returnUrl;

  // Paynow test mode requires authEmail to match the merchant's registered Paynow email when set
  const authEmail = cfg.authEmailOverride || params.customerEmail;
  const payment = paynow.createPayment(params.reference, authEmail);
  payment.add(params.itemLabel.slice(0, 100), Number(params.amountUsd.toFixed(2)));

  try {
    let response: any;
    if (params.channel === 'web') {
      response = await paynow.send(payment);
    } else {
      const localPhone = normalizeZimbabwePhone(params.phone || '');
      if (!localPhone) {
        return {
          success: false,
          error: 'Enter a valid Zimbabwe mobile number (e.g. 0772 123 456 or +263 772 123 456) for Express Checkout.',
        };
      }
      response = await paynow.sendMobile(payment, localPhone, params.channel);
    }

    if (!response) {
      return {
        success: false,
        error: 'Paynow did not return a response. Please verify your Paynow Integration ID and Key and retry.',
      };
    }

    if (!response.success) {
      return {
        success: false,
        error: response.error || 'Paynow declined to initialize this transaction.',
      };
    }

    const innbucksInfo: PaynowInnbucksInfo | undefined =
      response.isInnbucks && Array.isArray(response.innbucks_info) && response.innbucks_info[0]
        ? response.innbucks_info[0]
        : undefined;

    return {
      success: true,
      redirectUrl: response.redirectUrl,
      pollUrl: response.pollUrl,
      instructions: response.instructions,
      innbucksInfo,
      status: response.status,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Unable to reach Paynow gateway right now. Please try again.',
    };
  }
}

export async function pollPaynowTransaction(pollUrl: string, req?: Request): Promise<PaynowPollOutcome> {
  const cfg = getPaynowConfig(req);
  if (!cfg.configured) {
    return {
      success: false,
      paid: false,
      status: 'unconfigured',
      error: 'Paynow credentials are not configured on the server.',
    };
  }
  if (!isSafePaynowPollUrl(pollUrl)) {
    return {
      success: false,
      paid: false,
      status: 'invalid_poll_url',
      error: 'Invalid Paynow poll URL.',
    };
  }

  try {
    const paynow = new Paynow(cfg.integrationId, cfg.integrationKey, cfg.resultUrl, cfg.returnUrlBase);
    const statusRes: any = await paynow.pollTransaction(pollUrl);
    if (!statusRes) {
      return {
        success: false,
        paid: false,
        status: 'unknown',
        error: 'No status response returned from Paynow.',
      };
    }
    const statusText = String(statusRes.status || 'pending');
    return {
      success: true,
      paid: isPaynowStatusPaid(statusText),
      status: statusText,
      paynowReference: statusRes.paynowReference || statusRes.paynowreference,
      amount: statusRes.amount,
      error: statusRes.error,
    };
  } catch (err: any) {
    return {
      success: false,
      paid: false,
      status: 'error',
      error: err?.message || 'Unable to poll Paynow transaction status.',
    };
  }
}
