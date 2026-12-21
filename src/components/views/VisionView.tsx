'use client';

import React, { useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ImagePlus,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { computeVisionSummary, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
import { useFeedback } from '@/components/ui/FeedbackProvider';
import type { VisionItem, VisionStatus, VisionTone } from '@/lib/types';

const STATUS_LABELS: Record<VisionStatus, string> = {
  dreaming: 'Horizon',
  funding: 'Funding',
  locked: 'Locked',
  achieved: 'Achieved',
  deferred: 'Deferred',
};

const TONE_BACKDROPS: Record<VisionTone, string> = {
  emerald:
    'bg-[radial-gradient(120%_100%_at_90%_0%,rgba(16,185,129,0.45),transparent_55%),linear-gradient(145deg,#064E3B_0%,#0B1320_100%)]',
  obsidian:
    'bg-[radial-gradient(120%_100%_at_85%_10%,rgba(148,163,184,0.28),transparent_55%),linear-gradient(145deg,#1E293B_0%,#090D16_100%)]',
  indigo:
    'bg-[radial-gradient(120%_100%_at_90%_0%,rgba(99,102,241,0.5),transparent_55%),linear-gradient(145deg,#312E81_0%,#0F172A_100%)]',
  amber:
    'bg-[radial-gradient(120%_100%_at_90%_0%,rgba(245,158,11,0.45),transparent_55%),linear-gradient(145deg,#78350F_0%,#1C1917_100%)]',
};

export function VisionView() {
  const {
    state,
    synkItems,
    synkSyncStatus,
    addVisionItem,
    contributeVisionItem,
    updateVisionStatus,
    deleteVisionItem,
    loadSynkWishlistBridge,
    importSynkItemToVision,
  } = usePact();
  const { toast, updateToast, confirm } = useFeedback();
  const { currency, synkBridgeEnabled } = state.settings;
  const summary = computeVisionSummary(state.visionItems);

  const [statusFilter, setStatusFilter] = useState<'all' | VisionStatus>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [tier, setTier] = useState<1 | 2 | 3 | 4>(2);
  const [category, setCategory] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [monthlyContribution, setMonthlyContribution] = useState('');
  const [targetHorizon, setTargetHorizon] = useState('Q2 2027');
  const [rationale, setRationale] = useState('');
  const [moodTone, setMoodTone] = useState<VisionTone>('emerald');
  const [imageUrl, setImageUrl] = useState('');

  const [fundingId, setFundingId] = useState<string | null>(null);
  const [fundAmount, setFundAmount] = useState('');

  const visibleItems = state.visionItems.filter((item) =>
    statusFilter === 'all' ? true : item.status === statusFilter
  );

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddVision = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(targetAmount);
    if (!title.trim() || !Number.isFinite(target) || target < 0) return;

    addVisionItem({
      title: title.trim(),
      tier,
      category: category.trim() || 'Milestone',
      targetAmount: target,
      savedAmount: 0,
      monthlyContribution: Number(monthlyContribution) > 0 ? Number(monthlyContribution) : undefined,
      targetHorizon: targetHorizon.trim() || '2027',
      status: 'funding',
      rationale: rationale.trim() || 'Intentional capital upgrade.',
      moodTone,
      imageUrl: imageUrl.trim() || null,
    });
    toast({
      title: 'Milestone pinned to board',
      description: `${title.trim()} · Target ${formatCurrency(target, currency)}.`,
      tone: 'success',
    });

    setTitle('');
    setCategory('');
    setTargetAmount('');
    setMonthlyContribution('');
    setRationale('');
    setImageUrl('');
    setShowAdd(false);
  };

  const handleFund = (item: VisionItem) => {
    const amt = Number(fundAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    contributeVisionItem(item.id, amt);
    toast({
      title: 'Milestone funded',
      description: `+${formatCurrency(amt, currency)} allocated to ${item.title}.`,
      tone: 'success',
    });
    setFundingId(null);
    setFundAmount('');
  };

  const handleCheckSynk = async () => {
    const id = toast({
      title: 'Checking Synk wishlist...',
      description: 'Querying your shared Supabase account.',
      tone: 'loading',
    });
    await loadSynkWishlistBridge();
    updateToast(id, {
      title: 'Synk wishlist check complete',
      description: 'Review available items below to import into your Vision Board.',
      tone: 'info',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">
            Tiered Upgrades & Life Capital
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Vision Board
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
        >
          <Plus className="w-3.5 h-3.5" />
          Pin Milestone
        </button>
      </div>

      {/* Vision Summary Bar */}
      <div className="pact-card p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Total Vision
          </p>
          <p className="font-mono-num text-base sm:text-xl font-bold text-slate-900 mt-1">
            {formatCurrency(summary.totalTarget, currency, true)}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Funded</p>
          <p className="font-mono-num text-base sm:text-xl font-bold text-emerald-600 mt-1">
            {formatCurrency(summary.totalSaved, currency, true)}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Achieved</p>
          <p className="font-mono-num text-base sm:text-xl font-bold text-slate-900 mt-1">
            {summary.achievedCount}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Completion
          </p>
          <p className="font-mono-num text-base sm:text-xl font-bold text-indigo-600 mt-1">
            {summary.completionPercent}%
          </p>
        </div>
      </div>

      {/* Optional Synk Bridge Bar */}
      {synkBridgeEnabled && (
        <div className="pact-card p-4 bg-slate-50/90 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-indigo-50 flex items-center justify-center">
                <Link2 className="w-4 h-4 text-indigo-600" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">Synk Wishlist Bridge</p>
                <p className="text-[11px] text-slate-500">
                  Pull wishlist items from your shared Supabase account into Pact.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCheckSynk}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${synkSyncStatus === 'loading' ? 'animate-spin' : ''}`}
              />
              {synkSyncStatus === 'loading' ? 'Checking...' : 'Check Synk Wishlist'}
            </button>
          </div>

          {synkSyncStatus === 'unavailable' && (
            <p className="text-xs text-slate-500">
              Sign in with your shared Supabase account to pull Synk wishlist items.
            </p>
          )}

          {synkItems.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {synkItems.map((item) => {
                const alreadyImported = state.visionItems.some(
                  (v) => v.synkWishlistId === item.id
                );
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{item.title}</p>
                      <p className="text-[11px] font-mono-num text-slate-500">
                        {formatCurrency(item.target_amount, currency)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={alreadyImported}
                      onClick={async () => {
                        const ok = await confirm({
                          title: `Import "${item.title}"?`,
                          description: `Import this Synk wishlist item (${formatCurrency(item.target_amount, currency)}) into your Pact Vision Board?`,
                          confirmLabel: 'Import Milestone',
                          tone: 'emerald',
                        });
                        if (!ok) return;
                        importSynkItemToVision(item);
                        toast({
                          title: 'Wishlist item imported',
                          description: `"${item.title}" is now pinned on your Vision Board.`,
                          tone: 'success',
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold disabled:bg-emerald-50 disabled:text-emerald-700"
                    >
                      {alreadyImported ? 'Imported' : 'Import'}
                      {!alreadyImported && <ArrowUpRight className="w-3 h-3" />}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Vision Form */}
      {showAdd && (
        <form onSubmit={handleAddVision} className="pact-card p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Pin New Vision Milestone</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Milestone title (e.g. Standing Cooker, Emergency Vault)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
            />
            <input
              type="number"
              required
              min="0"
              step="100"
              placeholder={`Target Cost (${currency})`}
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
            />
            <select
              value={tier}
              onChange={(e) => setTier(Number(e.target.value) as 1 | 2 | 3 | 4)}
              className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
            >
              <option value={1}>Tier 1 — Foundation & Safety</option>
              <option value={2}>Tier 2 — Home & Daily Craft</option>
              <option value={3}>Tier 3 — Growth & Builder Stack</option>
              <option value={4}>Tier 4 — Freedom Horizon</option>
            </select>
            <input
              type="number"
              min="0"
              step="100"
              placeholder={`Monthly Pace (${currency}/mo, optional)`}
              value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(e.target.value)}
              className="px-3.5 py-2.5 text-sm font-mono-num bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
            />
            <input
              type="text"
              placeholder="Category (e.g. Home, Distribution)"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
            />
            <input
              type="text"
              placeholder="Target Horizon (e.g. Q3 2027)"
              value={targetHorizon}
              onChange={(e) => setTargetHorizon(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
            />
            <div className="flex gap-2">
              <input
                type="url"
                placeholder="Cover image URL (optional)"
                value={imageUrl.startsWith('data:') ? '' : imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
              />
              <label className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
            <select
              value={moodTone}
              onChange={(e) => setMoodTone(e.target.value as VisionTone)}
              className="px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
            >
              <option value="emerald">Backdrop: Deep Emerald</option>
              <option value="obsidian">Backdrop: Midnight Carbon</option>
              <option value="indigo">Backdrop: Electric Indigo</option>
              <option value="amber">Backdrop: Warm Amber</option>
            </select>
            <input
              type="text"
              placeholder="Why this upgrade matters..."
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              className="sm:col-span-2 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              Pin to Board
            </button>
          </div>
        </form>
      )}

      {/* Status Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['all', 'funding', 'achieved', 'deferred', 'dreaming'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              statusFilter === st
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
            }`}
          >
            {st === 'all' ? 'All Milestones' : STATUS_LABELS[st]}
          </button>
        ))}
      </div>

      {/* Living Visual Vision Grid */}
      {visibleItems.length === 0 ? (
        <div className="pact-card p-12 text-center space-y-3">
          <p className="text-sm font-bold text-slate-800">Your vision board is empty</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Pin real photos and capital milestones across Tiers 1 to 4. Fund them incrementally and
            watch your discipline turn into tangible life upgrades.
          </p>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Pin First Milestone
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleItems.map((item) => {
            const funded = item.status === 'achieved' ? item.targetAmount : item.savedAmount;
            const remaining = Math.max(0, item.targetAmount - funded);
            const pct =
              item.targetAmount > 0 ? Math.min(100, Math.round((funded / item.targetAmount) * 100)) : 100;
            const monthsEta =
              item.monthlyContribution && item.monthlyContribution > 0 && remaining > 0
                ? Math.ceil(remaining / item.monthlyContribution)
                : null;

            return (
              <article
                key={item.id}
                className="pact-card pact-card-interactive overflow-hidden flex flex-col justify-between"
              >
                {/* Visual Cover Hero */}
                <div
                  className={`relative h-44 p-5 flex flex-col justify-between text-white overflow-hidden ${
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
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-slate-950/20" />
                    </>
                  )}

                  <div className="relative z-10 flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-full bg-black/35 backdrop-blur-md border border-white/15 text-[10px] font-bold uppercase tracking-wider text-white">
                      Tier {item.tier} · {item.category}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-black/35 backdrop-blur-md border border-white/15 font-mono-num text-[10px] font-semibold text-white">
                      {item.targetHorizon}
                    </span>
                  </div>

                  <div className="relative z-10">
                    <h2 className="text-xl font-extrabold tracking-tight leading-snug">
                      {item.title}
                    </h2>
                    {monthsEta && (
                      <p className="text-[11px] text-emerald-300 font-medium mt-0.5">
                        At {formatCurrency(item.monthlyContribution ?? 0, currency, true)}/mo ·{' '}
                        {monthsEta} {monthsEta === 1 ? 'month' : 'months'} to target
                      </p>
                    )}
                  </div>
                </div>

                {/* Body */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <p className="text-xs text-slate-500 leading-relaxed">{item.rationale}</p>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-mono-num font-bold text-slate-900">
                        {formatCurrency(funded, currency)}
                      </span>
                      <span className="font-mono-num text-slate-400">
                        of {formatCurrency(item.targetAmount, currency)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    {item.status === 'achieved' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        Achieved
                      </span>
                    ) : fundingId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="1"
                          step="100"
                          placeholder="Amount"
                          value={fundAmount}
                          onChange={(e) => setFundAmount(e.target.value)}
                          className="w-28 px-2.5 py-1.5 text-xs font-mono-num bg-slate-50 border border-slate-200 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => handleFund(item)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => setFundingId(null)}
                          className="px-1.5 py-1 text-xs text-slate-500"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setFundingId(item.id);
                            setFundAmount('1000');
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                        >
                          + Fund
                        </button>
                        <select
                          value={item.status}
                          onChange={(e) =>
                            updateVisionStatus(item.id, e.target.value as VisionStatus)
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600"
                          aria-label={`Status for ${item.title}`}
                        >
                          <option value="dreaming">Horizon</option>
                          <option value="funding">Funding</option>
                          <option value="locked">Locked</option>
                          <option value="deferred">Deferred</option>
                          <option value="achieved">Achieved</option>
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Delete vision milestone?',
                          description: `Remove "${item.title}" from your Vision Board?`,
                          confirmLabel: 'Delete',
                          tone: 'danger',
                        });
                        if (!ok) return;
                        deleteVisionItem(item.id);
                        toast({ title: 'Milestone removed', description: item.title, tone: 'info' });
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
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
