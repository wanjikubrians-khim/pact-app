'use client';

import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Link2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { computeVisionSummary, formatCurrency } from '@/lib/finance';
import { usePact } from '@/lib/store';
import type { VisionItem, VisionStatus, VisionTone } from '@/lib/types';

const STATUS_LABELS: Record<VisionStatus, string> = {
  dreaming: 'Horizon',
  funding: 'Funding',
  locked: 'Locked',
  achieved: 'Achieved',
  deferred: 'Deferred',
};

const TONE_ACCENTS: Record<VisionTone, string> = {
  pine: 'bg-[#1B4332] text-[#F8F7F4]',
  stone: 'bg-[#2B2925] text-[#F8F7F4]',
  ochre: 'bg-[#7C3F0E] text-[#F8F7F4]',
  slate: 'bg-[#2E3840] text-[#F8F7F4]',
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
  const { currency, synkBridgeEnabled } = state.settings;
  const summary = computeVisionSummary(state.visionItems);

  const [statusFilter, setStatusFilter] = useState<'all' | VisionStatus>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [tier, setTier] = useState<1 | 2 | 3 | 4>(2);
  const [category, setCategory] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetHorizon, setTargetHorizon] = useState('Q2 2027');
  const [rationale, setRationale] = useState('');
  const [moodTone, setMoodTone] = useState<VisionTone>('pine');

  const [fundingId, setFundingId] = useState<string | null>(null);
  const [fundAmount, setFundAmount] = useState('');

  const visibleItems = state.visionItems.filter((item) =>
    statusFilter === 'all' ? true : item.status === statusFilter
  );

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
      targetHorizon: targetHorizon.trim() || '2027',
      status: 'funding',
      rationale: rationale.trim() || 'Intentional capital upgrade.',
      moodTone,
    });

    setTitle('');
    setCategory('');
    setTargetAmount('');
    setRationale('');
    setShowAdd(false);
  };

  const handleFund = (item: VisionItem) => {
    const amt = Number(fundAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    contributeVisionItem(item.id, amt);
    setFundingId(null);
    setFundAmount('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A857B]">
            Tiered Upgrades & Capital Milestones
          </p>
          <h1 className="font-editorial text-4xl text-[#141311] mt-1">Vision Board</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#141311] text-[#F8F7F4] text-xs font-semibold hover:bg-[#2A2824]"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Milestone
        </button>
      </div>

      {/* Vision Summary Bar */}
      <div className="pact-card p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.1em] text-[#8A857B]">Total Vision</p>
          <p className="font-mono-num text-base sm:text-lg font-semibold text-[#141311] mt-1">
            {formatCurrency(summary.totalTarget, currency, true)}
          </p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.1em] text-[#8A857B]">Funded</p>
          <p className="font-mono-num text-base sm:text-lg font-semibold text-[#1B4332] mt-1">
            {formatCurrency(summary.totalSaved, currency, true)}
          </p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.1em] text-[#8A857B]">Achieved</p>
          <p className="font-mono-num text-base sm:text-lg font-semibold text-[#141311] mt-1">
            {summary.achievedCount}
          </p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.1em] text-[#8A857B]">Deferred</p>
          <p className="font-mono-num text-base sm:text-lg font-semibold text-[#9A5012] mt-1">
            {summary.deferredCount}
          </p>
        </div>
      </div>

      {/* Optional Synk Bridge Bar */}
      {synkBridgeEnabled && (
        <div className="pact-card-muted p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#1B4332]" />
              <div>
                <p className="text-xs font-semibold text-[#141311]">Synk Wishlist Bridge</p>
                <p className="text-[11px] text-[#5E5A52]">
                  Optional read-only pull from your shared Supabase account.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadSynkWishlistBridge}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E5E1D8] text-xs font-semibold text-[#141311] hover:bg-[#F8F7F4]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${synkSyncStatus === 'loading' ? 'animate-spin' : ''}`} />
              {synkSyncStatus === 'loading' ? 'Checking...' : 'Check Synk Wishlist'}
            </button>
          </div>

          {synkSyncStatus === 'unavailable' && (
            <p className="text-xs text-[#8A857B]">
              Sign in with your shared Supabase account to pull Synk wishlist items. Pact continues
              working independently without it.
            </p>
          )}

          {synkItems.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {synkItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#E5E1D8]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#141311] truncate">{item.title}</p>
                    <p className="text-[11px] font-mono-num text-[#8A857B]">
                      {formatCurrency(item.target_amount, currency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => importSynkItemToVision(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#141311] text-white text-[11px] font-semibold"
                  >
                    Import
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add Vision Form */}
      {showAdd && (
        <form onSubmit={handleAddVision} className="pact-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#141311]">Add Vision Milestone</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Milestone title (e.g. Standing Desk, Emergency Vault)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            />
            <input
              type="number"
              required
              min="0"
              step="100"
              placeholder={`Target Cost (${currency})`}
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              className="px-3.5 py-2.5 text-sm font-mono-num bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            />
            <select
              value={tier}
              onChange={(e) => setTier(Number(e.target.value) as 1 | 2 | 3 | 4)}
              className="px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            >
              <option value={1}>Tier 1 — Foundation & Safety</option>
              <option value={2}>Tier 2 — Home & Daily Craft</option>
              <option value={3}>Tier 3 — Growth & Distribution</option>
              <option value={4}>Tier 4 — Long-Term Horizon</option>
            </select>
            <input
              type="text"
              placeholder="Target Horizon (e.g. Q2 2027)"
              value={targetHorizon}
              onChange={(e) => setTargetHorizon(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            />
            <input
              type="text"
              placeholder="Category (e.g. Home, Builder Stack)"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            />
            <select
              value={moodTone}
              onChange={(e) => setMoodTone(e.target.value as VisionTone)}
              className="px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            >
              <option value="pine">Tone: Deep Pine</option>
              <option value="stone">Tone: Warm Charcoal</option>
              <option value="ochre">Tone: Burnished Ochre</option>
              <option value="slate">Tone: Architectural Slate</option>
            </select>
            <input
              type="text"
              placeholder="Why this matters (discipline rationale)"
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              className="sm:col-span-2 px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E5E1D8] rounded-xl focus:outline-none focus:border-[#141311]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#5E5A52]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#141311] text-white text-xs font-semibold"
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
            className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              statusFilter === st
                ? 'bg-[#141311] text-[#F8F7F4] border-[#141311]'
                : 'bg-white text-[#5E5A52] border-[#E5E1D8] hover:text-[#141311]'
            }`}
          >
            {st === 'all' ? 'All Milestones' : STATUS_LABELS[st]}
          </button>
        ))}
      </div>

      {/* Editorial Vision Grid */}
      {visibleItems.length === 0 ? (
        <div className="pact-card p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[#141311]">Your vision board is empty.</p>
          <p className="text-xs text-[#8A857B]">
            Add your first capital milestone or tiered upgrade to start tracking progress.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleItems.map((item) => {
          const pct =
            item.targetAmount > 0
              ? Math.min(
                  100,
                  Math.round(
                    ((item.status === 'achieved' ? item.targetAmount : item.savedAmount) /
                      item.targetAmount) *
                      100
                  )
                )
              : 100;

          return (
            <article key={item.id} className="pact-card overflow-hidden flex flex-col justify-between">
              {/* Architectural Editorial Header */}
              <div className={`px-5 py-5 ${TONE_ACCENTS[item.moodTone]}`}>
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] opacity-80">
                  <span>
                    Tier {item.tier} · {item.category}
                  </span>
                  <span className="font-mono-num">{item.targetHorizon}</span>
                </div>
                <h2 className="font-editorial text-3xl mt-2 leading-tight">{item.title}</h2>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <p className="text-xs text-[#5E5A52] leading-relaxed">{item.rationale}</p>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-mono-num font-semibold text-[#141311]">
                      {formatCurrency(
                        item.status === 'achieved' ? item.targetAmount : item.savedAmount,
                        currency
                      )}
                    </span>
                    <span className="font-mono-num text-[#8A857B]">
                      of {formatCurrency(item.targetAmount, currency)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F1EFEA] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1B4332] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="pt-3 border-t border-[#E5E1D8] flex flex-wrap items-center justify-between gap-2">
                  {item.status === 'achieved' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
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
                        className="w-28 px-2.5 py-1 text-xs font-mono-num bg-[#F8F7F4] border border-[#E5E1D8] rounded-lg focus:outline-none focus:border-[#141311]"
                      />
                      <button
                        type="button"
                        onClick={() => handleFund(item)}
                        className="px-2.5 py-1 rounded-lg bg-[#1B4332] text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setFundingId(null)}
                        className="px-1.5 py-1 text-xs text-[#5E5A52]"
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
                        className="px-3 py-1.5 rounded-lg bg-[#141311] text-white text-xs font-semibold hover:bg-[#2A2824]"
                      >
                        + Fund
                      </button>
                      <select
                        value={item.status}
                        onChange={(e) =>
                          updateVisionStatus(item.id, e.target.value as VisionStatus)
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#F8F7F4] border border-[#E5E1D8] text-xs font-medium text-[#5E5A52]"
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
                    onClick={() => deleteVisionItem(item.id)}
                    className="p-1.5 rounded-lg text-[#A39E93] hover:text-[#991B1B] hover:bg-[#FCECEC]"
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
