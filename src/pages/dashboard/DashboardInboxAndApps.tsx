import React, { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  CheckCheck,
  Download,
  Flag,
  Image as ImageIcon,
  Phone,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { SafetyBanner } from '@/src/components/marketplace/MarketplaceCards';
import {
  Button,
  Card,
  EmptyState,
  FormField,
  ImageWithFallback,
  Input,
  Select,
  Skeleton,
  StatusText,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/src/components/ui/primitives';
import { dashboardApi, marketplaceApi } from '@/src/lib/api';
import { cn, formatDateShort, usePageMeta } from '@/src/lib/utils';
import { useAppStore } from '@/src/store/useAppStore';
import type { ApplicationStatus, EnquiryStage } from '@/src/types/petnest';

const STAGES: { value: EnquiryStage; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'replied', label: 'Replied' },
  { value: 'viewing_booked', label: 'Viewing booked' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'closed', label: 'Closed' },
];

// ============================================================================
// INBOX (/dashboard/inbox & /dashboard/inbox/:threadId)
// ============================================================================
export function DashboardInboxPage() {
  usePageMeta('Inbox & Messaging | PetNest');
  const { threadId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [reply, setReply] = useState('');
  const [photoAttach, setPhotoAttach] = useState<string | undefined>();
  const [notesDraft, setNotesDraft] = useState('');

  const { data: inboxData, isLoading } = useQuery({
    queryKey: ['inbox'],
    queryFn: () => dashboardApi.getInbox(),
  });

  const activeThreadId = threadId || inboxData?.threads[0]?.id;

  const { data: activeThreadData } = useQuery({
    queryKey: ['inbox-thread', activeThreadId],
    queryFn: () => dashboardApi.getThread(activeThreadId!),
    enabled: Boolean(activeThreadId),
  });

  const activeThread = activeThreadData?.thread;

  const sendMut = useMutation({
    mutationFn: () => dashboardApi.sendMessage(activeThread!.id, { body: reply, photoUrl: photoAttach }),
    onSuccess: () => {
      setReply('');
      setPhotoAttach(undefined);
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
      queryClient.invalidateQueries({ queryKey: ['inbox-thread', activeThread?.id] });
    },
    onError: (err: any) => toast.error(err?.message || 'Could not send message.'),
  });

  const statusMut = useMutation({
    mutationFn: (payload: { enquiryStage?: string; privateNotes?: string; contactRevealed?: boolean }) =>
      dashboardApi.updateThreadStatus(activeThread!.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
      queryClient.invalidateQueries({ queryKey: ['inbox-thread', activeThread?.id] });
      toast.success('Enquiry details updated.');
    },
  });

  const blockMut = useMutation({
    mutationFn: () => dashboardApi.blockThread(activeThread!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inbox-thread', activeThread?.id] });
      toast.success('Conversation blocked.');
    },
  });

  const reportThread = async () => {
    if (!activeThread) return;
    await marketplaceApi.submitReport({
      targetType: 'message',
      targetId: activeThread.id,
      targetLabel: `Conversation with ${activeThread.otherPartyName}`,
      category: 'scam_deposit',
      details: 'Flagged from PetNest Inbox for moderator safety review.',
    });
    toast.success('Conversation flagged for Trust & Safety review.');
  };

  const handlePhotoFile = (file?: File) => {
    if (!file || !file.type.startsWith('image/') || file.size > 1_800_000) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoAttach(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-semibold text-[#05384B]">Inbox</h1>
      <SafetyBanner />

      {isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : !inboxData || inboxData.threads.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="Message a breeder, shelter, or pet owner from any listing to start a safe conversation."
          action={<Button asChild variant="brand"><Link to="/pets">Explore pets</Link></Button>}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Thread List */}
          <Card className="lg:col-span-4 divide-y divide-[#E6ECEE] overflow-hidden">
            {inboxData.threads.map((t) => {
              const selected = t.id === activeThreadId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => navigate(`/dashboard/inbox/${t.id}`)}
                  className={cn(
                    'w-full text-left p-4 transition-colors cursor-pointer flex items-start gap-3',
                    selected ? 'bg-[#EAF4F7]/80' : 'hover:bg-[#FAF9F6]'
                  )}
                >
                  {t.listingPhoto && (
                    <div className="h-11 w-11 rounded-lg overflow-hidden shrink-0 bg-[#F1F4F5]">
                      <ImageWithFallback src={t.listingPhoto} alt={t.listingName || ''} className="h-full w-full" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[#05384B] truncate">{t.otherPartyName}</span>
                      {t.unreadCount > 0 && (
                        <span className="rounded-full bg-[#EA580C] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-white shrink-0">
                          {t.unreadCount}
                        </span>
                      )}
                    </div>
                    {t.listingName && <p className="text-xs text-[#0A5C75] truncate">{t.listingName}</p>}
                    <p className="text-xs text-[#4F6572] truncate mt-0.5">{t.lastMessagePreview}</p>
                  </div>
                </button>
              );
            })}
          </Card>

          {/* Active Conversation */}
          {activeThread && (
            <Card className="lg:col-span-8 flex flex-col overflow-hidden">
              {/* Header + Listing Context */}
              <div className="border-b border-[var(--petnest-border)] p-4 flex flex-wrap items-center justify-between gap-3 bg-[#FAF9F6]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold text-base text-[#05384B] truncate">{activeThread.otherPartyName}</h2>
                    {activeThread.otherPartyVerified && <ShieldCheck className="h-4 w-4 text-[#157347] shrink-0" />}
                  </div>
                  {activeThread.listingSlug && (
                    <Link to={`/pets/${activeThread.listingSlug}`} className="text-xs text-[#0A5C75] hover:text-[#EA580C] hover:underline">
                      Listing: {activeThread.listingName}
                    </Link>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-36">
                    <Select
                      aria-label="Enquiry stage"
                      className="h-9 min-h-[36px] text-xs"
                      value={activeThread.enquiryStage}
                      onChange={(e) => statusMut.mutate({ enquiryStage: e.target.value })}
                    >
                      {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </Select>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => statusMut.mutate({ contactRevealed: !activeThread.contactRevealed })}
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {activeThread.contactRevealed && activeThread.otherPartyPhone ? activeThread.otherPartyPhone : 'Reveal contact'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={reportThread} aria-label="Report conversation">
                    <Flag className="h-4 w-4 text-[#C84A08]" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => blockMut.mutate()} aria-label="Block conversation">
                    <Ban className="h-4 w-4 text-[#B91C1C]" />
                  </Button>
                </div>
              </div>

              {/* Message History */}
              <div className="p-4 space-y-3 max-h-[420px] overflow-y-auto bg-white">
                {activeThread.messages.map((m) => {
                  const mine = m.senderId === user?.id;
                  return (
                    <div key={m.id} className={cn('flex flex-col max-w-[82%]', mine ? 'ml-auto items-end' : 'items-start')}>
                      <div
                        className={cn(
                          'rounded-xl px-4 py-2.5 text-sm leading-relaxed',
                          mine ? 'bg-[#05384B] text-white' : 'bg-[#F1F4F5] text-[#0B2532]'
                        )}
                      >
                        {m.photoUrl && (
                          <div className="mb-2 max-w-[220px] overflow-hidden rounded-lg">
                            <ImageWithFallback src={m.photoUrl} alt="Attachment" className="w-full h-auto" />
                          </div>
                        )}
                        <p>{m.body}</p>
                      </div>
                      <span className="mt-1 inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#6B818E]">
                        {formatDateShort(m.createdAt)}
                        {mine && m.readAt && <CheckCheck className="h-3 w-3 text-[#157347]" />}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Private Lister Notes */}
              {activeThread.listerId === user?.id && (
                <div className="border-t border-[#E6ECEE] bg-[#FAF9F6] px-4 py-3 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                  <div className="flex-1 min-w-0">
                    <Input
                      value={notesDraft || activeThread.privateNotes}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Private lister notes (only visible to you)..."
                      className="h-9 min-h-[36px] text-xs"
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => statusMut.mutate({ privateNotes: notesDraft })}
                  >
                    Save note
                  </Button>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (reply.trim()) sendMut.mutate();
                }}
                className="border-t border-[var(--petnest-border)] p-3.5 flex items-center gap-2 bg-white"
              >
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoFile(e.target.files?.[0])}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Attach photo"
                  onClick={() => photoInputRef.current?.click()}
                >
                  <ImageIcon className="h-4 w-4" />
                </Button>
                <div className="flex-1 min-w-0">
                  <Input
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder={photoAttach ? 'Photo attached — write a caption...' : 'Write a message...'}
                    disabled={Boolean(activeThread.blockedBy?.length)}
                  />
                </div>
                <Button type="submit" variant="brand" disabled={sendMut.isPending || !reply.trim() || Boolean(activeThread.blockedBy?.length)}>
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </form>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// ENQUIRIES TRACKER (/dashboard/enquiries)
// ============================================================================
export function DashboardEnquiriesPage() {
  usePageMeta('Enquiries Tracker | PetNest');
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['inbox'], queryFn: () => dashboardApi.getInbox() });
  const updateStage = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) => dashboardApi.updateThreadStatus(id, { enquiryStage: stage }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
      toast.success('Enquiry stage updated.');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Enquiry Pipeline</h1>
        <p className="text-sm text-[#4F6572]">Track prospective homes from New enquiry through Viewing Booked and Reserved.</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : !data || data.threads.length === 0 ? (
        <EmptyState title="No enquiries yet" description="Enquiries on your pet listings will appear in this tracker." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--petnest-border)] bg-[#FAF9F6] text-xs text-[#4F6572]">
              <tr>
                <th className="px-4 py-3 font-medium">Member</th>
                <th className="px-4 py-3 font-medium">Listing</th>
                <th className="px-4 py-3 font-medium">Stage</th>
                <th className="px-4 py-3 font-medium">Last Activity</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECEE]">
              {data.threads.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-medium text-[#05384B] whitespace-nowrap">{t.otherPartyName}</td>
                  <td className="px-4 py-3 text-[#4F6572]">{t.listingName || 'General enquiry'}</td>
                  <td className="px-4 py-3">
                    <div className="w-40">
                      <Select
                        aria-label={`Stage for ${t.otherPartyName}`}
                        className="h-9 min-h-[36px] text-xs"
                        value={t.enquiryStage}
                        onChange={(e) => updateStage.mutate({ id: t.id, stage: e.target.value })}
                      >
                        {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </Select>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-xs text-[#4F6572] whitespace-nowrap">{formatDateShort(t.lastMessageAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/dashboard/inbox/${t.id}`}>Open thread</Link>
                    </Button>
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
// ADOPTION APPLICATIONS (/dashboard/applications)
// ============================================================================
export function DashboardApplicationsPage() {
  usePageMeta('Adoption Applications | PetNest');
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['applications'], queryFn: () => dashboardApi.getApplications() });
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  const updateMut = useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: ApplicationStatus; note?: string }) =>
      dashboardApi.updateApplication(id, { status, note }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      toast.success('Application status updated and applicant notified.');
    },
  });

  const downloadAgreement = (petName: string, applicantName: string, shelterName: string) => {
    const content = `PETNEST ZIMBABWE — ADOPTION AGREEMENT SUMMARY\n\nAnimal: ${petName}\nAdopter: ${applicantName}\nShelter / Lister: ${shelterName}\nDate Generated: ${new Date().toISOString().slice(0, 10)}\n\nBoth parties confirm in-person inspection, vaccination booklet handover, and responsible lifetime welfare commitment.`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `petnest-adoption-agreement-${petName.toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#05384B]">Adoption Applications</h1>
        <p className="text-sm text-[#4F6572]">Track applications you submitted and review applicants for your shelter or rehoming listings.</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <Tabs defaultValue="submitted" className="space-y-5">
          <TabsList>
            <TabsTrigger value="submitted">My Submitted ({data?.submitted.length || 0})</TabsTrigger>
            <TabsTrigger value="received">Received for My Pets ({data?.received.length || 0})</TabsTrigger>
          </TabsList>

          <TabsContent value="submitted" className="space-y-4">
            {!data || data.submitted.length === 0 ? (
              <EmptyState title="No applications submitted yet" description="Apply directly on any shelter or rehoming listing to track your home check here." />
            ) : (
              data.submitted.map((a) => (
                <Card key={a.id} className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#4F6572]">Shelter / Lister: {a.listerName}</p>
                      <h2 className="font-display text-xl font-semibold text-[#05384B]">{a.listingName}</h2>
                    </div>
                    <StatusText tone={a.status === 'approved' ? 'emerald' : a.status === 'declined' ? 'crimson' : 'amber'}>
                      {a.status.replace('_', ' ')}
                    </StatusText>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#4F6572] bg-[#FAF9F6] border border-[var(--petnest-border)]/70 rounded-lg p-3.5">
                    <div><strong className="text-[#05384B]">Home:</strong> {a.homeType}</div>
                    <div><strong className="text-[#05384B]">Fencing:</strong> {a.fencingDetails}</div>
                    <div><strong className="text-[#05384B]">Hours alone:</strong> {a.hoursAloneDaily}</div>
                  </div>

                  <div className="space-y-2 border-l border-[var(--petnest-border)] pl-4 ml-1">
                    {a.timeline.map((t, i) => (
                      <div key={i} className="text-xs">
                        <span className="font-semibold text-[#05384B] capitalize">{t.status.replace('_', ' ')}</span>
                        <span className="font-mono-tabular text-[#4F6572]"> · {formatDateShort(t.date)}</span>
                        {t.note && <p className="text-[#4F6572] mt-0.5">{t.note}</p>}
                      </div>
                    ))}
                  </div>

                  {a.agreementReady && (
                    <Button size="sm" variant="subtle" onClick={() => downloadAgreement(a.listingName, a.applicantName, a.listerName)}>
                      <Download className="h-4 w-4" />
                      Download adoption agreement
                    </Button>
                  )}
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="received" className="space-y-4">
            {!data || data.received.length === 0 ? (
              <EmptyState title="No received applications yet" description="Applicants for your adoption or rehoming listings will appear here for screening." />
            ) : (
              data.received.map((a) => (
                <Card key={a.id} className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#0A5C75] font-medium">
                        Applicant: {a.applicantName} · {a.applicantCity} {a.applicantVerified ? '· ID Verified' : ''}
                      </p>
                      <h2 className="font-display text-xl font-semibold text-[#05384B]">For {a.listingName}</h2>
                    </div>
                    <StatusText tone={a.status === 'approved' ? 'emerald' : a.status === 'declined' ? 'crimson' : 'amber'}>
                      {a.status.replace('_', ' ')}
                    </StatusText>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FAF9F6] border border-[var(--petnest-border)]/70 rounded-lg p-3.5">
                    <div><dt className="text-[#4F6572]">Home & Fencing</dt><dd className="text-[#05384B] mt-0.5">{a.homeType} — {a.fencingDetails}</dd></div>
                    <div><dt className="text-[#4F6572]">Household</dt><dd className="text-[#05384B] mt-0.5">Pets: {a.existingPets} · Children: {a.childrenInHome}</dd></div>
                    <div><dt className="text-[#4F6572]">Experience</dt><dd className="text-[#05384B] mt-0.5">{a.petExperience || 'Not provided'}</dd></div>
                    <div><dt className="text-[#4F6572]">Reference</dt><dd className="text-[#05384B] mt-0.5">{a.referenceName} ({a.referencePhone})</dd></div>
                  </dl>

                  <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center pt-2 border-t border-[#E6ECEE]">
                    <div className="flex-1 min-w-0">
                      <Input
                        value={noteById[a.id] || ''}
                        onChange={(e) => setNoteById({ ...noteById, [a.id]: e.target.value })}
                        placeholder="Optional note to applicant (e.g. Home check Thursday 15:00)"
                        className="h-9 min-h-[36px] text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {(['shortlisted', 'home_check', 'approved', 'declined'] as ApplicationStatus[]).map((st) => (
                        <Button
                          key={st}
                          size="sm"
                          variant={st === 'approved' ? 'primary' : st === 'declined' ? 'destructive' : 'outline'}
                          onClick={() => updateMut.mutate({ id: a.id, status: st, note: noteById[a.id] })}
                          className="capitalize"
                        >
                          {st.replace('_', ' ')}
                        </Button>
                      ))}
                    </div>
                  </div>
                </Card>
              ))
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
