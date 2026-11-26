import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PetNestLogo } from '@/src/components/brand/PetNestLogo';
import { PricingCard, SafetyBanner } from '@/src/components/marketplace/MarketplaceCards';
import {
  Button,
  Card,
  Dialog,
  DialogContent,
  ErrorState,
  FormField,
  Input,
  Select,
  Skeleton,
  StatusText,
  Textarea,
} from '@/src/components/ui/primitives';
import { dashboardApi, marketplaceApi } from '@/src/lib/api';
import { usePageMeta } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';
import type { PricingPlan } from '@/src/types/petnest';

// ============================================================================
// PRICING PAGE (/pricing) — Fetched dynamically from backend
// ============================================================================
export function PricingPage() {
  usePageMeta('Transparent Pricing & Founding Member Offer | PetNest');
  const navigate = useNavigate();
  const { user, setUser } = useAppStore();
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('EcoCash USD');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['plans'],
    queryFn: () => marketplaceApi.getPlans(),
  });

  const activateMut = useMutation({
    mutationFn: () =>
      dashboardApi.selectPlan({
        planCode: selectedPlan!.code,
        promoCode: promoCode.trim() || undefined,
        paymentMethod,
      }),
    onSuccess: (res) => {
      setUser(res.user);
      toast.success(`Plan updated to ${res.plan.name}. Receipt ${res.receipt.receiptNumber} issued.`);
      setSelectedPlan(null);
      setPromoCode('');
      navigate('/dashboard/receipts');
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to activate plan.'),
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">
          Transparent USD pricing built for <span className="text-gradient-brand">Zimbabwe</span>
        </h1>
        <p className="mt-3 text-base text-[#4F6572] leading-relaxed">
          Registered animal shelters are always free. Families browse, message, and adopt at zero cost. Clear,
          predictable pricing for responsible breeders, service providers, and optional boosts.
        </p>
      </div>

      {data?.foundingOffer && (
        <Card className="p-6 bg-gradient-to-r from-[#032635] via-[#05384B] to-[#084D66] text-[#FAF9F6] border-[#05384B]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Award className="h-6 w-6 text-[#FF9933] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-xl font-semibold text-white">Founding Member Launch Offer</h2>
                <p className="mt-1 text-sm text-[#D7E9F0]">{data.foundingOffer.benefit}</p>
                <p className="mt-1 font-mono-tabular text-xs text-[#FFB347]">
                  Promo code: FOUNDING100 · {data.foundingOffer.remainingSlots} of {data.foundingOffer.totalSlots} places remaining
                </p>
              </div>
            </div>
            <Button asChild variant="brand" className="shrink-0">
              <Link to={user ? '/dashboard/subscription' : '/register'}>Claim Founding Offer</Link>
            </Button>
          </div>
        </Card>
      )}

      {error ? (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => <Skeleton key={n} className="h-80 w-full" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data?.plans.map((plan) => (
            <PricingCard
              key={plan.code}
              plan={plan}
              currentPlanCode={user?.planCode}
              onSelect={(p) => {
                if (!user) {
                  toast.info('Create an account or log in to select a plan.');
                  navigate(`/register?next=${encodeURIComponent('/pricing')}`);
                  return;
                }
                setSelectedPlan(p);
              }}
            />
          ))}
        </div>
      )}

      <Dialog open={Boolean(selectedPlan)} onOpenChange={(o) => !o && setSelectedPlan(null)}>
        <DialogContent
          title={selectedPlan ? `Confirm ${selectedPlan.name}` : 'Confirm plan'}
          description={selectedPlan ? `${selectedPlan.billingLabel} · ${selectedPlan.validityNote}` : ''}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              activateMut.mutate();
            }}
            className="space-y-4"
          >
            {selectedPlan && selectedPlan.priceUsd > 0 && (
              <>
                <FormField label="Payment method">
                  <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    <option value="EcoCash USD">EcoCash USD</option>
                    <option value="InnBucks">InnBucks</option>
                    <option value="Visa / Mastercard (Paynow)">Visa / Mastercard (Paynow)</option>
                  </Select>
                </FormField>
                <FormField label="Promo code (optional)" hint="Eligible breeders/providers can enter FOUNDING100 for 3 months Pro free.">
                  <Input value={promoCode} onChange={(e) => setPromoCode(e.target.value)} placeholder="FOUNDING100" />
                </FormField>
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSelectedPlan(null)}>Cancel</Button>
              <Button type="submit" disabled={activateMut.isPending}>
                {activateMut.isPending ? 'Processing...' : 'Confirm & issue receipt'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================================
// STATIC & SEO PAGES (/how-it-works, /safety, /about, /faq, /contact, /report, /legal/:slug)
// ============================================================================
export function HowItWorksPage() {
  usePageMeta('How PetNest Works | PetNest Zimbabwe');
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">How PetNest Works</h1>
        <p className="mt-2 text-base text-[#4F6572]">
          A structured, transparent journey designed to protect animal welfare and eliminate informal-listing scams.
        </p>
      </div>
      <div className="space-y-4">
        {[
          {
            num: '01',
            step: 'Verified Accounts & Clear Purpose',
            text: 'Every member registers with a verified mobile number (+263 default) and chooses their roles: Seeker/Owner, Breeder, Shelter, or Service Provider. Organisations submit registration documents privately for Trust & Safety review.',
          },
          {
            num: '02',
            step: 'Welfare-Checked Listings',
            text: 'Listings enforce minimum weaning ages (8 weeks for dogs, cats, rabbits, and birds) and require upfront vaccination, deworming, and medical disclosures prior to moderation.',
          },
          {
            num: '03',
            step: 'Safe Messaging & Structured Applications',
            text: 'Enquire inside PetNest with built-in anti-deposit warnings, or submit an adoption application with garden fencing and veterinary reference details.',
          },
          {
            num: '04',
            step: 'Temporary Care (Basic MVP)',
            text: 'Owners needing short-term foster care can pair with ID-verified caregivers using our agreement upload workflow, halfway and 2-day return reminders, and moderator overdue escalation.',
          },
        ].map((item) => (
          <Card key={item.num} className="p-6 flex items-start gap-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF4F7] font-mono-tabular text-xs font-semibold text-[#05384B]">
              {item.num}
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold text-[#05384B]">{item.step}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#244251]">{item.text}</p>
            </div>
          </Card>
        ))}
      </div>
      <SafetyBanner />
    </div>
  );
}

export function SafetyPage() {
  usePageMeta('Safety & Scam Prevention Guide | PetNest Zimbabwe');
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">
          Safety & Responsible Pet Ownership
        </h1>
        <p className="mt-2 text-base text-[#4F6572]">
          Essential rules for adopting, buying, rehoming, or fostering animals safely across Zimbabwe.
        </p>
      </div>
      <SafetyBanner />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 space-y-3">
          <ShieldAlert className="h-6 w-6 text-[#B91C1C]" />
          <h2 className="font-display text-xl font-semibold text-[#05384B]">Red flags to report immediately</h2>
          <ul className="space-y-2 text-sm text-[#244251]">
            <li>• Requests for EcoCash, InnBucks, or bank deposits before an in-person viewing.</li>
            <li>• Refusal to let you see a puppy or kitten interacting with its mother.</li>
            <li>• Unwillingness to show a stamped veterinary vaccination card.</li>
            <li>• Pressure tactics claiming "another buyer is sending money right now".</li>
          </ul>
        </Card>
        <Card className="p-6 space-y-3">
          <ShieldCheck className="h-6 w-6 text-[#157347]" />
          <h2 className="font-display text-xl font-semibold text-[#05384B]">Safe viewing checklist</h2>
          <ul className="space-y-2 text-sm text-[#244251]">
            <li>• Meet in daylight and bring a friend or family member when possible.</li>
            <li>• Verify the vet clinic name and vaccination dates on the physical booklet.</li>
            <li>• Confirm perimeter walling/fencing and veterinary budget before committing.</li>
            <li>• Keep all initial negotiations inside PetNest Inbox so moderators can assist.</li>
          </ul>
        </Card>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="destructive">
          <Link to="/report">Report a welfare or scam concern</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/legal/animal-welfare">Read Animal Welfare Policy</Link>
        </Button>
      </div>
    </div>
  );
}

export function AboutPage() {
  usePageMeta('About PetNest Zimbabwe | Where Pets Find Their Home');
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">About PetNest</h1>
        <PetNestLogo variant="horizontal" size="md" />
      </div>
      <Card className="p-6 sm:p-8 space-y-4 text-sm leading-relaxed text-[#244251] border-t-2 border-t-[#EA580C]">
        <p>
          PetNest was created to replace fragmented WhatsApp groups and unverified classifieds in Zimbabwe with a single,
          welfare-first marketplace where animals and families are treated with respect.
        </p>
        <p>
          We bring together registered shelters, accountable breeders, caring pet owners, and local veterinary and pet
          care professionals — designed from the ground up to load fast on mobile data across Harare, Bulawayo, Mutare,
          Gweru, Victoria Falls, and Masvingo.
        </p>
        <p>
          Our mission is simple: raise the standard for animal welfare, keep private details secure, and help every pet
          find a safe, lasting home.
        </p>
      </Card>
    </div>
  );
}

export function FaqPage() {
  usePageMeta('Frequently Asked Questions | PetNest Zimbabwe');
  const faqs = [
    {
      q: 'Why does PetNest only show the suburb and never a street address?',
      a: 'To protect families, breeders, and animals from unauthorised visits and theft. Exact viewing details are arranged privately only after you connect safely in the inbox.',
    },
    {
      q: 'Why can’t I list a puppy or kitten under 8 weeks old?',
      a: 'Separating puppies or kittens before 8 weeks causes severe health and behavioural risks. PetNest enforces species-configurable minimum listing ages across all sale and adoption listings.',
    },
    {
      q: 'Is PetNest free for animal shelters?',
      a: 'Yes. Verified non-profit shelters and SPCAs receive unlimited adoption listings, online application management, and urgent adoption spotlights completely free.',
    },
    {
      q: 'How does the Temporary Care MVP work?',
      a: 'Owners post dates, care needs, food/vet cost responsibility, and emergency contacts. Eligible ID-verified caregivers coordinate via PetNest’s care agreement upload, automatic halfway and 2-day reminders, and return confirmation.',
    },
    {
      q: 'What does the Verified badge mean?',
      a: 'Our Trust & Safety team manually reviews private identity or kennel/shelter/veterinary registration documents before granting a badge. Hover or tap any badge for details.',
    },
  ];
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">Frequently Asked Questions</h1>
      <div className="space-y-4">
        {faqs.map((f) => (
          <Card key={f.q} className="p-6">
            <h2 className="font-display text-lg font-semibold text-[#05384B]">{f.q}</h2>
            <p className="mt-2 text-sm text-[#244251] leading-relaxed">{f.a}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ContactPage() {
  usePageMeta('Contact PetNest Zimbabwe | Support & Partnerships');
  const [form, setForm] = useState({ name: '', email: '', phone: '+263', topic: 'General Support', message: '' });
  const [sentId, setSentId] = useState('');

  const mut = useMutation({
    mutationFn: () => marketplaceApi.submitContact(form),
    onSuccess: (res) => {
      setSentId(res.id);
      toast.success(res.message);
      setForm({ name: '', email: '', phone: '+263', topic: 'General Support', message: '' });
    },
    onError: (err: any) => toast.error(err?.message || 'Could not submit contact request.'),
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">Contact PetNest</h1>
        <p className="mt-2 text-sm text-[#4F6572]">
          Questions about shelter onboarding, breeder verification, Founding Member offers, or technical support? Send us a note.
        </p>
      </div>

      {sentId && (
        <Card className="p-4 border-[#BCE0EC] bg-[#EAF4F7] text-sm text-[#05384B] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#0A5C75] shrink-0" />
          Reference {sentId} logged. Our Zimbabwe support team will reply via email.
        </Card>
      )}

      <Card className="p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Full name" required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </FormField>
            <FormField label="Email address" required>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </FormField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Phone number">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </FormField>
            <FormField label="Topic">
              <Select value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })}>
                <option>General Support</option>
                <option>Shelter Free Onboarding</option>
                <option>Breeder Verification & Founding Offer</option>
                <option>Provider Premium Waitlist</option>
                <option>Billing & Receipts</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Message" required>
            <Textarea
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="How can our team assist you?"
              required
            />
          </FormField>
          <Button type="submit" disabled={mut.isPending}>
            {mut.isPending ? 'Sending...' : 'Send message'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function ReportPage() {
  usePageMeta('Report Animal Welfare or Scam Concern | PetNest Zimbabwe');
  const [form, setForm] = useState({
    targetType: 'listing' as const,
    targetId: '',
    targetLabel: '',
    category: 'animal_welfare',
    details: '',
  });

  const mut = useMutation({
    mutationFn: () => marketplaceApi.submitReport(form),
    onSuccess: (res) => {
      toast.success(`Report ${res.report.id} submitted to Trust & Safety.`);
      setForm({ targetType: 'listing', targetId: '', targetLabel: '', category: 'animal_welfare', details: '' });
    },
    onError: (err: any) => toast.error(err?.message || 'Unable to submit report.'),
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">
          Report a Welfare or Scam Concern
        </h1>
        <p className="mt-2 text-sm text-[#4F6572]">
          Animal welfare and deposit-scam reports are prioritised immediately in our moderation SLA queue.
        </p>
      </div>
      <Card className="p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="What are you reporting?" required>
              <Select value={form.targetType} onChange={(e) => setForm({ ...form, targetType: e.target.value as any })}>
                <option value="listing">A pet listing</option>
                <option value="user">A member / breeder / provider</option>
                <option value="message">A suspicious message</option>
                <option value="temp_care_overdue">Overdue Temporary Care return</option>
              </Select>
            </FormField>
            <FormField label="Issue category" required>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="animal_welfare">Animal welfare concern</option>
                <option value="scam_deposit">Upfront deposit scam attempt</option>
                <option value="underage_pet">Animal under minimum 8-week age</option>
                <option value="misrepresentation">Fake photos / misrepresentation</option>
                <option value="overdue_return">Overdue Temporary Care handover</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Listing name, URL, or member name" required>
            <Input
              value={form.targetLabel}
              onChange={(e) => setForm({ ...form, targetLabel: e.target.value, targetId: e.target.value })}
              placeholder="Paste listing URL or enter member/pet name"
              required
            />
          </FormField>
          <FormField label="Detailed description" required>
            <Textarea
              value={form.details}
              onChange={(e) => setForm({ ...form, details: e.target.value })}
              placeholder="Include dates, suburb, and exact details to assist our moderation team."
              required
            />
          </FormField>
          <Button type="submit" variant="destructive" disabled={mut.isPending}>
            {mut.isPending ? 'Submitting...' : 'Submit confidential report'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function LegalCmsPage({ slugOverride }: { slugOverride?: string }) {
  const params = useParams();
  const slug = slugOverride || params.slug || 'terms';
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['cms', slug],
    queryFn: () => marketplaceApi.getCmsPage(slug),
  });

  usePageMeta(data?.page ? `${data.page.title} | PetNest Zimbabwe` : 'Legal & Policy | PetNest');

  if (isLoading) return <div className="mx-auto max-w-4xl p-8"><Skeleton className="h-64 w-full" /></div>;
  if (error || !data) return <div className="mx-auto max-w-3xl p-8"><ErrorState message="Document not found." onRetry={() => refetch()} /></div>;

  const { page } = data;
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#05384B]">{page.title}</h1>
          <p className="mt-1.5 text-sm text-[#4F6572]">{page.subtitle}</p>
        </div>
        <StatusText tone={page.approvalStatus === 'approved' ? 'emerald' : 'amber'}>
          {page.approvalStatus === 'approved' ? 'Approved by PetNest' : 'Editable CMS Draft — Awaiting Legal Sign-Off'}
        </StatusText>
      </div>

      <Card className="p-6 sm:p-8 space-y-6">
        {page.sections.map((sec) => (
          <section key={sec.heading}>
            <h2 className="font-display text-xl font-semibold text-[#05384B]">{sec.heading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#244251] whitespace-pre-line">{sec.body}</p>
          </section>
        ))}
        <p className="pt-4 border-t border-[#E6ECEE] text-xs text-[#4F6572]">
          Last updated in PetNest CMS: {page.lastUpdated}. Authorised administrators can edit and publish approved text
          under Admin → CMS & Legal.
        </p>
      </Card>
    </div>
  );
}
