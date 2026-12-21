'use client';

import React, { useState } from 'react';
import type { DailySpendPoint } from '@/lib/finance';
import { formatCurrency } from '@/lib/finance';

interface DisciplineRingProps {
  score: number;
  grade: string;
  size?: number;
}

export function DisciplineRing({ score, grade, size = 116 }: DisciplineRingProps) {
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 80
      ? '#10B981'
      : clamped >= 60
        ? '#4F46E5'
        : clamped > 0
          ? '#F59E0B'
          : '#CBD5E1';

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono-num text-2xl font-bold tracking-tight text-slate-900">
          {clamped > 0 ? clamped : '--'}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          {grade}
        </span>
      </div>
    </div>
  );
}

interface SpendVelocityChartProps {
  points: DailySpendPoint[];
  currency: string;
}

export function SpendVelocityChart({ points, currency }: SpendVelocityChartProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="h-36 flex flex-col items-center justify-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center px-4">
        <p className="text-xs font-semibold text-slate-600">Spend velocity curve awaits data</p>
        <p className="text-[11px] text-slate-400 mt-1">
          Log your first outflow to plot cumulative burn across the month.
        </p>
      </div>
    );
  }

  const width = 460;
  const height = 140;
  const padX = 14;
  const padY = 16;
  const maxVal = Math.max(...points.map((p) => p.cumulative), 1);

  const coords = points.map((pt, i) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (i / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - (pt.cumulative / maxVal) * (height - padY * 2);
    return { x, y, pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`
      : '';

  const hovered = activeIdx !== null ? coords[activeIdx] : coords[coords.length - 1];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500">
          {hovered.pt.date} · Day spend{' '}
          <strong className="font-mono-num text-slate-900">
            {formatCurrency(hovered.pt.outflow, currency)}
          </strong>
        </span>
        <span className="font-mono-num font-semibold text-emerald-700">
          Total {formatCurrency(hovered.pt.cumulative, currency)}
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
        <defs>
          <linearGradient id="pactBurnFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {areaPath && <path d={areaPath} fill="url(#pactBurnFill)" />}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#059669"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {coords.map((c, idx) => {
          const isSelected = activeIdx === idx || (activeIdx === null && idx === coords.length - 1);
          return (
            <g
              key={c.pt.date}
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(idx)}
              className="cursor-pointer"
            >
              <circle cx={c.x} cy={c.y} r="14" fill="transparent" />
              <circle
                cx={c.x}
                cy={c.y}
                r={isSelected ? 5 : 3.2}
                fill={isSelected ? '#059669' : '#FFFFFF'}
                stroke="#059669"
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface ProportionalSegment {
  id: string;
  label: string;
  amount: number;
  color: string;
}

export function ProportionalBar({
  segments,
  total,
}: {
  segments: ProportionalSegment[];
  total: number;
}) {
  if (total <= 0 || segments.length === 0) {
    return <div className="h-3 w-full rounded-full bg-slate-100" />;
  }

  return (
    <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5 p-0.5">
      {segments.map((seg) => {
        const pct = Math.max(0, Math.min(100, (seg.amount / total) * 100));
        if (pct <= 0) return null;
        return (
          <div
            key={seg.id}
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, backgroundColor: seg.color }}
            title={`${seg.label}: ${pct.toFixed(1)}%`}
          />
        );
      })}
    </div>
  );
}
