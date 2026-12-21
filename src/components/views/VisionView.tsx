'use client';

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  Check,
  ImagePlus,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { computeVisionSummary, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { VisionItem, VisionStatus, VisionTone } from '@/lib/types';

const TONE_BACKDROPS: Record<VisionTone, string> = {
  emerald:
    'bg-[radial-gradient(120%_100%_at_90%_0%,rgba(16,185,129,0.42),transparent_58%),linear-gradient(155deg,#064E3B_0%,#0B1320_100%)]',
  obsidian:
    'bg-[radial-gradient(120%_100%_at_85%_10%,rgba(148,163,184,0.28),transparent_58%),linear-gradient(155deg,#1E293B_0%,#090D16_100%)]',
  indigo:
    'bg-[radial-gradient(120%_100%_at_90%_0%,rgba(99,102,241,0.48),transparent_58%),linear-gradient(155deg,#312E81_0%,#0F172A_100%)]',
  amber:
    'bg-[radial-gradient(120%_100%_at_90%_0%,rgba(245,158,11,0.42),transparent_58%),linear-gradient(155deg,#78350F_0%,#1C1917_100%)]',
};

const TONE_SWATCHES: { id: VisionTone; label: string; bg: string }[] = [
  { id: 'emerald', label: 'Pine', bg: 'bg-emerald-800' },
  { id: 'obsidian', label: 'Carbon', bg: 'bg-slate-900' },
  { id: 'indigo', label: 'Indigo', bg: 'bg-indigo-800' },
  { id: 'amber', label: 'Amber', bg: 'bg-amber-800' },
];

const STATUS_LABEL: Record<VisionStatus, string> = {
  funding: 'In Progress',
  achieved: 'Achieved',
  deferred: 'Paused',
  dreaming: 'Someday',
  locked: 'Committed',
};

/**
 * Compresses mobile camera-roll photos client-side to a crisp ~60KB JPEG
 * so Retina quality stays sharp while localStorage and cloud sync stay instant.
 */
function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const maxWidth = 960;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof reader.result === 'string' ? reader.result : '');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  });
}

