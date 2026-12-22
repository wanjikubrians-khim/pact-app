'use client';

import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ChevronRight,
  ImagePlus,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { computeVisionSummary, computeWalletBalances, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { VisionItem, VisionStatus } from '@/lib/types';

const TIER_META: Record<1 | 2 | 3 | 4, { title: string; subtitle: string }> = {
  1: { title: 'Tier 1 · Emergency & Core', subtitle: 'Essential tools & safety net' },
  2: { title: 'Tier 2 · Home Basics', subtitle: 'Daily living infrastructure' },
  3: { title: 'Tier 3 · Comfort', subtitle: 'Unlocked after Tiers 1 & 2' },
  4: { title: 'Tier 4 · Luxury & Horizon', subtitle: 'Funded from surplus & side profits' },
};

const STATUS_LABEL: Record<VisionStatus, string> = {
  funding: 'In Progress',
  achieved: 'Completed',
  deferred: 'Frozen',
  dreaming: 'Backlog',
  locked: 'Next Up',
};

const STATUS_PILL: Record<VisionStatus, string> = {
  funding: 'bg-emerald-50 text-emerald-700',
  achieved: 'bg-emerald-600 text-white',
  deferred: 'bg-amber-50 text-amber-700',
  dreaming: 'bg-slate-100 text-slate-500',
  locked: 'bg-indigo-50 text-indigo-700',
};

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const maxWidth = 800;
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
  const walletSummary = computeWalletBalances(state.wallets, state.transactions);

  const [tab, setTab] = useState<'board' | 'vault'>('board');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Create form
  const [title, setTitle] = useState('');
  const [tier, setTier] = useState<1 | 2 | 3 | 4>(2);
  const [targetAmount, setTargetAmount] = useState('');
  const [targetHorizon, setTargetHorizon] = useState('2027');
  const [rationale, setRationale] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  // Detail sheet funding
  const [customFund, setCustomFund] = useState('');

  // MMF Vault interactive compounding simulator
  const currentZiidi = useMemo(() => {
    const mpesa = walletSummary.items.find((i) => i.wallet.type === 'mpesa');
    const mmf = walletSummary.items.find((i) => i.wallet.type === 'mmf');
    const ziidiSub = mpesa?.subBalances['sub-ziidi'] ?? 0;
    return ziidiSub + (mmf?.balance ?? 0);
  }, [walletSummary]);

  const [mmfDeposit, setMmfDeposit] = useState('18000');
  const [mmfYield, setMmfYield] = useState('8.8');

  const mmfProjection = useMemo(() => {
    const monthly = Math.max(0, Number(mmfDeposit) || 0);
    const rate = Math.max(0, Number(mmfYield) || 0) / 100 / 12;
    let bal = currentZiidi;
    const rows: { month: number; interest: number; balance: number }[] = [];
    for (let m = 1; m <= 6; m++) {
      const interest = Number(((bal + monthly) * rate).toFixed(2));
      bal = Number((bal + monthly + interest).toFixed(2));
      rows.push({ month: m, interest, balance: bal });
    }
    return rows;
  }, [currentZiidi, mmfDeposit, mmfYield]);

  const mask = (amount: number, compact = false) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency, compact);

  const groupedByTier = useMemo(() => {
    const tiers: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
    return tiers
      .map((t) => ({
        tier: t,
        meta: TIER_META[t],
        items: state.visionItems.filter((item) => item.tier === t),
      }))
      .filter((g) => g.items.length > 0);
  }, [state.visionItems]);

  const selectedItem = state.visionItems.find((i) => i.id === selectedId) ?? null;

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onDone: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      onDone(compressed);
      toast({ title: 'Photo saved', tone: 'success' });
    } catch {
      toast({ title: 'Could not read photo', tone: 'error' });
    }
    e.target.value = '';
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(targetAmount);
    if (!title.trim() || !Number.isFinite(target) || target < 0) return;

    addVisionItem({
      title: title.trim(),
      tier,
      category: TIER_META[tier].title,
      targetAmount: target,
      savedAmount: 0,
      targetHorizon: targetHorizon.trim() || '2027',
      status: 'funding',
      rationale: rationale.trim(),
      moodTone: 'emerald',
      imageUrl: imageUrl.trim() || null,
    });
    toast({ title: 'Goal added', description: title.trim(), tone: 'success' });
    setTitle('');
    setTargetAmount('');
    setRationale('');
    setImageUrl('');
    setCreateOpen(false);
  };

  const handleQuickFund = (item: VisionItem, amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    contributeVisionItem(item.id, amount);
    toast({
      title: 'Goal funded',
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
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Vision</h1>
        {tab === 'board' && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 w-9 rounded-full bg-[#0B0F17] text-white flex items-center justify-center active:scale-95 transition-transform"
            aria-label="Add goal"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Segmented Switch: Goal Board | MMF Vault */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-200/70">
        <button
          type="button"
          onClick={() => setTab('board')}
          className={`py-2 rounded-xl text-xs font-semibold transition-all ${
            tab === 'board' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
          }`}
        >
          Goal Board
        </button>
        <button
          type="button"
          onClick={() => setTab('vault')}
          className={`py-2 rounded-xl text-xs font-semibold transition-all ${
            tab === 'vault' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
          }`}
        >
          MMF Vault
        </button>
      </div>

      {tab === 'board' ? (
        <>
          {/* Calm Summary Card */}
          <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs p-5 space-y-3">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-xs text-slate-400">Saved toward goals</p>
                <p className="font-mono-num text-2xl font-bold text-slate-900 mt-0.5">
                  {mask(summary.totalSaved)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-emerald-600">
                  {summary.achievedCount}/{state.visionItems.length} done
                </p>
                <p className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                  of {mask(summary.totalTarget, true)}
                </p>
              </div>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${summary.completionPercent}%` }}
              />
            </div>
          </div>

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
                  className="h-8 px-3 rounded-full bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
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
                              description: `Add to your Goal Board (${formatCurrency(item.target_amount, currency)})?`,
                              confirmLabel: 'Import',
                              tone: 'emerald',
                            });
                            if (!ok) return;
                            importSynkItemToVision(item);
                            toast({ title: 'Imported', description: item.title, tone: 'success' });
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

          {/* Clean Settings-Grade Grouped Tier Lists */}
          {groupedByTier.length === 0 ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="w-full bg-white rounded-[22px] border border-slate-200/70 py-12 px-4 text-center shadow-xs"
            >
              <p className="text-sm font-medium text-slate-700">No goals on your board yet</p>
              <p className="text-xs text-slate-400 mt-1">
                Tap + to add your Tier 1–4 upgrades and savings targets.
              </p>
            </button>
          ) : (
            <div className="space-y-5">
              {groupedByTier.map((group) => (
                <section key={group.tier} className="space-y-2">
                  <div className="flex items-center justify-between px-2">
                    <p className="text-xs font-semibold text-slate-500">{group.meta.title}</p>
                    <p className="text-[11px] font-mono-num text-slate-400">
                      {mask(
                        group.items.reduce((s, i) => s + i.targetAmount, 0),
                        true
                      )}
                    </p>
                  </div>

                  <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
                    {group.items.map((item) => {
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
                          className="w-full px-4 py-3.5 text-left hover:bg-slate-50/70 transition-colors space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {item.imageUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  className="h-11 w-11 rounded-2xl object-cover shrink-0 border border-slate-200/60"
                                />
                              ) : (
                                <div
                                  className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 text-xs font-bold ${
                                    item.status === 'achieved'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {item.status === 'achieved' ? (
                                    <Check className="w-4 h-4" />
                                  ) : (
                                    `T${item.tier}`
                                  )}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 truncate">
                                  {item.title}
                                </p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                      STATUS_PILL[item.status]
                                    }`}
                                  >
                                    {STATUS_LABEL[item.status]}
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    {item.targetHorizon}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <div className="text-right">
                                <p className="font-mono-num text-sm font-semibold text-slate-900">
                                  {mask(item.targetAmount, true)}
                                </p>
                                <p className="font-mono-num text-[11px] text-slate-400">{pct}%</p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-300" />
                            </div>
                          </div>

                          {/* Slim progress hairline */}
                          <div className="h-1 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      ) : (
        /* MMF Vault Compounding Projection */
        <div className="space-y-4">
          <div className="pact-metal p-5 text-white">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-400">Current MMF / Ziidi balance</p>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="font-mono-num text-3xl font-bold mt-1">{mask(currentZiidi)}</p>
            <p className="text-xs text-slate-300 mt-2">
              6-month projected value:{' '}
              <span className="font-mono-num font-semibold text-emerald-400">
                {mask(mmfProjection[mmfProjection.length - 1]?.balance ?? currentZiidi)}
              </span>
            </p>
          </div>

          <div className="bg-white rounded-[22px] border border-slate-200/70 p-4 grid grid-cols-2 gap-3 shadow-xs">
            <div className="space-y-1">
              <label className="text-xs text-slate-500">Monthly deposit ({currency})</label>
              <input
                type="number"
                min="0"
                step="500"
                value={mmfDeposit}
                onChange={(e) => setMmfDeposit(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500">Annual yield (%)</label>
              <input
                type="number"
                min="0"
                max="30"
                step="0.1"
                value={mmfYield}
                onChange={(e) => setMmfYield(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
              />
            </div>
          </div>

          <section className="space-y-2">
            <p className="px-2 text-xs font-semibold text-slate-500">6-month compounding</p>
            <div className="bg-white rounded-[22px] border border-slate-200/70 shadow-xs overflow-hidden divide-y divide-slate-100">
              {mmfProjection.map((row) => (
                <div key={row.month} className="px-4 py-3 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Month {row.month}</span>
                  <div className="flex items-center gap-4">
                    <span className="font-mono-num text-emerald-600">
                      +{mask(row.interest, true)}
                    </span>
                    <span className="font-mono-num font-semibold text-slate-900">
                      {mask(row.balance)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Goal Detail Popup Sheet */}
      {selectedItem && (() => {
        const funded =
          selectedItem.status === 'achieved' ? selectedItem.targetAmount : selectedItem.savedAmount;
        const pct =
          selectedItem.targetAmount > 0
            ? Math.min(100, Math.round((funded / selectedItem.targetAmount) * 100))
            : 100;

        return (
          <div
            className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-slate-950/50 backdrop-blur-[3px] pt-12 px-3 pb-4 sm:p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={selectedItem.title}
            onClick={() => setSelectedId(null)}
          >
            <div
              className="w-full sm:max-w-md max-h-[84dvh] bg-white rounded-[28px] overflow-hidden flex flex-col shadow-2xl animate-pact-in"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <p className="text-base font-bold text-slate-900 truncate">{selectedItem.title}</p>
                  <p className="text-xs text-slate-400">
                    Tier {selectedItem.tier} · {selectedItem.targetHorizon}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {selectedItem.imageUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={selectedItem.imageUrl}
                    alt={selectedItem.title}
                    className="w-full h-40 object-cover rounded-2xl border border-slate-100"
                  />
                )}

                <div className="p-4 rounded-2xl bg-slate-50 space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono-num text-xl font-bold text-slate-900">
                      {mask(funded)}
                    </span>
                    <span className="font-mono-num text-xs text-slate-400">
                      of {mask(selectedItem.targetAmount)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200/70 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {selectedItem.status !== 'achieved' && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-slate-500">Add funds</p>
                    <div className="grid grid-cols-4 gap-2">
                      {[1000, 2500, 5000, 10000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => handleQuickFund(selectedItem, amt)}
                          className="py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-xs font-mono-num font-semibold text-slate-800 hover:text-emerald-700"
                        >
                          +{amt / 1000}k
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
                        className="min-w-0 flex-1 px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          handleQuickFund(selectedItem, Number(customFund));
                          setCustomFund('');
                        }}
                        className="shrink-0 px-4 py-2.5 rounded-xl bg-[#0B0F17] text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">Status</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(['funding', 'achieved', 'deferred', 'dreaming'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          updateVisionStatus(selectedItem.id, st);
                          toast({ title: `Marked ${STATUS_LABEL[st]}`, tone: 'info' });
                        }}
                        className={`py-2 rounded-xl text-xs font-semibold ${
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

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <label className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    {selectedItem.imageUrl ? 'Change photo' : 'Add photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handlePhotoUpload(e, (url) =>
                          updateVisionItem(selectedItem.id, { imageUrl: url })
                        )
                      }
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Delete goal?',
                        description: `Remove "${selectedItem.title}"?`,
                        confirmLabel: 'Delete',
                        tone: 'danger',
                      });
                      if (!ok) return;
                      deleteVisionItem(selectedItem.id);
                      setSelectedId(null);
                      toast({ title: 'Removed', tone: 'info' });
                    }}
                    className="text-xs font-semibold text-rose-600 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Clean Create Goal Popup */}
      {createOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-slate-950/50 backdrop-blur-[3px] pt-12 px-3 pb-4 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Add goal"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-[28px] overflow-hidden shadow-2xl animate-pact-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">New Goal</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-3.5">
              <input
                type="text"
                required
                placeholder="Goal (e.g. MacBook Pro, Fridge, Curtains)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  min="0"
                  placeholder={`Target (${currency})`}
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 rounded-xl focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Target month (e.g. Apr 2027)"
                  value={targetHorizon}
                  onChange={(e) => setTargetHorizon(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
                />
              </div>

              <select
                value={tier}
                onChange={(e) => setTier(Number(e.target.value) as 1 | 2 | 3 | 4)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl"
              >
                <option value={1}>Tier 1 · Emergency & Core</option>
                <option value={2}>Tier 2 · Home Basics</option>
                <option value={3}>Tier 3 · Comfort</option>
                <option value={4}>Tier 4 · Luxury & Horizon</option>
              </select>

              <input
                type="text"
                placeholder="Note or funding rule (optional)"
                value={rationale}
                onChange={(e) => setRationale(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
              />

              <label className="w-full py-2.5 px-3.5 rounded-xl bg-slate-50 text-xs font-semibold text-slate-600 flex items-center justify-center gap-1.5 cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                {imageUrl ? 'Photo attached' : 'Attach photo (optional)'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhotoUpload(e, setImageUrl)}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-[#0B0F17] text-white text-sm font-bold"
              >
                Save Goal
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
