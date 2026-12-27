"use client";

import { useId } from "react";

export type MetricPoint = { label: string; value: number | null };

export function MetricSparkline({
  points, description, color, formatValue = (value) => value.toLocaleString("en-IN"),
  className = "h-10 w-[75px] shrink-0 self-end", animationPrefix, delay = 0,
}: {
  points: readonly MetricPoint[];
  description: string;
  color: string;
  formatValue?: (value: number) => string;
  className?: string;
  animationPrefix: string;
  delay?: number;
}) {
  const gradient = useId();
  const max = Math.max(0, ...points.map(({ value }) => value ?? 0)) || 1;
  const positions = points.map(({ value }, index) => value === null ? null : ({
    x: 2 + (index * 96) / Math.max(points.length - 1, 1),
    y: 39 - (value / max) * 34,
  }));
  const path = positions.map((point, index) => point
    ? `${positions[index - 1] ? "L" : "M"}${point.x} ${point.y}`
    : "").join(" ");
  const continuous = positions.length > 1 && positions.every(Boolean);
  const summary = points.map(({ label, value }) => `${label}: ${value === null ? "no data" : formatValue(value)}`).join(", ");
  const detail = `${description}. ${summary}`;

  return (
    <svg viewBox="0 0 100 44" preserveAspectRatio="none" className={className} role="img" aria-label={detail}>
      <title>{detail}</title>
      {continuous && (
        <>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity=".38" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${path} L98 43 L2 43 Z`} fill={`url(#${gradient})`} className={`${animationPrefix}-fill`} style={{ animationDelay: `${delay}ms` }} />
        </>
      )}
      <path d={path || "M2 39 L98 39"} fill="none" stroke={path ? color : "#525861"} strokeWidth="2.3"
        strokeLinecap="round" strokeLinejoin="round" pathLength={1} className={`${animationPrefix}-line`} style={{ animationDelay: `${delay}ms` }} />
      {!continuous && positions.map((point, index) => point && !positions[index - 1] && !positions[index + 1]
        ? <circle key={points[index].label} cx={point.x} cy={point.y} r="2.4" fill={color} />
        : null)}
    </svg>
  );
}
