import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Button,
  Card,
  FormField,
  Input,
  Select,
  Skeleton,
  StatusText,
  Textarea,
} from '@/src/components/ui/primitives';
import { adminApi, paynowApi } from '@/src/lib/api';
import { formatDateShort, formatUsd, usePageMeta } from '@/src/lib/utils';

// ============================================================================
// USERS (/admin/users), PROFILES (/admin/profiles), STAFF (/admin/staff)
// ============================================================================
export function AdminUsersPage({ mode = 'users' }: { mode?: 'users' | 'profiles' | 'staff' }) {
  usePageMeta(`Admin ${mode} | PetNest`);
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admin-users'], queryFn: () => adminApi.getUsers() });

  const mut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => adminApi.updateUser(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('Account updated and logged.');
    },
  });

  const rows = (data?.items || []).filter((u) => {
    if (mode === 'profiles') return Boolean(u.organisation);
    if (mode === 'staff') return u.roles.includes('admin');
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B] capitalize">
          {mode === 'profiles' ? 'Organisation Profiles' : mode === 'staff' ? 'Staff & Permissions' : 'User Directory'}
        </h1>
        <p className="text-sm text-[#4F6572]">Manage member status, suspension/banning, and trusted-account auto-publishing.</p>
      </div>
      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--petnest-border)] bg-[#FAF9F6] text-xs text-[#4F6572]">
              <tr>
                <th className="px-4 py-3 font-medium">Member / Org</th>
                <th className="px-4 py-3 font-medium">Roles</th>
                <th className="px-4 py-3 font-medium">City</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECEE]">
              {rows.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#05384B]">{mode === 'profiles' ? u.organisation?.name : u.fullName}</p>
                    <p className="text-xs text-[#4F6572]">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs capitalize text-[#244251]">{u.roles.join(', ')}</td>
                  <td className="px-4 py-3 text-xs text-[#4F6572] whitespace-nowrap">{u.city}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusText tone={u.banned ? 'crimson' : u.suspended ? 'amber' : 'emerald'}>
                      {u.banned ? 'Banned' : u.suspended ? 'Suspended' : u.verificationStatus}
                    </StatusText>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant={u.trustedAutoPublish ? 'subtle' : 'outline'}
                        onClick={() => mut.mutate({ id: u.id, body: { trustedAutoPublish: !u.trustedAutoPublish } })}
                      >
                        {u.trustedAutoPublish ? 'Auto-publish: ON' : 'Auto-publish: OFF'}
                      </Button>
                      {!u.roles.includes('admin') && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => mut.mutate({ id: u.id, body: { suspended: !u.suspended } })}
                          >
                            {u.suspended ? 'Unsuspend' : 'Suspend'}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => mut.mutate({ id: u.id, body: { banned: !u.banned } })}
                          >
                            {u.banned ? 'Unban' : 'Ban'}
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

// ============================================================================
// PAYMENTS (/admin/payments) & SUBSCRIPTIONS (/admin/subscriptions)
// ============================================================================
export function AdminPaymentsAndSubsPage({ mode = 'payments' }: { mode?: 'payments' | 'subscriptions' }) {
  usePageMeta(mode === 'payments' ? 'Payments | PetNest Admin' : 'Subscriptions | PetNest Admin');
  const { data: payData, isLoading: payLoading } = useQuery({
    queryKey: ['admin-payments'],
    queryFn: () => adminApi.getPayments(),
    enabled: mode === 'payments',
  });
  const { data: userData, isLoading: userLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminApi.getUsers(),
    enabled: mode === 'subscriptions',
  });

  if (mode === 'subscriptions') {
    const subs = (userData?.items || []).filter((u) => u.planCode !== 'free_account');
    return (
      <div className="space-y-6">
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Active Plan Subscriptions</h1>
        {userLoading ? <Skeleton className="h-48 w-full" /> : (
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--petnest-border)] bg-[#FAF9F6] text-xs text-[#4F6572]">
                <tr>
                  <th className="px-4 py-3 font-medium">Account</th>
                  <th className="px-4 py-3 font-medium">Plan Code</th>
                  <th className="px-4 py-3 font-medium">Founding Member</th>
                  <th className="px-4 py-3 font-medium">City</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6ECEE]">
                {subs.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium text-[#05384B] whitespace-nowrap">{u.fullName}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[#244251]">{u.planCode}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{u.foundingMember ? <StatusText tone="emerald">Founding</StatusText> : <span className="text-xs text-[#4F6572]">Standard</span>}</td>
                    <td className="px-4 py-3 text-xs text-[#4F6572] whitespace-nowrap">{u.city}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold text-[#05384B]">Platform Payments Ledger</h1>
      {payLoading ? <Skeleton className="h-48 w-full" /> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--petnest-border)] bg-[#FAF9F6] text-xs text-[#4F6572]">
              <tr>
                <th className="px-4 py-3 font-medium">Receipt</th>
                <th className="px-4 py-3 font-medium">Member</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium text-right">Amount</th>
                <th className="px-4 py-3 font-medium text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECEE]">
              {(payData?.items || []).map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono-tabular text-xs text-[#244251] whitespace-nowrap">{p.receiptNumber}</td>
                  <td className="px-4 py-3 font-medium text-[#05384B] whitespace-nowrap">{p.userName}</td>
                  <td className="px-4 py-3 text-xs text-[#4F6572]">{p.description}</td>
                  <td className="px-4 py-3 font-mono-tabular font-semibold text-[#05384B] text-right whitespace-nowrap">{formatUsd(p.amountUsd, '$0')}</td>
                  <td className="px-4 py-3 font-mono-tabular text-xs text-right text-[#4F6572] whitespace-nowrap">{formatDateShort(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

// ============================================================================
// PLANS (/admin/plans) & PROMOS (/admin/promos)
// ============================================================================
export function AdminPlansPage() {
  usePageMeta('Configure Plans & Pricing | PetNest Admin');
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admin-plans'], queryFn: () => adminApi.getPlans() });
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  const mut = useMutation({
    mutationFn: ({ code, body }: { code: string; body: Record<string, unknown> }) => adminApi.updatePlan(code, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-plans'] });
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      toast.success('Plan configuration updated live.');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Plans & Pricing Configuration</h1>
        <p className="text-sm text-[#4F6572]">Changes saved here immediately update the public /pricing page.</p>
      </div>
      {isLoading ? <Skeleton className="h-48 w-full" /> : (
        <div className="space-y-3">
          {(data?.items || []).map((p) => (
            <Card key={p.code} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-[#05384B]">{p.name} <span className="font-mono-tabular text-xs text-[#4F6572]">({p.code})</span></p>
                <p className="text-xs text-[#4F6572]">{p.billingLabel} · {p.validityNote}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="w-24">
                  <Input
                    type="number"
                    aria-label={`${p.name} price in USD`}
                    className="h-9 min-h-[36px] font-mono-tabular text-xs"
                    defaultValue={p.priceUsd}
                    onChange={(e) => setPriceDrafts({ ...priceDrafts, [p.code]: e.target.value })}
                  />
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => mut.mutate({ code: p.code, body: { mvpAvailable: !p.mvpAvailable } })}
                >
                  {p.mvpAvailable ? 'MVP: Live' : 'MVP: Waitlist'}
                </Button>
                <Button
                  size="sm"
                  onClick={() => mut.mutate({ code: p.code, body: { priceUsd: Number(priceDrafts[p.code] ?? p.priceUsd) } })}
                >
                  Save price
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminPromosPage() {
  usePageMeta('Promotions & Founding Offer | PetNest Admin');
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['admin-promos'], queryFn: () => adminApi.getPromos() });
  const [form, setForm] = useState({ code: '', description: '', discountPercent: 100, monthsFree: 3, maxUses: 100 });

  const createMut = useMutation({
    mutationFn: () => adminApi.createPromo(form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-promos'] });
      toast.success('Promo code created.');
      setForm({ code: '', description: '', discountPercent: 100, monthsFree: 3, maxUses: 100 });
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold text-[#05384B]">Promos & Founding Member Campaigns</h1>
      <Card className="p-5">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <FormField label="Promo code"><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="HARARE2026" required /></FormField>
          <FormField label="Description"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Campaign summary" required /></FormField>
          <FormField label="Months free"><Input type="number" value={form.monthsFree} onChange={(e) => setForm({ ...form, monthsFree: Number(e.target.value) })} /></FormField>
          <Button type="submit" variant="brand" disabled={createMut.isPending}>Create promo</Button>
        </form>
      </Card>
      <div className="space-y-3">
        {(data?.items || []).map((p) => (
          <Card key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono-tabular font-semibold text-[#05384B]">{p.code}</p>
              <p className="text-xs text-[#4F6572]">{p.description}</p>
            </div>
            <span className="font-mono-tabular text-xs font-medium text-[#157347]">{p.usedCount} / {p.maxUses} used</span>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// CMS CONTENT (/admin/content) & CATALOGUES (/admin/catalogues)
// ============================================================================
export function AdminContentPage() {
  usePageMeta('CMS & Legal Documents | PetNest Admin');
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['admin-content'], queryFn: () => adminApi.getContent() });
  const [selectedSlug, setSelectedSlug] = useState('terms');

  const activePage = data?.items.find((p) => p.slug === selectedSlug) || data?.items[0];
  const [bodyDraft, setBodyDraft] = useState('');
  const [approval, setApproval] = useState<'pending_petnest_legal_signoff' | 'approved'>('pending_petnest_legal_signoff');

  const saveMut = useMutation({
    mutationFn: () =>
      adminApi.updateContent(activePage!.slug, {
        approvalStatus: approval,
        sections: activePage!.sections.map((s, idx) => (idx === 0 && bodyDraft ? { ...s, body: bodyDraft } : s)),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-content'] });
      toast.success('CMS document saved.');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Editable Legal & Policy CMS</h1>
        <p className="text-sm text-[#4F6572]">Update official PetNest legal wording and toggle PetNest legal sign-off status.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(data?.items || []).map((p) => (
          <Button
            key={p.slug}
            size="sm"
            variant={activePage?.slug === p.slug ? 'navy' : 'outline'}
            onClick={() => {
              setSelectedSlug(p.slug);
              setBodyDraft(p.sections[0]?.body || '');
              setApproval(p.approvalStatus);
            }}
          >
            {p.title}
          </Button>
        ))}
      </div>
      {activePage && (
        <Card className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">{activePage.title}</h2>
            <div className="w-full sm:w-64 shrink-0">
              <Select
                aria-label="Legal approval status"
                className="h-9 min-h-[36px] text-xs"
                value={approval}
                onChange={(e) => setApproval(e.target.value as any)}
              >
                <option value="pending_petnest_legal_signoff">Awaiting PetNest Legal Sign-off</option>
                <option value="approved">Approved by PetNest Legal</option>
              </Select>
            </div>
          </div>
          <FormField label={`Section 1: ${activePage.sections[0]?.heading || 'Primary clause'}`}>
            <Textarea
              rows={6}
              value={bodyDraft || activePage.sections[0]?.body || ''}
              onChange={(e) => setBodyDraft(e.target.value)}
            />
          </FormField>
          <Button variant="brand" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>Publish CMS update</Button>
        </Card>
      )}
    </div>
  );
}

export function AdminCataloguesPage() {
  usePageMeta('Species, Breeds & Age Rules | PetNest Admin');
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['admin-catalogues'], queryFn: () => adminApi.getCatalogues() });
  const [ageDraft, setAgeDraft] = useState<Record<string, number>>({});
  const [breedsDraft, setBreedsDraft] = useState<Record<string, string>>({});

  const mut = useMutation({
    mutationFn: ({ id, minAge, breeds }: { id: string; minAge: number; breeds: string[] }) =>
      adminApi.updateSpecies(id, { minAgeWeeksForSaleAdoption: minAge, breeds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-catalogues'] });
      queryClient.invalidateQueries({ queryKey: ['catalogues'] });
      toast.success('Species catalogue & minimum age updated.');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Species, Breeds & Minimum Listing Ages</h1>
        <p className="text-sm text-[#4F6572]">Changes enforce minimum age validation immediately in the Listing Wizard and API.</p>
      </div>
      <div className="space-y-4">
        {(data?.species || []).map((sp) => (
          <Card key={sp.id} className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-[#05384B]">{sp.name}</h2>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs text-[#4F6572] whitespace-nowrap">Min age (weeks):</span>
                <div className="w-20">
                  <Input
                    type="number"
                    min="4"
                    aria-label={`${sp.name} minimum age in weeks`}
                    className="h-9 min-h-[36px] font-mono-tabular text-xs"
                    defaultValue={sp.minAgeWeeksForSaleAdoption}
                    onChange={(e) => setAgeDraft({ ...ageDraft, [sp.id]: Number(e.target.value) })}
                  />
                </div>
              </div>
            </div>
            <FormField label="Configured breeds (comma-separated)">
              <Textarea
                rows={2}
                defaultValue={sp.breeds.join(', ')}
                onChange={(e) => setBreedsDraft({ ...breedsDraft, [sp.id]: e.target.value })}
              />
            </FormField>
            <Button
              size="sm"
              onClick={() =>
                mut.mutate({
                  id: sp.id,
                  minAge: ageDraft[sp.id] ?? sp.minAgeWeeksForSaleAdoption,
                  breeds: (breedsDraft[sp.id] ?? sp.breeds.join(', '))
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
            >
              Save {sp.name} rules
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// NOTIFICATION TEMPLATES (/admin/notifications), SETTINGS (/admin/settings), AUDIT (/admin/audit)
// ============================================================================
export function AdminNotificationsPage() {
  usePageMeta('Notification Templates | PetNest Admin');
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['admin-notifs'], queryFn: () => adminApi.getNotificationTemplates() });
  const mut = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => adminApi.updateNotificationTemplate(id, { enabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-notifs'] });
      toast.success('Notification template updated.');
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold text-[#05384B]">Notification Templates</h1>
      <div className="space-y-3">
        {(data?.items || []).map((t: any) => (
          <Card key={t.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-[#05384B]">{t.name} <span className="text-xs uppercase text-[#4F6572]">({t.channel})</span></p>
              <p className="text-xs text-[#4F6572] mt-0.5">{t.body}</p>
            </div>
            <Button size="sm" variant={t.enabled ? 'subtle' : 'outline'} onClick={() => mut.mutate({ id: t.id, enabled: !t.enabled })}>
              {t.enabled ? 'Enabled' : 'Disabled'}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  usePageMeta('Platform Settings | PetNest Admin');
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['admin-settings'], queryFn: () => adminApi.getSettings() });
  const [draft, setDraft] = useState<any>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const { data: paynowCfg } = useQuery({
    queryKey: ['paynow-config'],
    queryFn: () => paynowApi.getConfig(),
  });

  const s = draft || data?.settings;
  const mut = useMutation({
    mutationFn: () => adminApi.updateSettings(s),
    onSuccess: (res) => {
      setDraft(res.settings);
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      toast.success('Platform settings saved and audited.');
    },
    onError: (e: any) => toast.error(e.message || 'Could not save settings.'),
  });

  const pwMut = useMutation({
    mutationFn: () => adminApi.changeAdminPassword({ currentPassword, newPassword }),
    onSuccess: (res) => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success(res.message);
    },
    onError: (e: any) => toast.error(e.message || 'Could not update administrator password.'),
  });

  if (!s) return <Skeleton className="h-48 w-full" />;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Platform Settings</h1>
        <p className="mt-1 text-sm text-[#4F6572]">
          Configure marketplace governance, public contact channels, and non-secret messaging and payment defaults.
        </p>
      </div>

      <Card className="p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#05384B]">Moderation &amp; Listing Governance</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField label="Listing expiry (days)">
            <Input type="number" min={7} max={365} value={s.listingExpiryDays} onChange={(e) => setDraft({ ...s, listingExpiryDays: Number(e.target.value) })} />
          </FormField>
          <FormField label="Renewal grace period (days)">
            <Input type="number" min={1} max={60} value={s.gracePeriodDays} onChange={(e) => setDraft({ ...s, gracePeriodDays: Number(e.target.value) })} />
          </FormField>
          <FormField label="Welfare SLA target (hours)">
            <Input type="number" min={1} max={72} value={s.welfareSlaHours} onChange={(e) => setDraft({ ...s, welfareSlaHours: Number(e.target.value) })} />
          </FormField>
        </div>
        <label className="flex items-center justify-between gap-4 py-2 border-t border-[#E6ECEE] text-sm text-[#0B2532] cursor-pointer">
          <span>Enable trusted-account auto-publishing</span>
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#EA580C] shrink-0"
            checked={s.trustedAutoPublishEnabled}
            onChange={(e) => setDraft({ ...s, trustedAutoPublishEnabled: e.target.checked })}
          />
        </label>
        <label className="flex items-center justify-between gap-4 py-2 border-t border-[#E6ECEE] text-sm text-[#0B2532] cursor-pointer">
          <span>Block listing submission when required health disclosures are missing</span>
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#EA580C] shrink-0"
            checked={s.requireHealthInfoBeforeSubmit}
            onChange={(e) => setDraft({ ...s, requireHealthInfoBeforeSubmit: e.target.checked })}
          />
        </label>
      </Card>

      <Card className="p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#05384B]">Channels, Sender Identity &amp; Payment Defaults</h2>
          <p className="mt-0.5 text-xs text-[#4F6572]">
            Non-secret sender labels and provider preferences are saved here. Private gateway and SMS/SMTP secrets stay exclusively on the server via environment secrets.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Support email">
            <Input type="email" value={s.supportEmail || ''} onChange={(e) => setDraft({ ...s, supportEmail: e.target.value })} />
          </FormField>
          <FormField label="Support WhatsApp (+263)">
            <Input value={s.supportWhatsapp || ''} onChange={(e) => setDraft({ ...s, supportWhatsapp: e.target.value })} />
          </FormField>
          <FormField label="Outbound email sender name">
            <Input value={s.emailFromName || ''} onChange={(e) => setDraft({ ...s, emailFromName: e.target.value })} />
          </FormField>
          <FormField label="Outbound email sender address">
            <Input type="email" value={s.emailFromAddress || ''} onChange={(e) => setDraft({ ...s, emailFromAddress: e.target.value })} />
          </FormField>
          <FormField label="SMS sender ID (alphanumeric)">
            <Input maxLength={15} value={s.smsSenderId || ''} onChange={(e) => setDraft({ ...s, smsSenderId: e.target.value })} />
          </FormField>
          <FormField label="Default marketplace currency">
            <Select value={s.defaultCurrency || 'USD'} onChange={(e) => setDraft({ ...s, defaultCurrency: e.target.value })}>
              <option value="USD">USD ($)</option>
              <option value="ZWG">ZiG (ZWG)</option>
            </Select>
          </FormField>
          <FormField label="Payment gateway provider">
            <Select value={s.paymentProvider || 'paynow_zw'} onChange={(e) => setDraft({ ...s, paymentProvider: e.target.value })}>
              <option value="paynow_zw">Paynow Zimbabwe</option>
              <option value="ecocash_direct">EcoCash Merchant</option>
              <option value="stripe">Stripe International</option>
            </Select>
          </FormField>
          <FormField label="Payment processing mode">
            <Select value={s.paymentMode || 'sandbox'} onChange={(e) => setDraft({ ...s, paymentMode: e.target.value })}>
              <option value="sandbox">Sandbox / Launch Testing</option>
              <option value="live">Live Production</option>
            </Select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Merchant display name (receipts)">
              <Input value={s.merchantDisplayName || ''} onChange={(e) => setDraft({ ...s, merchantDisplayName: e.target.value })} />
            </FormField>
          </div>
        </div>
        <div className="rounded-xl border border-[#BCE0EC] bg-[#EAF4F7]/60 p-4 space-y-2 text-xs text-[#244251]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-sm text-[#05384B]">Paynow Zimbabwe SDK Connection</p>
            <StatusText tone={paynowCfg?.configured ? 'emerald' : 'amber'}>
              {paynowCfg?.configured ? 'Merchant Keys Configured' : 'Awaiting Server Secrets'}
            </StatusText>
          </div>
          <p className="leading-relaxed">
            Powered by the official <code className="font-mono-tabular">paynow</code> Node.js SDK supporting{' '}
            <strong>EcoCash Express</strong>, <strong>OneMoney Express</strong>, <strong>InnBucks</strong>, and{' '}
            <strong>Paynow Web Checkout</strong> with SHA-512 webhook verification at{' '}
            <code className="font-mono-tabular">/api/paynow/result</code>.
          </p>
          {!paynowCfg?.configured && (
            <p className="text-[#7C2D12] leading-relaxed">
              To process real Paynow transactions, add <code className="font-mono-tabular">PAYNOW_INTEGRATION_ID</code>{' '}
              and <code className="font-mono-tabular">PAYNOW_INTEGRATION_KEY</code> (plus optional{' '}
              <code className="font-mono-tabular">PAYNOW_AUTH_EMAIL</code> for Paynow Test Mode) in your environment{' '}
              <strong>Settings &rarr; Secrets</strong>. Private merchant keys are never stored in the browser or database.
            </p>
          )}
        </div>
        <Button variant="brand" onClick={() => mut.mutate()} disabled={mut.isPending}>
          {mut.isPending ? 'Saving...' : 'Save platform settings'}
        </Button>
      </Card>

      <Card className="p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#05384B]">Administrator Password</h2>
          <p className="mt-0.5 text-xs text-[#4F6572]">
            Rotate the administrator password claimed at /admin. If an environment passcode is configured in Settings &rarr; Secrets, update it there instead.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField label="Current password">
            <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </FormField>
          <FormField label="New password (min 8 chars)">
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </FormField>
          <FormField label="Confirm new password">
            <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </FormField>
        </div>
        <Button
          variant="outline"
          disabled={pwMut.isPending || !currentPassword || newPassword.length < 8 || newPassword !== confirmPassword}
          onClick={() => pwMut.mutate()}
        >
          {pwMut.isPending ? 'Updating...' : 'Update administrator password'}
        </Button>
      </Card>
    </div>
  );
}

export function AdminAuditPage() {
  usePageMeta('Audit Trail | PetNest Admin');
  const { data, isLoading } = useQuery({ queryKey: ['admin-audit'], queryFn: () => adminApi.getAuditLogs() });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold text-[#05384B]">Moderation & Configuration Audit Log</h1>
      {isLoading ? <Skeleton className="h-48 w-full" /> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--petnest-border)] bg-[#FAF9F6] text-xs text-[#4F6572]">
              <tr>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Before</th>
                <th className="px-4 py-3 font-medium">After</th>
                <th className="px-4 py-3 font-medium text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECEE]">
              {(data?.items || []).map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-mono-tabular text-xs font-medium text-[#05384B] whitespace-nowrap">{a.action} ({a.entityId})</td>
                  <td className="px-4 py-3 text-xs text-[#244251] whitespace-nowrap">{a.actorName}</td>
                  <td className="px-4 py-3 text-xs text-[#4F6572]">{a.beforeSummary || '—'}</td>
                  <td className="px-4 py-3 text-xs text-[#157347]">{a.afterSummary || '—'}</td>
                  <td className="px-4 py-3 font-mono-tabular text-xs text-right text-[#4F6572] whitespace-nowrap">{formatDateShort(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
