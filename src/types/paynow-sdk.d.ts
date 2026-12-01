declare module 'paynow' {
  export interface PaynowInnbucksInfoRaw {
    authorizationcode: string;
    deep_link_url: string;
    qr_code: string;
    expires_at?: string;
  }

  export class Payment {
    reference: string;
    authEmail?: string;
    constructor(reference: string, authEmail?: string);
    add(title: string, amount: number): Payment;
    total(): number;
    info(): string;
  }

  export class InitResponse {
    status: string;
    success: boolean;
    hasRedirect: boolean;
    isInnbucks: boolean;
    error?: string;
    pollUrl?: string;
    redirectUrl?: string;
    instructions?: string;
    innbucks_info?: PaynowInnbucksInfoRaw[];
  }

  export class StatusResponse {
    reference?: string;
    amount?: string;
    paynowReference?: string;
    pollUrl?: string;
    status?: string;
    error?: string;
  }

  export class Paynow {
    integrationId: string;
    integrationKey: string;
    resultUrl: string;
    returnUrl: string;
    constructor(integrationId: string, integrationKey: string, resultUrl?: string, returnUrl?: string);
    createPayment(reference: string, authEmail?: string): Payment;
    send(payment: Payment): Promise<InitResponse | undefined>;
    sendMobile(payment: Payment, phone: string, method: string): Promise<InitResponse | undefined>;
    pollTransaction(url: string): Promise<InitResponse | StatusResponse | undefined>;
    parseStatusUpdate(response: string): StatusResponse;
    verifyHash(values: Record<string, unknown>): boolean;
  }
}
