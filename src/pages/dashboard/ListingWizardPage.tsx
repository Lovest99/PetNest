import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { SafetyBanner, UploadDropzone } from '@/src/components/marketplace/MarketplaceCards';
import { Button, Card, FormField, Input, Select, StatusText, Textarea } from '@/src/components/ui/primitives';
import { ApiError, dashboardApi, marketplaceApi } from '@/src/lib/api';
import { cn, formatPurposeLabel, isValidVideoLink, usePageMeta } from '@/src/lib/utils';
import type { ListingPurpose, PetSex, PetSize, VaccinationRecord } from '@/src/types/petnest';

const STEPS = [
  '1. Purpose',
  '2. Animal Details',
  '3. Species & Breed',
  '4. Age & Traits',
  '5. Location',
  '6. Temperament',
  '7. Health & Vaccines',
  '8. Fee / Price',
  '9. Photos & Video',
  '10. Preview & Submit',
];

export function ListingWizardPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  usePageMeta(isEdit ? 'Edit Listing | PetNest Dashboard' : 'List a Pet — 10-Step Wizard | PetNest');

  const { data: catalogues } = useQuery({
    queryKey: ['catalogues'],
    queryFn: () => marketplaceApi.getCatalogues(),
  });

  const { data: existingData } = useQuery({
    queryKey: ['listing-edit', id],
    queryFn: () => marketplaceApi.getListing(id!),
    enabled: isEdit,
  });

  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    purpose: 'adoption' as ListingPurpose,
    name: '',
    summary: '',
    description: '',
    species: 'Dog',
    breed: 'Africanis / Mixed Breed',
    ageWeeks: 10,
    sex: 'female' as PetSex,
    colour: '',
    size: 'medium' as PetSize,
    city: 'Harare',
    suburb: 'Borrowdale',
    urgentAdoption: false,
    temperamentInput: 'Friendly, Gentle, Socialised',
    compatibility: {
      goodWithChildren: true,
      goodWithDogs: true,
      goodWithCats: false,
      apartmentSuitable: false,
      requiresFencedYard: true,
    },
    health: {
      vaccinated: true,
      dewormed: true,
      sterilised: false,
      microchipped: false,
      microchipNumber: '',
      knownConditions: 'No known health issues. Active and eating well.',
      vetCheckedDate: '',
      records: [] as VaccinationRecord[],
    },
    priceUsd: 250,
    adoptionFeeUsd: 35,
    photos: [] as string[],
    videoUrl: '',
    tempCare: {
      startDate: '',
      returnDate: '',
      careNeeds: '',
      foodCostResponsibility: 'owner' as 'owner' | 'caregiver' | 'shared',
      vetCostResponsibility: 'owner' as 'owner' | 'caregiver' | 'shared',
      emergencyContactName: '',
      emergencyContactPhone: '+263',
      requireIdVerifiedCaregiver: true,
    },
  });

  const [newRec, setNewRec] = useState({ name: '', type: 'vaccination' as const, date: '', vetClinic: '' });

  useEffect(() => {
    const l = existingData?.listing;
    if (!l) return;
    setForm({
      purpose: l.purpose,
      name: l.name,
      summary: l.summary,
      description: l.description,
      species: l.species,
      breed: l.breed,
      ageWeeks: l.ageWeeks,
      sex: l.sex,
      colour: l.colour,
      size: l.size,
      city: l.city,
      suburb: l.suburb,
      urgentAdoption: Boolean(l.urgentAdoption),
      temperamentInput: l.temperamentTags.join(', '),
      compatibility: l.compatibility,
      health: {
        vaccinated: l.health.vaccinated,
        dewormed: l.health.dewormed,
        sterilised: l.health.sterilised,
        microchipped: l.health.microchipped,
        microchipNumber: l.health.microchipNumber || '',
        knownConditions: l.health.knownConditions,
        vetCheckedDate: l.health.vetCheckedDate || '',
        records: l.health.records || [],
      },
      priceUsd: l.priceUsd ?? 0,
      adoptionFeeUsd: l.adoptionFeeUsd ?? 0,
      photos: l.photos,
      videoUrl: l.videoUrl || '',
      tempCare: l.tempCare
        ? {
            startDate: l.tempCare.startDate,
            returnDate: l.tempCare.returnDate,
            careNeeds: l.tempCare.careNeeds,
            foodCostResponsibility: l.tempCare.foodCostResponsibility,
            vetCostResponsibility: l.tempCare.vetCostResponsibility,
            emergencyContactName: l.tempCare.emergencyContactName,
            emergencyContactPhone: l.tempCare.emergencyContactPhone,
            requireIdVerifiedCaregiver: l.tempCare.requireIdVerifiedCaregiver,
          }
        : {
            startDate: '',
            returnDate: '',
            careNeeds: '',
            foodCostResponsibility: 'owner',
            vetCostResponsibility: 'owner',
            emergencyContactName: '',
            emergencyContactPhone: '+263',
            requireIdVerifiedCaregiver: true,
          },
    });
  }, [existingData]);

  const activeSpecies = useMemo(
    () => catalogues?.species.find((s) => s.name === form.species),
    [catalogues, form.species]
  );
  const minAgeWeeks = activeSpecies?.minAgeWeeksForSaleAdoption ?? 8;
  const suburbs = useMemo(
    () => catalogues?.cities.find((c) => c.name === form.city)?.suburbs || [],
    [catalogues, form.city]
  );

  const ageBlocked =
    (form.purpose === 'sale' || form.purpose === 'adoption') && Number(form.ageWeeks) < minAgeWeeks;
  const healthMissing = !form.health.knownConditions || form.health.knownConditions.trim().length < 3;
  const tempCareMissing =
    form.purpose === 'temporary_care' &&
    (!form.tempCare.startDate ||
      !form.tempCare.returnDate ||
      !form.tempCare.careNeeds.trim() ||
      !form.tempCare.emergencyContactName.trim());
  const videoInvalid = !isValidVideoLink(form.videoUrl);

  const submitMut = useMutation({
    mutationFn: (saveAsDraft: boolean) => {
      const payload = {
        ...form,
        saveAsDraft,
        temperamentTags: form.temperamentInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        priceUsd: form.purpose === 'sale' ? Number(form.priceUsd) : null,
        adoptionFeeUsd: form.purpose === 'adoption' || form.purpose === 'rehoming' ? Number(form.adoptionFeeUsd) : null,
      };
      return isEdit ? dashboardApi.updateListing(id!, payload) : dashboardApi.createListing(payload);
    },
    onSuccess: (res, saveAsDraft) => {
      toast.success(
        saveAsDraft
          ? 'Listing draft saved.'
          : res.listing.status === 'live'
            ? 'Listing published live!'
            : 'Listing submitted — pending moderation review.'
      );
      navigate('/dashboard/listings');
    },
    onError: (err: any) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to save listing.');
    },
  });

  const addVaccinationRecord = () => {
    if (!newRec.name.trim() || !newRec.date) return;
    setForm((prev) => ({
      ...prev,
      health: {
        ...prev.health,
        records: [
          ...prev.health.records,
          { id: `rec_${Date.now()}`, name: newRec.name.trim(), type: newRec.type, date: newRec.date, vetClinic: newRec.vetClinic.trim() || undefined },
        ],
      },
    }));
    setNewRec({ name: '', type: 'vaccination', date: '', vetClinic: '' });
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#05384B]">
            {isEdit ? 'Edit pet listing' : 'Create a new pet listing'}
          </h1>
          <p className="mt-1 text-sm text-[#4F6572]">
            Complete all welfare and health steps. Suburb-only locations protect your household privacy.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => submitMut.mutate(true)} disabled={submitMut.isPending}>
          Save draft
        </Button>
      </div>

      {/* Stepper Indicator */}
      <div className="flex gap-1.5 overflow-x-auto pb-2">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={cn(
              'whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
              step === idx
                ? 'bg-[#05384B] text-white'
                : idx < step
                  ? 'bg-[#EAF4F7] text-[#0A5C75]'
                  : 'bg-white border border-[var(--petnest-border)] text-[#4F6572] hover:border-[#0A5C75]/50'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <Card className="p-6 sm:p-8 space-y-5">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">1. Select listing purpose</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { id: 'adoption' as ListingPurpose, title: 'Adoption', desc: 'Rescue or shelter adoption with optional fee.' },
                { id: 'sale' as ListingPurpose, title: 'For Sale', desc: 'Responsible breeder or private sale ($3/60d or Pro plan).' },
                { id: 'rehoming' as ListingPurpose, title: 'Responsible Rehoming', desc: 'Find a vetted new home for your current family pet.' },
                { id: 'temporary_care' as ListingPurpose, title: 'Temporary Care (MVP)', desc: 'Short-term fostering with return date & ID-verified caregiver.' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setForm({ ...form, purpose: opt.id })}
                  className={cn(
                    'text-left rounded-xl border p-4 transition-colors cursor-pointer',
                    form.purpose === opt.id
                      ? 'border-[#EA580C] bg-[#FFF3E8]/60'
                      : 'border-[var(--petnest-border)] hover:border-[#0A5C75]/45'
                  )}
                >
                  <p className="font-semibold text-sm text-[#05384B]">{opt.title}</p>
                  <p className="mt-1 text-xs text-[#4F6572]">{opt.desc}</p>
                </button>
              ))}
            </div>

            {form.purpose === 'temporary_care' && (
              <div className="mt-4 rounded-xl border border-[#BCE0EC] bg-[#F5FAFC] p-4 space-y-3">
                <p className="font-semibold text-sm text-[#05384B]">Temporary Care Dates & Agreement Rules</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Start date" required>
                    <Input type="date" value={form.tempCare.startDate} onChange={(e) => setForm({ ...form, tempCare: { ...form.tempCare, startDate: e.target.value } })} />
                  </FormField>
                  <FormField label="Return date" required>
                    <Input type="date" value={form.tempCare.returnDate} onChange={(e) => setForm({ ...form, tempCare: { ...form.tempCare, returnDate: e.target.value } })} />
                  </FormField>
                  <FormField label="Food cost responsibility">
                    <Select value={form.tempCare.foodCostResponsibility} onChange={(e) => setForm({ ...form, tempCare: { ...form.tempCare, foodCostResponsibility: e.target.value as any } })}>
                      <option value="owner">Owner supplies / covers</option>
                      <option value="caregiver">Caregiver covers</option>
                      <option value="shared">Shared arrangement</option>
                    </Select>
                  </FormField>
                  <FormField label="Veterinary cost responsibility">
                    <Select value={form.tempCare.vetCostResponsibility} onChange={(e) => setForm({ ...form, tempCare: { ...form.tempCare, vetCostResponsibility: e.target.value as any } })}>
                      <option value="owner">Owner covers all vet bills</option>
                      <option value="shared">Shared emergency plan</option>
                      <option value="caregiver">Caregiver covers routine</option>
                    </Select>
                  </FormField>
                  <FormField label="Emergency contact name" required>
                    <Input value={form.tempCare.emergencyContactName} onChange={(e) => setForm({ ...form, tempCare: { ...form.tempCare, emergencyContactName: e.target.value } })} />
                  </FormField>
                  <FormField label="Emergency contact phone (+263)" required>
                    <Input value={form.tempCare.emergencyContactPhone} onChange={(e) => setForm({ ...form, tempCare: { ...form.tempCare, emergencyContactPhone: e.target.value } })} />
                  </FormField>
                </div>
                <FormField label="Daily care & feeding needs" required>
                  <Textarea value={form.tempCare.careNeeds} onChange={(e) => setForm({ ...form, tempCare: { ...form.tempCare, careNeeds: e.target.value } })} placeholder="Feeding routine, medication, walks, sleeping arrangement..." />
                </FormField>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#EA580C]"
                    checked={form.tempCare.requireIdVerifiedCaregiver}
                    onChange={(e) => setForm({ ...form, tempCare: { ...form.tempCare, requireIdVerifiedCaregiver: e.target.checked } })}
                  />
                  Require ID-verified caregiver (recommended)
                </label>
              </div>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">2. Animal details</h2>
            <FormField label="Pet name" required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Simba, Tadiwa, Clover" />
            </FormField>
            <FormField label="Short headline summary" required>
              <Input value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} placeholder="One crisp sentence describing personality and readiness" />
            </FormField>
            <FormField label="Full story & background" required>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Share upbringing, routine, parent details (for breeders), or ideal home environment..." />
            </FormField>
            {form.purpose === 'adoption' && (
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#EA580C]"
                  checked={form.urgentAdoption}
                  onChange={(e) => setForm({ ...form, urgentAdoption: e.target.checked })}
                />
                Flag as Urgent Adoption Need
              </label>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">3. Species and breed</h2>
            <FormField label="Species" required>
              <Select
                value={form.species}
                onChange={(e) => {
                  const nextSp = catalogues?.species.find((s) => s.name === e.target.value);
                  setForm({ ...form, species: e.target.value, breed: nextSp?.breeds[0] || '' });
                }}
              >
                {catalogues?.species.map((sp) => (
                  <option key={sp.id} value={sp.name}>{sp.name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Breed" required>
              <Select value={form.breed} onChange={(e) => setForm({ ...form, breed: e.target.value })}>
                {(activeSpecies?.breeds || []).map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </Select>
            </FormField>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">4. Age, sex, colour & size</h2>
            <FormField
              label="Age in weeks"
              hint={`Minimum ${minAgeWeeks} weeks enforced for ${form.species.toLowerCase()}s listed for sale or adoption.`}
              error={ageBlocked ? `${form.species}s must be at least ${minAgeWeeks} weeks old for ${form.purpose}.` : undefined}
              required
            >
              <Input
                type="number"
                min="1"
                value={form.ageWeeks}
                onChange={(e) => setForm({ ...form, ageWeeks: Number(e.target.value) })}
              />
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Sex">
                <Select value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value as PetSex })}>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="unknown">Unknown</option>
                </Select>
              </FormField>
              <FormField label="Expected / adult size">
                <Select value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value as PetSize })}>
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                  <option value="giant">Giant</option>
                </Select>
              </FormField>
              <FormField label="Coat / colour">
                <Input value={form.colour} onChange={(e) => setForm({ ...form, colour: e.target.value })} placeholder="e.g. Red wheaten" />
              </FormField>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">5. Location (suburb only)</h2>
            <p className="text-sm text-[#4F6572]">
              PetNest protects your safety by displaying only your city and suburb publicly. Never type your house number
              or street name.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="City" required>
                <Select
                  value={form.city}
                  onChange={(e) => {
                    const nextCity = catalogues?.cities.find((c) => c.name === e.target.value);
                    setForm({ ...form, city: e.target.value, suburb: nextCity?.suburbs[0] || '' });
                  }}
                >
                  {catalogues?.cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </Select>
              </FormField>
              <FormField label="Suburb" required>
                {suburbs.length > 0 ? (
                  <Select value={form.suburb} onChange={(e) => setForm({ ...form, suburb: e.target.value })}>
                    {suburbs.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                ) : (
                  <Input value={form.suburb} onChange={(e) => setForm({ ...form, suburb: e.target.value })} />
                )}
              </FormField>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">6. Temperament & compatibility</h2>
            <FormField label="Temperament descriptors (comma-separated)">
              <Input
                value={form.temperamentInput}
                onChange={(e) => setForm({ ...form, temperamentInput: e.target.value })}
                placeholder="Calm, Playful, Lead-trained, Good with kids"
              />
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              {[
                { key: 'goodWithChildren', label: 'Good with children' },
                { key: 'goodWithDogs', label: 'Good with other dogs' },
                { key: 'goodWithCats', label: 'Good with cats' },
                { key: 'apartmentSuitable', label: 'Suitable for apartment living' },
                { key: 'requiresFencedYard', label: 'Requires securely walled/fenced yard' },
              ].map((item) => (
                <label key={item.key} className="flex items-center gap-2.5 text-sm min-h-[38px] cursor-pointer text-[#0B2532]">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#EA580C]"
                    checked={(form.compatibility as any)[item.key]}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        compatibility: { ...form.compatibility, [item.key]: e.target.checked },
                      })
                    }
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">7. Health & vaccination records</h2>
            <p className="text-sm text-[#4F6572]">
              Mandatory disclosure: Listings cannot be submitted without transparent health information.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { key: 'vaccinated', label: 'Vaccinated' },
                { key: 'dewormed', label: 'Dewormed' },
                { key: 'sterilised', label: 'Sterilised' },
                { key: 'microchipped', label: 'Microchipped' },
              ].map((flag) => (
                <label key={flag.key} className="flex items-center gap-2 text-sm min-h-[40px] cursor-pointer text-[#0B2532]">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#EA580C]"
                    checked={(form.health as any)[flag.key]}
                    onChange={(e) => setForm({ ...form, health: { ...form.health, [flag.key]: e.target.checked } })}
                  />
                  {flag.label}
                </label>
              ))}
            </div>

            {form.health.microchipped && (
              <FormField label="Microchip number (optional)">
                <Input
                  value={form.health.microchipNumber}
                  onChange={(e) => setForm({ ...form, health: { ...form.health, microchipNumber: e.target.value } })}
                  placeholder="ZW-..."
                />
              </FormField>
            )}

            <FormField
              label="Known medical conditions or veterinary clearance notes"
              error={healthMissing ? 'Required before submission.' : undefined}
              required
            >
              <Textarea
                value={form.health.knownConditions}
                onChange={(e) => setForm({ ...form, health: { ...form.health, knownConditions: e.target.value } })}
                placeholder="State 'None reported' or disclose allergies, treatments, or vet check dates."
              />
            </FormField>

            {/* Add Timeline Entry */}
            <div className="rounded-xl border border-[var(--petnest-border)] bg-[#FAF9F6] p-4 space-y-3">
              <p className="text-xs font-semibold text-[#05384B]">Add vaccination / deworming timeline entry</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <Input
                  value={newRec.name}
                  onChange={(e) => setNewRec({ ...newRec, name: e.target.value })}
                  placeholder="e.g. 5-in-1 Primary Vaccine"
                />
                <Input type="date" value={newRec.date} onChange={(e) => setNewRec({ ...newRec, date: e.target.value })} />
                <Input
                  value={newRec.vetClinic}
                  onChange={(e) => setNewRec({ ...newRec, vetClinic: e.target.value })}
                  placeholder="Vet clinic name"
                />
              </div>
              <Button type="button" size="sm" variant="outline" onClick={addVaccinationRecord}>
                <Plus className="h-3.5 w-3.5" /> Add record
              </Button>

              {form.health.records.length > 0 && (
                <ul className="space-y-1.5 pt-2">
                  {form.health.records.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 text-xs bg-white rounded-lg px-3 py-2 border border-[var(--petnest-border)]">
                      <span className="text-[#0B2532]">
                        <strong className="text-[#05384B]">{r.name}</strong> · <span className="font-mono-tabular">{r.date}</span> {r.vetClinic ? `(${r.vetClinic})` : ''}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${r.name}`}
                        onClick={() =>
                          setForm({ ...form, health: { ...form.health, records: form.health.records.filter((x) => x.id !== r.id) } })
                        }
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-[#B91C1C] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">8. Price or adoption fee</h2>
            {form.purpose === 'sale' ? (
              <FormField label="Sale price (USD)" hint="Individual sale listings are $3 for 60 days, or included in Breeder Pro / Kennel Elite." required>
                <Input
                  type="number"
                  min="1"
                  value={form.priceUsd}
                  onChange={(e) => setForm({ ...form, priceUsd: Number(e.target.value) })}
                />
              </FormField>
            ) : form.purpose === 'temporary_care' ? (
              <p className="text-sm text-[#4F6572]">
                Temporary Care MVP listings do not charge a booking fee on PetNest. Cost responsibilities were captured in
                Step 1.
              </p>
            ) : (
              <FormField label="Adoption / rehoming contribution fee (USD, enter 0 if free)" hint="Covers vaccination or sterilisation expenses where applicable.">
                <Input
                  type="number"
                  min="0"
                  value={form.adoptionFeeUsd}
                  onChange={(e) => setForm({ ...form, adoptionFeeUsd: Number(e.target.value) })}
                />
              </FormField>
            )}
          </div>
        )}

        {step === 8 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">9. Photos & optional external video</h2>
            <UploadDropzone photos={form.photos} onChange={(photos) => setForm({ ...form, photos })} maxPhotos={10} />
            <FormField
              label="YouTube or TikTok video link (optional, max 1)"
              hint="External links save mobile data for Zimbabwean visitors."
              error={videoInvalid ? 'Enter a valid youtube.com, youtu.be, or tiktok.com URL.' : undefined}
            >
              <Input
                value={form.videoUrl}
                onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                placeholder="https://youtube.com/watch?v=..."
              />
            </FormField>
          </div>
        )}

        {step === 9 && (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-semibold text-[#05384B]">10. Preview & submit for moderation</h2>
            {(ageBlocked || healthMissing || tempCareMissing || videoInvalid) && (
              <div className="rounded-xl border border-[#F3C5C5] bg-[#FFF8F8] p-4 text-sm text-[#991B1B] space-y-1">
                <p className="font-semibold inline-flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4" /> Please resolve before submitting:
                </p>
                {ageBlocked && <p>• Minimum age for {form.species}s is {minAgeWeeks} weeks.</p>}
                {healthMissing && <p>• Complete health and known conditions disclosure in Step 7.</p>}
                {tempCareMissing && <p>• Complete Temporary Care dates, care needs, and emergency contacts in Step 1.</p>}
                {videoInvalid && <p>• Fix invalid video URL in Step 9.</p>}
              </div>
            )}

            <div className="rounded-xl border border-[var(--petnest-border)] bg-[#FAF9F6] p-5 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <StatusText tone="navy">{formatPurposeLabel(form.purpose)}</StatusText>
                <span className="font-mono-tabular font-semibold text-[#05384B]">
                  {form.purpose === 'sale' ? `$${form.priceUsd}` : form.purpose === 'temporary_care' ? 'Temporary Care' : form.adoptionFeeUsd ? `$${form.adoptionFeeUsd} fee` : 'Free'}
                </span>
              </div>
              <p className="font-display text-2xl font-semibold text-[#05384B]">
                {form.name || '(Unnamed pet)'} — {form.breed}
              </p>
              <p className="text-[#4F6572]">
                {form.species} · {form.ageWeeks} weeks · {form.sex} · {form.suburb}, {form.city}
              </p>
              <p className="text-[#244251] pt-2">{form.summary}</p>
              <p className="text-xs text-[#0A5C75] pt-1">
                Health: {form.health.vaccinated ? 'Vaccinated' : 'Unvaccinated'} · {form.health.dewormed ? 'Dewormed' : 'Not dewormed'} · {form.health.knownConditions}
              </p>
            </div>

            <SafetyBanner />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-[#4F6572] inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#157347] shrink-0" />
                Standard submissions enter Pending Review until verified by PetNest moderators.
              </p>
              <Button
                variant="brand"
                size="lg"
                disabled={submitMut.isPending || ageBlocked || healthMissing || tempCareMissing || videoInvalid || !form.name.trim()}
                onClick={() => submitMut.mutate(false)}
              >
                {submitMut.isPending ? 'Submitting...' : isEdit ? 'Save changes' : 'Submit listing'}
              </Button>
            </div>
          </div>
        )}

        {/* Stepper Footer Navigation */}
        <div className="flex items-center justify-between border-t border-[#E6ECEE] pt-5">
          <Button type="button" variant="outline" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
            Previous step
          </Button>
          {step < STEPS.length - 1 && (
            <Button type="button" variant="navy" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
              Next step
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
