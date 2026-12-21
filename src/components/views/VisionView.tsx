'use client';

import React, { useState } from 'react';
import { Check, ImagePlus, Link2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { computeVisionSummary, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { VisionItem, VisionTone } from '@/lib/types';

const TONE_BACKDROPS: Record<VisionTone, string> = {
  emerald: 'bg-gradient-to-br from-emerald-900 to-slate-950',
  obsidian: 'bg-gradient-to-br from-slate-800 to-slate-950',
  indigo: 'bg-gradient-to-br from-indigo-900 to-slate-950',
  amber: 'bg-gradient-to-br from-amber-900 to-stone-950',
};

export function VisionView() {
  const {
    state,
    synkItems,
    synkSyncStatus,
    addVisionItem,
    contributeVisionItem,
    deleteVisionItem,
    loadSynkWishlistBridge,
    importSynkItemToVision,
  } = usePact();
  const { toast, updateToast, confirm } = useFeedback();
  const { currency, synkBridgeEnabled, hideBalances } = state.settings;
  const summary = computeVisionSummary(state.visionItems);

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetHorizon, setTargetHorizon] = useState('2027');
  const [imageUrl, setImageUrl] = useState('');
  const [moodTone, setMoodTone] = useState<VisionTone>('emerald');

  const [fundingId, setFundingId] = useState<string | null>(null);
  const [fundAmount, setFundAmount] = useState('');

  const mask = (amount: number, compact = false) =>
    hideBalances ? `${currency} •••••` : formatCurrency(amount, currency, compact);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAddVision = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(targetAmount);
    if (!title.trim() || !Number.isFinite(target) || target < 0) return;

    addVisionItem({
      title: title.trim(),
      tier: 2,
      category: 'Goal',
      targetAmount: target,
      savedAmount: 0,
      targetHorizon: targetHorizon.trim() || '2027',
      status: 'funding',
      rationale: '',
      moodTone,
      imageUrl: imageUrl.trim() || null,
    });
    toast({ title: 'Goal added', description: title.trim(), tone: 'success' });
    setTitle('');
    setTargetAmount('');
    setImageUrl('');
    setShowAdd(false);
  };

  const handleFund = (item: VisionItem) => {
    const amt = Number(fundAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    contributeVisionItem(item.id, amt);
    toast({
      title: 'Added to goal',
      description: `${item.title} · +${formatCurrency(amt, currency)}`,
      tone: 'success',
    });
    setFundingId(null);
    setFundAmount('');
  };

  const handleCheckSynk = async () => {
    const id = toast({ title: 'Checking Synk wishlist...', tone: 'loading' });
    await loadSynkWishlistBridge();
    updateToast(id, { title: 'Synk wishlist updated', tone: 'info' });
  };

  return (
    <div className="space-y-5 max-w-xl mx-auto lg:max-w-3xl">
      {/* Clean Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Vision</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {mask(summary.totalSaved, true)} saved of {mask(summary.totalTarget, true)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="h-9 w-9 rounded-full bg-[#0B0F17] text-white flex items-center justify-center"
          aria-label="Add goal"
        >
          <Plus className="w-4 h-4" />
        </button>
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
              <RefreshCw className={`w-3.5 h-3.5 ${synkSyncStatus === 'loading' ? 'animate-spin' : ''}`} />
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
                          description: `Add to your Vision Board (${formatCurrency(item.target_amount, currency)})?`,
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

      {/* Add Goal Sheet */}
      {showAdd && (
        <form
          onSubmit={handleAddVision}
          className="bg-white rounded-[22px] border border-slate-200/70 p-4 space-y-3 shadow-xs"
        >
          <input
            type="text"
            required
            placeholder="Goal (e.g. Emergency Fund, Standing Cooker)"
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
              placeholder="When (e.g. Q2 2027)"
              value={targetHorizon}
              onChange={(e) => setTargetHorizon(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-slate-50 rounded-xl focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              {imageUrl ? 'Photo added' : 'Add photo'}
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
            <select
              value={moodTone}
              onChange={(e) => setMoodTone(e.target.value as VisionTone)}
              className="px-3 py-2.5 text-xs bg-slate-100 rounded-xl font-medium text-slate-700"
            >
              <option value="emerald">Emerald</option>
              <option value="obsidian">Dark</option>
              <option value="indigo">Indigo</option>
              <option value="amber">Amber</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
          >
            Add Goal
          </button>
        </form>
      )}

      {/* Calm Visual Cards */}
      {state.visionItems.length === 0 ? (
        <div className="bg-white rounded-[22px] border border-slate-200/70 py-12 px-4 text-center shadow-xs">
          <p className="text-sm font-medium text-slate-700">No goals yet</p>
          <p className="text-xs text-slate-400 mt-1">Tap + to pin what you are saving toward.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {state.visionItems.map((item) => {
            const funded = item.status === 'achieved' ? item.targetAmount : item.savedAmount;
            const pct =
              item.targetAmount > 0 ? Math.min(100, Math.round((funded / item.targetAmount) * 100)) : 100;

            return (
              <article
                key={item.id}
                className="bg-white rounded-[24px] border border-slate-200/70 shadow-xs overflow-hidden"
              >
                <div
                  className={`relative h-36 p-4 flex flex-col justify-end text-white ${
                    !item.imageUrl ? TONE_BACKDROPS[item.moodTone] : 'bg-slate-900'
                  }`}
                >
                  {item.imageUrl && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                    </>
                  )}
                  <div className="relative z-10">
                    <p className="text-[11px] text-white/75">{item.targetHorizon}</p>
                    <h2 className="text-base font-bold leading-snug mt-0.5">{item.title}</h2>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num font-semibold text-slate-900">
                        {mask(funded, true)}
                      </span>
                      <span className="font-mono-num text-slate-400">
                        {mask(item.targetAmount, true)} · {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {item.status === 'achieved' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                        <Check className="w-3.5 h-3.5" />
                        Achieved
                      </span>
                    ) : fundingId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="1"
                          value={fundAmount}
                          onChange={(e) => setFundAmount(e.target.value)}
                          className="w-24 px-2.5 py-1 text-xs font-mono-num bg-slate-50 border border-slate-200 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => handleFund(item)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setFundingId(item.id);
                          setFundAmount('1000');
                        }}
                        className="h-8 px-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
                      >
                        Add funds
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Delete goal?',
                          description: `Remove "${item.title}"?`,
                          confirmLabel: 'Delete',
                          tone: 'danger',
                        });
                        if (!ok) return;
                        deleteVisionItem(item.id);
                        toast({ title: 'Removed', tone: 'info' });
                      }}
                      className="p-1.5 text-slate-300 hover:text-rose-500"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
