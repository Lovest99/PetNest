import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, Dialog, DialogContent, FormField, Input, StatusText } from '@/src/components/ui/primitives';
import { paynowApi } from '@/src/lib/api';
import { cn, formatUsd } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';
import type { PaymentRecord, PaynowChannel, PaynowInnbucksInfo } from '@/src/types/petnest';

export interface PaynowCheckoutTarget {
  targetType: 'subscription' | 'holiday_booking' | 'listing_boost';
  targetId: string;
  title: string;
  subtitle?: string;
  amountUsd: number;
  allowPromoCode?: boolean;
  initialPromoCode?: string;
}

interface PaynowCheckoutDialogProps {
  target: PaynowCheckoutTarget | null;
  onClose: () => void;
  onPaid?: (payment: PaymentRecord) => void;
}

const CHANNELS: {
  id: PaynowChannel;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresPhone: boolean;
}[] = [
  {
    id: 'ecocash',
    label: 'EcoCash Express',
    desc: 'Instant USSD PIN prompt on 077 / 078',
    icon: Smartphone,
    requiresPhone: true,
  },
  {
    id: 'onemoney',
    label: 'OneMoney Express',
    desc: 'Instant USSD PIN prompt on 071',
    icon: Smartphone,
    requiresPhone: true,
  },
  {
    id: 'innbucks',
    label: 'InnBucks',
    desc: 'Authorization code, QR & app deep link',
    icon: Wallet,
    requiresPhone: true,
  },
  {
    id: 'web',
    label: 'Paynow Web Checkout',
    desc: 'Visa, Mastercard, ZimSwitch & wallets',
    icon: CreditCard,
    requiresPhone: false,
  },
];

function isSafeExternalHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function PaynowCheckoutDialog({ target, onClose, onPaid }: PaynowCheckoutDialogProps) {
  const queryClient = useQueryClient();
  const { user, setUser } = useAppStore();

  const [channel, setChannel] = useState<PaynowChannel>('ecocash');
  const [phone, setPhone] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [activePayment, setActivePayment] = useState<PaymentRecord | null>(null);
  const [redirectUrl, setRedirectUrl] = useState<string | undefined>();
  const [instructions, setInstructions] = useState<string | undefined>();
  const [innbucksInfo, setInnbucksInfo] = useState<PaynowInnbucksInfo | undefined>();
  const [sandboxSimulated, setSandboxSimulated] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<string>('pending');
  const [completedPayment, setCompletedPayment] = useState<PaymentRecord | null>(null);

  const { data: gatewayCfg } = useQuery({
    queryKey: ['paynow-config'],
    queryFn: () => paynowApi.getConfig(),
    enabled: Boolean(target),
    staleTime: 60_000,
  });

  // Reset modal state whenever target opens or changes
  useEffect(() => {
    if (target) {
      setChannel('ecocash');
      setPhone(user?.phone ? `${user.countryCode || '+263'}${user.phone}` : '');
      setPromoCode(target.initialPromoCode || '');
      setActivePayment(null);
      setRedirectUrl(undefined);
      setInstructions(undefined);
      setInnbucksInfo(undefined);
      setSandboxSimulated(false);
      setGatewayStatus('pending');
      setCompletedPayment(null);
    }
  }, [target, user?.phone, user?.countryCode]);

  const invalidateAfterPayment = () => {
    queryClient.invalidateQueries({ queryKey: ['payments'] });
    queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
    queryClient.invalidateQueries({ queryKey: ['holiday-bookings'] });
    queryClient.invalidateQueries({ queryKey: ['holiday-care-bookings'] });
    queryClient.invalidateQueries({ queryKey: ['my-listings'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const handlePaymentConfirmed = (payment: PaymentRecord, updatedUser?: typeof user) => {
    if (updatedUser) setUser(updatedUser);
    setCompletedPayment(payment);
    setActivePayment(payment);
    invalidateAfterPayment();
    toast.success(`Paynow payment confirmed · Receipt ${payment.receiptNumber}`);
    onPaid?.(payment);
  };

  const initiateMut = useMutation({
    mutationFn: () =>
      paynowApi.initiate({
        targetType: target!.targetType,
        targetId: target!.targetId,
        channel,
        phone: channel === 'web' ? undefined : phone.trim(),
        promoCode: promoCode.trim() || undefined,
      }),
    onSuccess: (res) => {
      if (res.paidImmediately) {
        handlePaymentConfirmed(res.payment, res.user || null);
        return;
      }
      setActivePayment(res.payment);
      setRedirectUrl(res.redirectUrl);
      setInstructions(res.instructions);
      setInnbucksInfo(res.innbucksInfo);
      setSandboxSimulated(res.sandboxSimulated);
      setGatewayStatus(res.payment.gatewayStatus || 'pending');
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      toast.info(
        res.sandboxSimulated
          ? 'Paynow sandbox checkout initialized.'
          : channel === 'web'
            ? 'Paynow checkout link ready. Complete payment on Paynow.'
            : 'Paynow payment prompt sent to your mobile handset.'
      );
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to start Paynow checkout.'),
  });

  const pollMut = useMutation({
    mutationFn: (paymentId: string) => paynowApi.checkStatus(paymentId),
    onSuccess: (res) => {
      setGatewayStatus(res.gatewayStatus || res.payment.status);
      setActivePayment(res.payment);
      if (res.paid) {
        handlePaymentConfirmed(res.payment, res.user || null);
      } else if (res.payment.status === 'cancelled' || res.payment.status === 'failed') {
        toast.error(`Paynow reported transaction as ${res.gatewayStatus || res.payment.status}.`);
      } else {
        toast.info(`Current Paynow status: ${res.gatewayStatus || 'Pending authorization'}`);
      }
    },
    onError: (err: any) => toast.error(err?.message || 'Could not check Paynow status right now.'),
  });

  const sandboxConfirmMut = useMutation({
    mutationFn: (paymentId: string) => paynowApi.sandboxConfirm(paymentId),
    onSuccess: (res) => {
      handlePaymentConfirmed(res.payment, res.user || null);
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to complete sandbox confirmation.'),
  });

  // Automatically poll live Paynow transactions every 4 seconds while waiting
  useEffect(() => {
    if (!activePayment || completedPayment || sandboxSimulated) return;
    if (activePayment.status !== 'pending') return;

    const timer = window.setInterval(async () => {
      try {
        const res = await paynowApi.checkStatus(activePayment.id);
        setGatewayStatus(res.gatewayStatus || res.payment.status);
        setActivePayment(res.payment);
        if (res.paid) {
          window.clearInterval(timer);
          handlePaymentConfirmed(res.payment, res.user || null);
        } else if (res.payment.status === 'cancelled' || res.payment.status === 'failed') {
          window.clearInterval(timer);
        }
      } catch {
        // Ignore transient background poll errors
      }
    }, 4000);

    return () => window.clearInterval(timer);
  }, [activePayment?.id, activePayment?.status, completedPayment, sandboxSimulated]);

  const selectedChannelMeta = CHANNELS.find((c) => c.id === channel)!;

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={completedPayment ? 'Payment Confirmed' : target ? `Paynow Checkout · ${target.title}` : 'Paynow Checkout'}
        description={
          completedPayment
            ? 'Your official PetNest USD receipt has been recorded.'
            : 'Powered by Paynow Zimbabwe (EcoCash, OneMoney, InnBucks, Visa & Mastercard).'
        }
      >
        {target && (
          <div className="space-y-4">
            {/* Step 3: Confirmed Receipt */}
            {completedPayment ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-[#065F46] font-semibold text-sm">
                    <CheckCircle2 className="h-5 w-5 text-[#059669] shrink-0" />
                    <span>Payment verified and applied immediately</span>
                  </div>
                  <p className="text-xs text-[#047857]">{completedPayment.description}</p>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#A7F3D0] text-xs">
                    <div>
                      <span className="text-[#065F46]/70">Receipt #</span>
                      <p className="font-mono-tabular font-semibold text-[#065F46]">{completedPayment.receiptNumber}</p>
                    </div>
                    <div>
                      <span className="text-[#065F46]/70">Amount Paid</span>
                      <p className="font-mono-tabular font-semibold text-[#065F46]">
                        {formatUsd(completedPayment.amountUsd, '$0')} USD
                      </p>
                    </div>
                    <div>
                      <span className="text-[#065F46]/70">Method</span>
                      <p className="font-medium text-[#065F46]">{completedPayment.method}</p>
                    </div>
                    {completedPayment.paynowReference && (
                      <div>
                        <span className="text-[#065F46]/70">Paynow Ref</span>
                        <p className="font-mono-tabular font-medium text-[#065F46]">
                          {completedPayment.paynowReference}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button variant="brand" onClick={onClose}>
                    Done
                  </Button>
                </div>
              </div>
            ) : activePayment ? (
              /* Step 2: Awaiting Paynow Confirmation */
              <div className="space-y-4">
                <div className="rounded-xl border border-[#BCE0EC] bg-[#EAF4F7]/70 p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#05384B]">{activePayment.description}</p>
                    <StatusText tone={activePayment.status === 'failed' || activePayment.status === 'cancelled' ? 'crimson' : 'amber'}>
                      {gatewayStatus}
                    </StatusText>
                  </div>
                  <p className="font-mono-tabular text-xl font-semibold text-[#05384B]">
                    {formatUsd(activePayment.amountUsd)} USD
                  </p>
                  <p className="font-mono-tabular text-xs text-[#4F6572]">
                    Ref: {activePayment.reference} · Receipt: {activePayment.receiptNumber}
                  </p>
                </div>

                {instructions && (
                  <div className="rounded-xl border border-[var(--petnest-border)] bg-[#FAF9F6] p-3.5 text-sm text-[#0B2532] leading-relaxed">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#0A5C75] mb-1">
                      Paynow Instructions
                    </p>
                    <p>{instructions}</p>
                  </div>
                )}

                {innbucksInfo && (
                  <div className="rounded-xl border border-[#FCD9B6] bg-[#FFF8F1] p-4 space-y-2.5 text-sm">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#C84A08]">
                      InnBucks Authorization Code
                    </p>
                    <p className="font-mono-tabular text-2xl font-bold tracking-wider text-[#05384B]">
                      {innbucksInfo.authorizationcode}
                    </p>
                    {innbucksInfo.expires_at && (
                      <p className="text-xs text-[#4F6572]">Expires: {innbucksInfo.expires_at}</p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {isSafeExternalHttpsUrl(innbucksInfo.deep_link_url) && (
                        <Button asChild size="sm" variant="brand">
                          <a href={innbucksInfo.deep_link_url} target="_blank" rel="noopener noreferrer">
                            Open InnBucks App <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      )}
                      {isSafeExternalHttpsUrl(innbucksInfo.qr_code) && (
                        <Button asChild size="sm" variant="outline">
                          <a href={innbucksInfo.qr_code} target="_blank" rel="noopener noreferrer">
                            View QR Code <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {redirectUrl && isSafeExternalHttpsUrl(redirectUrl) && (
                  <div className="rounded-xl border border-[#BCE0EC] bg-white p-4 space-y-3">
                    <p className="text-xs text-[#4F6572]">
                      Continue on Paynow’s encrypted payment page to complete your Visa, Mastercard, ZimSwitch, or wallet payment, then return here to confirm.
                    </p>
                    <Button asChild variant="brand" className="w-full">
                      <a href={redirectUrl} target="_blank" rel="noopener noreferrer">
                        Continue to Paynow Secure Checkout <ExternalLink className="h-4 w-4" />
                      </a>
                    </Button>
                  </div>
                )}

                {sandboxSimulated ? (
                  <div className="rounded-xl border border-[#FCD9B6] bg-[#FFF8F1] p-3.5 space-y-2.5">
                    <p className="text-xs text-[#7C2D12] leading-relaxed">
                      <strong>Sandbox Test Mode:</strong> Server credentials{' '}
                      <code className="font-mono-tabular">PAYNOW_INTEGRATION_ID</code> and{' '}
                      <code className="font-mono-tabular">PAYNOW_INTEGRATION_KEY</code> are not yet set in Secrets.
                      You can simulate a confirmed Paynow callback below to test end-to-end fulfillment.
                    </p>
                    <Button
                      variant="brand"
                      className="w-full"
                      disabled={sandboxConfirmMut.isPending}
                      onClick={() => sandboxConfirmMut.mutate(activePayment.id)}
                    >
                      {sandboxConfirmMut.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Confirming...
                        </>
                      ) : (
                        'Simulate Paynow Paid Callback (Sandbox)'
                      )}
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-[#FAF9F6] border border-[var(--petnest-border)] px-3.5 py-2.5 text-xs text-[#4F6572]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#EA580C]" />
                      Listening for Paynow confirmation automatically...
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pollMut.isPending}
                      onClick={() => pollMut.mutate(activePayment.id)}
                    >
                      <RefreshCw className={cn('h-3.5 w-3.5', pollMut.isPending && 'animate-spin')} />
                      Check now
                    </Button>
                  </div>
                )}

                <div className="flex justify-between gap-2 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setActivePayment(null);
                      setRedirectUrl(undefined);
                      setInstructions(undefined);
                      setInnbucksInfo(undefined);
                    }}
                  >
                    Change method
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={onClose}>
                    Close
                  </Button>
                </div>
              </div>
            ) : (
              /* Step 1: Select Paynow Channel & Initiate */
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  initiateMut.mutate();
                }}
                className="space-y-4"
              >
                <div className="rounded-xl border border-[#BCE0EC] bg-[#EAF4F7]/70 p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-[#05384B]">{target.title}</p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0A5C75]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {gatewayCfg?.configured ? 'Paynow Live SDK' : 'Paynow Sandbox'}
                    </span>
                  </div>
                  {target.subtitle && <p className="text-xs text-[#4F6572]">{target.subtitle}</p>}
                  <p className="pt-1 font-mono-tabular text-xl font-semibold text-[#05384B]">
                    {formatUsd(target.amountUsd, '$0')} USD
                  </p>
                </div>

                {target.amountUsd > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#4F6572]">Choose Paynow payment channel</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {CHANNELS.map((item) => {
                        const Icon = item.icon;
                        const active = channel === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setChannel(item.id)}
                            className={cn(
                              'rounded-xl border p-3 text-left transition-all cursor-pointer flex items-start gap-2.5',
                              active
                                ? 'border-[#EA580C] bg-[#FFF8F1] ring-1 ring-[#EA580C]'
                                : 'border-[var(--petnest-border)] bg-white hover:border-[#0A5C75]'
                            )}
                          >
                            <Icon className={cn('h-4 w-4 mt-0.5 shrink-0', active ? 'text-[#EA580C]' : 'text-[#0A5C75]')} />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#05384B]">{item.label}</p>
                              <p className="text-[11px] text-[#4F6572] leading-snug mt-0.5">{item.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {target.amountUsd > 0 && selectedChannelMeta.requiresPhone && (
                  <FormField
                    label={`${selectedChannelMeta.label} mobile number`}
                    required
                    hint="Enter your Zimbabwe mobile money number (e.g. 0772 123 456 or +263 772 123 456)."
                  >
                    <Input
                      required
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0772 123 456"
                    />
                  </FormField>
                )}

                {target.allowPromoCode && (
                  <FormField
                    label="Promo code (optional)"
                    hint="Eligible Zimbabwean breeders & service providers can enter FOUNDING100 for 3 months Pro free."
                  >
                    <Input
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="FOUNDING100"
                    />
                  </FormField>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="brand" disabled={initiateMut.isPending}>
                    {initiateMut.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Connecting to Paynow...
                      </>
                    ) : target.amountUsd <= 0 ? (
                      'Activate Free Plan'
                    ) : (
                      `Pay ${formatUsd(target.amountUsd)} via Paynow`
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