export function VisionView() {
  const {
    state,
    synkItems,
    synkSyncStatus,
    addVisionItem,
    updateVisionItem,
    contributeVisionItem,
    updateVisionStatus,
    deleteVisionItem,
    loadSynkWishlistBridge,
    importSynkItemToVision,
  } = usePact();
  const { toast, updateToast, confirm } = useFeedback();
  const { currency, synkBridgeEnabled, hideBalances } = state.settings;
  const summary = computeVisionSummary(state.visionItems);

  const [filter, setFilter] = useState<'all' | 'active' | 'achieved' | 'deferred'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Create sheet state
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [monthlyPace, setMonthlyPace] = useState('');
  const [targetHorizon, setTargetHorizon] = useState('2027');
  const [rationale, setRationale] = useState('');
  const [moodTone, setMoodTone] = useState<VisionTone>('emerald');
  const [imageUrl, setImageUrl] = useState('');

  // Detail sheet custom funding
  const [customFund, setCustomFund] = useState('');

  const mask = (amount: number, compact = false) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency, compact);

  const filteredItems = useMemo(() => {
    return state.visionItems.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'achieved') return item.status === 'achieved';
      if (filter === 'deferred') return item.status === 'deferred';
      return item.status === 'funding' || item.status === 'locked' || item.status === 'dreaming';
    });
  }, [state.visionItems, filter]);

  const featuredItem = filteredItems[0] ?? null;
  const galleryItems = filteredItems.slice(1);
  const selectedItem = state.visionItems.find((i) => i.id === selectedId) ?? null;

  const handleCreatePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed);
      toast({ title: 'Photo added', tone: 'success' });
    } catch {
      toast({ title: 'Could not load photo', tone: 'error' });
    }
    e.target.value = '';
  };

  const handleUpdatePhoto = async (itemId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      updateVisionItem(itemId, { imageUrl: compressed });
      toast({ title: 'Cover updated', tone: 'success' });
    } catch {
      toast({ title: 'Could not update photo', tone: 'error' });
    }
    e.target.value = '';
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(targetAmount);
    if (!title.trim() || !Number.isFinite(target) || target < 0) return;

    addVisionItem({
      title: title.trim(),
      tier: 2,
      category: 'Vision',
      targetAmount: target,
      savedAmount: 0,
      monthlyContribution: Number(monthlyPace) > 0 ? Number(monthlyPace) : undefined,
      targetHorizon: targetHorizon.trim() || '2027',
      status: 'funding',
      rationale: rationale.trim(),
      moodTone,
      imageUrl: imageUrl.trim() || null,
    });

    toast({ title: 'Pinned to Vision Board', description: title.trim(), tone: 'success' });
    setTitle('');
    setTargetAmount('');
    setMonthlyPace('');
    setRationale('');
    setImageUrl('');
    setCreateOpen(false);
  };

  const handleQuickFund = (item: VisionItem, amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    contributeVisionItem(item.id, amount);
    toast({
      title: 'Progress updated',
      description: `+${formatCurrency(amount, currency)} toward ${item.title}`,
      tone: 'success',
    });
  };

  const handleCheckSynk = async () => {
    const id = toast({ title: 'Checking Synk wishlist...', tone: 'loading' });
    await loadSynkWishlistBridge();
    updateToast(id, { title: 'Synk wishlist updated', tone: 'info' });
  };

  return (
    <div className="space-y-5 max-w-xl mx-auto lg:max-w-3xl">
      {/* Calm Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Vision</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {state.visionItems.length === 0
              ? 'What you are building toward'
              : `${mask(summary.totalSaved, true)} of ${mask(summary.totalTarget, true)} funded`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="h-9 w-9 rounded-full bg-[#0B0F17] text-white shadow-xs flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Pin new vision"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Quiet Overall Progress Card */}
      {state.visionItems.length > 0 && (
        <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-500">
              {summary.achievedCount} achieved · {summary.activeCount} in progress
            </span>
            <span className="font-mono-num font-bold text-emerald-600">
              {summary.completionPercent}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${summary.completionPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Minimal Filter Pills */}
      {state.visionItems.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'active', label: 'In Progress' },
              { id: 'achieved', label: 'Achieved' },
              { id: 'deferred', label: 'Paused' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilter(pill.id)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                filter === pill.id
                  ? 'bg-[#0B0F17] text-white'
                  : 'bg-white border border-slate-200/80 text-slate-500 hover:text-slate-900'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      )}

      {/* Optional Synk Wishlist Bridge */}
      {synkBridgeEnabled && (
        <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                <Link2 className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-slate-900">Synk Wishlist</span>
            </div>
            <button
              type="button"
              onClick={handleCheckSynk}
              className="h-8 px-3 rounded-full bg-slate-100 hover:bg-slate-200/80 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${synkSyncStatus === 'loading' ? 'animate-spin' : ''}`}
              />
              Sync
            </button>
          </div>

          {synkItems.length > 0 && (
            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-1">
              {synkItems.map((item) => {
                const imported = state.visionItems.some((v) => v.synkWishlistId === item.id);
                return (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.title}</p>
                      <p className="text-[11px] font-mono-num text-slate-400">
                        {mask(item.target_amount)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={imported}
                      onClick={async () => {
                        const ok = await confirm({
                          title: `Import "${item.title}"?`,
                          description: `Pin this item (${formatCurrency(item.target_amount, currency)}) to your Vision Board?`,
                          confirmLabel: 'Import',
                          tone: 'emerald',
                        });
                        if (!ok) return;
                        importSynkItemToVision(item);
                        toast({
                          title: 'Imported to Vision Board',
                          description: item.title,
                          tone: 'success',
                        });
                      }}
                      className="h-8 px-3 rounded-full bg-slate-900 text-white text-xs font-semibold disabled:bg-emerald-50 disabled:text-emerald-700"
                    >
                      {imported ? 'Imported' : 'Import'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {filteredItems.length === 0 ? (
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="w-full bg-white rounded-[26px] border border-dashed border-slate-300 py-14 px-6 text-center space-y-2 hover:border-slate-400 transition-colors"
        >
          <div className="h-11 w-11 rounded-2xl bg-slate-100 text-slate-600 mx-auto flex items-center justify-center">
            <ImagePlus className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-800 pt-1">Pin your first vision</p>
          <p className="text-xs text-slate-400 max-w-xs mx-auto">
            Add a photo, set your target, and watch quiet daily discipline turn it into reality.
          </p>
        </button>
      ) : (
        <div className="space-y-3.5">
          {/* Featured Primary Vision Card */}
          {featuredItem && (() => {
            const funded =
              featuredItem.status === 'achieved' ? featuredItem.targetAmount : featuredItem.savedAmount;
            const pct =
              featuredItem.targetAmount > 0
                ? Math.min(100, Math.round((funded / featuredItem.targetAmount) * 100))
                : 100;

            return (
              <button
                type="button"
                onClick={() => {
                  setSelectedId(featuredItem.id);
                  setCustomFund('');
                }}
                className="w-full text-left relative h-64 rounded-[26px] overflow-hidden shadow-[0_14px_36px_-14px_rgba(15,23,42,0.28)] active:scale-[0.99] transition-transform block"
              >
                <div
                  className={`absolute inset-0 ${
                    !featuredItem.imageUrl ? TONE_BACKDROPS[featuredItem.moodTone] : 'bg-slate-900'
                  }`}
                />
                {featuredItem.imageUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={featuredItem.imageUrl}
                    alt={featuredItem.title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />

                {/* Top quiet pill */}
                <div className="relative z-10 p-4 flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-medium text-white">
                    {featuredItem.targetHorizon}
                  </span>
                  {featuredItem.status === 'achieved' && (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/90 text-[11px] font-semibold text-white inline-flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      Achieved
                    </span>
                  )}
                </div>

                {/* Bottom Glass Overlay */}
                <div className="absolute inset-x-0 bottom-0 z-10 p-5 space-y-3">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-white leading-snug">
                      {featuredItem.title}
                    </h2>
                    {featuredItem.rationale && (
                      <p className="text-xs text-white/75 line-clamp-1 mt-0.5">
                        {featuredItem.rationale}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-white/90">
                      <span className="font-mono-num font-semibold">{mask(funded, true)}</span>
                      <span className="font-mono-num text-white/70">
                        {mask(featuredItem.targetAmount, true)} · {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/25 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            );
          })()}

          {/* 2-Column Visual Gallery Grid */}
          {galleryItems.length > 0 && (
            <div className="grid grid-cols-2 gap-3.5">
              {galleryItems.map((item) => {
                const funded = item.status === 'achieved' ? item.targetAmount : item.savedAmount;
                const pct =
                  item.targetAmount > 0
                    ? Math.min(100, Math.round((funded / item.targetAmount) * 100))
                    : 100;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setCustomFund('');
                    }}
                    className="text-left relative h-48 rounded-[24px] overflow-hidden shadow-[0_10px_28px_-14px_rgba(15,23,42,0.22)] active:scale-[0.98] transition-transform block"
                  >
                    <div
                      className={`absolute inset-0 ${
                        !item.imageUrl ? TONE_BACKDROPS[item.moodTone] : 'bg-slate-900'
                      }`}
                    />
                    {item.imageUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/25 to-transparent" />

                    <div className="relative z-10 p-3 flex items-center justify-between">
                      <span className="text-[10px] font-medium text-white/80 bg-black/25 backdrop-blur-sm px-2 py-0.5 rounded-full">
                        {item.targetHorizon}
                      </span>
                      {item.status === 'achieved' && (
                        <span className="h-5 w-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>

                    <div className="absolute inset-x-0 bottom-0 z-10 p-3.5 space-y-2">
                      <h3 className="text-sm font-bold text-white leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono-num text-white/85">
                          <span>{mask(funded, true)}</span>
                          <span className="text-white/65">{pct}%</span>
                        </div>
                        <div className="h-1 rounded-full bg-white/25 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Native iOS Goal Detail Sheet */}
      {selectedItem && (() => {
        const funded =
          selectedItem.status === 'achieved' ? selectedItem.targetAmount : selectedItem.savedAmount;
        const remaining = Math.max(0, selectedItem.targetAmount - funded);
        const pct =
          selectedItem.targetAmount > 0
            ? Math.min(100, Math.round((funded / selectedItem.targetAmount) * 100))
            : 100;
        const monthsEta =
          selectedItem.monthlyContribution && selectedItem.monthlyContribution > 0 && remaining > 0
            ? Math.ceil(remaining / selectedItem.monthlyContribution)
            : null;

        return (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[3px] sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={selectedItem.title}
            onClick={() => setSelectedId(null)}
          >
            <div
              className="w-full sm:max-w-[440px] max-h-[90dvh] bg-[#F2F4F7] rounded-t-[30px] sm:rounded-[30px] overflow-hidden flex flex-col shadow-2xl animate-pact-in"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Cover Header */}
              <div className="relative h-52 shrink-0">
                <div
                  className={`absolute inset-0 ${
                    !selectedItem.imageUrl ? TONE_BACKDROPS[selectedItem.moodTone] : 'bg-slate-900'
                  }`}
                />
                {selectedItem.imageUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={selectedItem.imageUrl}
                    alt={selectedItem.title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/20" />

                <div className="relative z-10 p-4 flex items-center justify-between">
                  <label className="h-8 px-3 rounded-full bg-black/35 backdrop-blur-md text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    Change photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUpdatePhoto(selectedItem.id, e)}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="h-8 w-8 rounded-full bg-black/35 backdrop-blur-md text-white flex items-center justify-center"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="absolute inset-x-0 bottom-0 z-10 p-5 text-white">
                  <p className="text-xs text-white/75 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {selectedItem.targetHorizon} · {STATUS_LABEL[selectedItem.status]}
                  </p>
                  <h2 className="text-xl font-bold tracking-tight mt-1">{selectedItem.title}</h2>
                </div>
              </div>

              {/* Scrollable Sheet Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 safe-bottom">
                {/* Funding Progress Card */}
                <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <p className="text-xs text-slate-400">Funded</p>
                      <p className="font-mono-num text-xl font-bold text-slate-900 mt-0.5">
                        {mask(funded)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-400">Target</p>
                      <p className="font-mono-num text-sm font-semibold text-slate-600 mt-0.5">
                        {mask(selectedItem.targetAmount)}
                      </p>
                    </div>
                  </div>

                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {monthsEta && (
                    <p className="text-xs text-slate-500">
                      At {mask(selectedItem.monthlyContribution ?? 0, true)}/mo · about{' '}
                      <strong className="text-slate-900">
                        {monthsEta} {monthsEta === 1 ? 'month' : 'months'}
                      </strong>{' '}
                      to go
                    </p>
                  )}
                </div>

                {/* Quick Fund Chips */}
                {selectedItem.status !== 'achieved' && (
                  <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-3">
                    <p className="text-xs font-semibold text-slate-500">Add funds</p>
                    <div className="grid grid-cols-4 gap-2">
                      {[500, 1000, 2500, 5000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => handleQuickFund(selectedItem, amt)}
                          className="py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-xs font-mono-num font-semibold text-slate-800 hover:text-emerald-700 active:scale-95 transition-all"
                        >
                          +{amt >= 1000 ? `${amt / 1000}k` : amt}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        placeholder={`Custom (${currency})`}
                        value={customFund}
                        onChange={(e) => setCustomFund(e.target.value)}
                        className="flex-1 px-3.5 py-2 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          handleQuickFund(selectedItem, Number(customFund));
                          setCustomFund('');
                        }}
                        className="px-4 py-2 rounded-xl bg-[#0B0F17] text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}

                {/* Personal Why */}
                {selectedItem.rationale && (
                  <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-1">
                    <p className="text-xs font-semibold text-slate-500">Why this matters</p>
                    <p className="text-sm text-slate-700 leading-relaxed">{selectedItem.rationale}</p>
                  </div>
                )}

                {/* Status & Remove */}
                <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-3">
                  <p className="text-xs font-semibold text-slate-500">Status</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(['funding', 'achieved', 'deferred'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          updateVisionStatus(selectedItem.id, st);
                          toast({
                            title: `Marked ${STATUS_LABEL[st].toLowerCase()}`,
                            description: selectedItem.title,
                            tone: 'info',
                          });
                        }}
                        className={`py-2 rounded-xl text-xs font-semibold transition-colors ${
                          selectedItem.status === st
                            ? 'bg-[#0B0F17] text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {STATUS_LABEL[st]}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const ok = await confirm({
                      title: 'Remove from Vision Board?',
                      description: `Delete "${selectedItem.title}"?`,
                      confirmLabel: 'Remove',
                      tone: 'danger',
                    });
                    if (!ok) return;
                    deleteVisionItem(selectedItem.id);
                    setSelectedId(null);
                    toast({ title: 'Removed', description: selectedItem.title, tone: 'info' });
                  }}
                  className="w-full py-3 rounded-[20px] bg-white border border-slate-200/70 text-xs font-semibold text-rose-600 inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Goal
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Native iOS Create Vision Sheet */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[3px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pin new vision"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full sm:max-w-[440px] max-h-[90dvh] bg-white rounded-t-[30px] sm:rounded-[30px] overflow-hidden flex flex-col shadow-2xl animate-pact-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Live Cover Preview */}
            <div className="relative h-40 shrink-0">
              <div
                className={`absolute inset-0 ${
                  !imageUrl ? TONE_BACKDROPS[moodTone] : 'bg-slate-900'
                }`}
              />
              {imageUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={imageUrl} alt="Preview" className="absolute inset-0 w-full h-full object-cover" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/15" />

              <div className="relative z-10 p-4 flex items-center justify-between">
                <label className="h-8 px-3 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  {imageUrl ? 'Change photo' : 'Add photo'}
                  <input type="file" accept="image/*" onChange={handleCreatePhoto} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-8 w-8 rounded-full bg-black/35 backdrop-blur-md text-white flex items-center justify-center"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="absolute inset-x-0 bottom-0 z-10 px-5 pb-4 text-white">
                <p className="text-lg font-bold tracking-tight truncate">
                  {title.trim() || 'Your next milestone'}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleCreateSubmit}
              className="flex-1 overflow-y-auto p-5 space-y-4 safe-bottom"
            >
              {/* Tone swatches when no photo */}
              {!imageUrl && (
                <div className="flex items-center gap-2">
                  {TONE_SWATCHES.map((sw) => (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => setMoodTone(sw.id)}
                      className={`h-7 px-3 rounded-full text-[11px] font-semibold text-white transition-transform ${
                        sw.bg
                      } ${moodTone === sw.id ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : 'opacity-75'}`}
                    >
                      {sw.label}
                    </button>
                  ))}
                </div>
              )}

              <input
                type="text"
                required
                placeholder="What are you saving for?"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-3 text-sm font-medium bg-slate-50 rounded-2xl focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  required
                  min="0"
                  placeholder={`Target (${currency})`}
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  className="px-4 py-3 text-sm font-mono-num bg-slate-50 rounded-2xl focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Target date (e.g. Q3 2027)"
                  value={targetHorizon}
                  onChange={(e) => setTargetHorizon(e.target.value)}
                  className="px-4 py-3 text-sm bg-slate-50 rounded-2xl focus:outline-none"
                />
              </div>

              <input
                type="number"
                min="0"
                placeholder={`Monthly pace (${currency}/mo, optional)`}
                value={monthlyPace}
                onChange={(e) => setMonthlyPace(e.target.value)}
                className="w-full px-4 py-3 text-sm font-mono-num bg-slate-50 rounded-2xl focus:outline-none"
              />

              <input
                type="text"
                placeholder="Why does this matter to you? (optional)"
                value={rationale}
                onChange={(e) => setRationale(e.target.value)}
                className="w-full px-4 py-3 text-sm bg-slate-50 rounded-2xl focus:outline-none"
              />

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-[#0B0F17] text-white text-sm font-bold tracking-tight hover:bg-slate-800 active:scale-[0.99] transition-all"
              >
                Pin to Vision Board
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
