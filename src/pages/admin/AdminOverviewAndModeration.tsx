import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
  StatusText,
} from '@/src/components/ui/primitives';
import { adminApi } from '@/src/lib/api';
import { formatDateShort, formatListingStatus, formatPurposeLabel, usePageMeta } from '@/src/lib/utils';

const REASON_TEMPLATES = [
  'Approved — health disclosures and minimum age verified.',
  'Request changes — please add veterinary clinic name to vaccination timeline.',
  'Request changes — remove street address or phone number from description.',
  'Rejected — animal does not meet minimum 8-week age welfare rule.',
  'Rejected — suspected stock or unverified third-party photographs.',
];

// ============================================================================
// ADMIN OVERVIEW (/admin)
// ============================================================================
export function AdminOverviewPage() {
  usePageMeta('Admin Overview | PetNest Moderation');
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => adminApi.getOverview(),
  });

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (error || !data) return <ErrorState message={(error as Error)?.message || 'Unable to load admin overview.'} onRetry={() => refetch()} />;

  const kpis = [
    { label: 'Total Users', value: data.kpis.newUsers, link: '/admin/users' },
    { label: 'Live Listings', value: data.kpis.liveListings, link: '/admin/listings' },
    { label: 'Pending Reviews', value: data.kpis.pendingReviews, link: '/admin/moderation' },
    { label: 'Open Reports', value: data.kpis.openReports, link: '/admin/reports' },
    { label: 'Active Subscribers', value: data.kpis.activeSubscribers, link: '/admin/subscriptions' },
    { label: 'Monthly Recurring Revenue', value: `$${data.kpis.mrrUsd}`, link: '/admin/payments' },
    { label: 'Adoptions & Sales (Month)', value: data.kpis.adoptionsAndSalesMonth, link: '/admin/listings' },
    { label: 'Welfare SLA Met (<4h)', value: `${data.kpis.welfareSlaMetPercent}% (${data.kpis.welfareAvgHours}h avg)`, link: '/admin/reports' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Operations & Welfare Overview</h1>
        <p className="text-sm text-[#4F6572]">Live marketplace health, moderation queues, and welfare response SLAs.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Link key={k.label} to={k.link}>
            <Card className="p-4 hover:border-[#EA580C] transition-colors">
              <p className="text-xs text-[#4F6572]">{k.label}</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#05384B]">{k.value}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-6">
          <h2 className="font-display text-lg font-semibold text-[#05384B]">Growth & Listings Trend</h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#4F6572' }} />
                <YAxis tick={{ fontSize: 12, fill: '#4F6572' }} />
                <RechartsTooltip
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#DCE4E8',
                    fontSize: '12px',
                    color: '#05384B',
                  }}
                />
                <Bar dataKey="users" name="Users" fill="#05384B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="listings" name="Listings" fill="#EA580C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-[#05384B]">Recent Audit Activity</h2>
            <Link to="/admin/audit" className="text-xs font-medium text-[#0A5C75] hover:text-[#EA580C] hover:underline">Full trail</Link>
          </div>
          <div className="space-y-3">
            {data.recentActivity.map((a) => (
              <div key={a.id} className="border-b border-[#E6ECEE] pb-2.5 last:border-0 text-xs">
                <p className="font-semibold text-[#05384B]">{a.action} · {a.entityType}/{a.entityId}</p>
                {a.afterSummary && <p className="text-[#4F6572] mt-0.5">{a.afterSummary}</p>}
                <p className="text-[#6B818E] mt-0.5">{a.actorName} · {formatDateShort(a.createdAt)}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

// ============================================================================
// LISTING MODERATION QUEUE (/admin/moderation) & ALL LISTINGS (/admin/listings)
// ============================================================================
export function AdminModerationPage({ showAll = false }: { showAll?: boolean }) {
  usePageMeta(showAll ? 'All Listings | PetNest Admin' : 'Moderation Queue | PetNest Admin');
  const queryClient = useQueryClient();
  const [reasonById, setReasonById] = useState<Record<string, string>>({});

  const { data, isLoading } = useQuery({
    queryKey: ['admin-moderation'],
    queryFn: () => adminApi.getModeration(),
  });

  const reviewMut = useMutation({
    mutationFn: ({ id, decision, reason }: { id: string; decision: 'approve' | 'reject' | 'request_changes'; reason?: string }) =>
      adminApi.reviewListing(id, { decision, reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-moderation'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      toast.success('Listing moderation decision recorded in audit log.');
    },
  });

  const list = showAll ? data?.allListings || [] : data?.queue || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">
          {showAll ? 'All Marketplace Listings' : 'Listing Moderation Queue'}
        </h1>
        <p className="text-sm text-[#4F6572]">
          Review minimum age, vaccination records, suburb-only privacy, and photo authenticity.
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : list.length === 0 ? (
        <EmptyState title="Moderation queue is clear" description="All pending listings have been reviewed." />
      ) : (
        <div className="space-y-4">
          {list.map((l) => {
            const st = formatListingStatus(l.status);
            return (
              <Card key={l.id} className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <StatusText tone={st.tone}>{st.label}</StatusText>
                      <span className="text-[#4F6572]">{formatPurposeLabel(l.purpose)}</span>
                      <span className="inline-flex items-center gap-1 text-[#B45309]">
                        <Clock className="h-3.5 w-3.5 shrink-0" /> Submitted {formatDateShort(l.createdAt)}
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-xl font-semibold text-[#05384B]">
                      {l.name} — {l.breed} ({l.ageWeeks} weeks)
                    </h2>
                    <p className="text-xs text-[#4F6572]">
                      Lister: {l.ownerName} · {l.suburb}, {l.city} · Health: {l.health.knownConditions}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/pets/${l.slug}`}>Inspect listing</Link>
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center pt-3 border-t border-[#E6ECEE]">
                  <div className="md:col-span-5">
                    <Select
                      aria-label="Reason template"
                      className="h-9 min-h-[36px] text-xs"
                      value=""
                      onChange={(e) => {
                        if (e.target.value) setReasonById({ ...reasonById, [l.id]: e.target.value });
                      }}
                    >
                      <option value="">Insert reason template...</option>
                      {REASON_TEMPLATES.map((tpl) => (
                        <option key={tpl} value={tpl}>{tpl}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="md:col-span-4">
                    <Input
                      className="h-9 min-h-[36px] text-xs"
                      value={reasonById[l.id] || ''}
                      onChange={(e) => setReasonById({ ...reasonById, [l.id]: e.target.value })}
                      placeholder="Custom moderation note..."
                    />
                  </div>
                  <div className="md:col-span-3 flex flex-wrap gap-1.5 md:justify-end">
                    <Button size="sm" variant="primary" onClick={() => reviewMut.mutate({ id: l.id, decision: 'approve', reason: reasonById[l.id] })}>
                      Approve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => reviewMut.mutate({ id: l.id, decision: 'request_changes', reason: reasonById[l.id] })}>
                      Changes
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => reviewMut.mutate({ id: l.id, decision: 'reject', reason: reasonById[l.id] })}>
                      Reject
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// VERIFICATIONS QUEUE (/admin/verifications)
// ============================================================================
export function AdminVerificationsPage() {
  usePageMeta('Verification Review | PetNest Admin');
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});

  const { data, isLoading } = useQuery({
    queryKey: ['admin-verifications'],
    queryFn: () => adminApi.getVerifications(),
  });

  const mut = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'verified' | 'rejected' }) =>
      adminApi.reviewVerification(id, { decision, reviewNotes: notes[id] }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-verifications'] });
      toast.success('Verification updated and audited.');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Verification Documents</h1>
        <p className="text-sm text-[#4F6572]">Private vault references only — identity and kennel files are never exposed via public URLs.</p>
      </div>
      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <div className="space-y-4">
          {(data?.items || []).map((v) => (
            <Card key={v.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-[#05384B]">{v.userName} ({v.userEmail})</p>
                  <p className="text-xs text-[#4F6572]">
                    Type: {v.type} · Document: {v.documentType} · Vault Ref: <span className="font-mono-tabular">{v.documentReferenceId}</span>
                  </p>
                </div>
                <StatusText tone={v.status === 'verified' ? 'emerald' : v.status === 'rejected' ? 'crimson' : 'amber'}>
                  {v.status}
                </StatusText>
              </div>
              {v.notes && <p className="text-xs text-[#244251]">Applicant notes: {v.notes}</p>}
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#E6ECEE]">
                <div className="flex-1 min-w-0">
                  <Input
                    className="h-9 min-h-[36px] text-xs"
                    value={notes[v.id] || ''}
                    onChange={(e) => setNotes({ ...notes, [v.id]: e.target.value })}
                    placeholder="Reviewer verification notes..."
                  />
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button size="sm" variant="primary" onClick={() => mut.mutate({ id: v.id, decision: 'verified' })}>
                    Approve badge
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => mut.mutate({ id: v.id, decision: 'rejected' })}>
                    Reject
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// REPORTS & WELFARE (/admin/reports) & MESSAGE FLAGS (/admin/messages)
// ============================================================================
export function AdminReportsPage() {
  usePageMeta('Reports & Welfare SLA | PetNest Admin');
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admin-reports'], queryFn: () => adminApi.getReports() });

  const mut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => adminApi.updateReport(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reports'] });
      toast.success('Report updated.');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Reports, Welfare & Overdue Alerts</h1>
        <p className="text-sm text-[#4F6572]">Prioritise welfare incidents, deposit scams, and overdue Temporary Care returns.</p>
      </div>
      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <div className="space-y-4">
          {(data?.items || []).map((r) => (
            <Card key={r.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldAlert className={r.priority === 'urgent' || r.priority === 'high' ? 'h-4 w-4 text-[#B91C1C] shrink-0' : 'h-4 w-4 text-[#B45309] shrink-0'} />
                    <span className="font-semibold text-sm text-[#05384B]">{r.targetLabel}</span>
                    <StatusText tone={r.priority === 'urgent' || r.priority === 'high' ? 'crimson' : 'amber'}>
                      {r.priority}
                    </StatusText>
                  </div>
                  <p className="text-xs text-[#4F6572] mt-1">
                    Category: {r.category.replace('_', ' ')} · Reported by {r.reporterName} on {formatDateShort(r.createdAt)}
                  </p>
                </div>
                <StatusText tone={r.status === 'resolved' ? 'emerald' : 'navy'}>{r.status}</StatusText>
              </div>
              <p className="text-sm text-[#244251]">{r.details}</p>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E6ECEE]">
                {(['investigating', 'resolved', 'dismissed'] as const).map((st) => (
                  <Button key={st} size="sm" variant={st === 'resolved' ? 'primary' : 'outline'} onClick={() => mut.mutate({ id: r.id, body: { status: st } })}>
                    Mark {st}
                  </Button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminMessagesPage() {
  usePageMeta('Message Moderation | PetNest Admin');
  const { data, isLoading } = useQuery({ queryKey: ['admin-messages'], queryFn: () => adminApi.getMessages() });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold text-[#05384B]">Message Safety Audit</h1>
      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--petnest-border)] bg-[#FAF9F6] text-xs text-[#4F6572]">
              <tr>
                <th className="px-4 py-3 font-medium">Sender</th>
                <th className="px-4 py-3 font-medium">Listing</th>
                <th className="px-4 py-3 font-medium">Message excerpt</th>
                <th className="px-4 py-3 font-medium text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECEE]">
              {(data?.items || []).map((m: any) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-medium text-[#05384B] whitespace-nowrap">{m.senderName}</td>
                  <td className="px-4 py-3 text-xs text-[#4F6572] whitespace-nowrap">{m.listingName || 'Direct'}</td>
                  <td className="px-4 py-3 text-xs text-[#244251] max-w-md truncate">{m.body}</td>
                  <td className="px-4 py-3 font-mono-tabular text-xs text-right text-[#4F6572] whitespace-nowrap">{formatDateShort(m.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
