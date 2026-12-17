import { useEffect, useRef, useState } from 'react';
import { EmptyState } from '../ui/index.jsx';
import { compact } from '../../lib/format.js';

function useWidth() {
    const ref = useRef(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const el = ref.current;
        if (!el)
            return;
        setWidth(el.clientWidth);
        const observer = new ResizeObserver(() => setWidth(el.clientWidth));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return [ref, width];
}

function niceTicks(min, max, count = 4) {
    if (max === min)
        max = min + 1;
    const raw = (max - min) / count;
    const power = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw);
    const ticks = [];
    for (let v = Math.floor(min / step) * step; v < max + step - 1e-9; v += step)
        ticks.push(Math.round(v * 100) / 100);
    return ticks;
}

/** Line or column chart over time, with a hover tooltip. */
export function TrendChart({ points, kind, format, name, color = 'var(--series-1)', height = 240 }) {
    const [ref, width] = useWidth();
    const [hover, setHover] = useState(null);
    const empty = !points.some((p) => p.value !== 0);
    const left = 44, right = 10, top = 10, bottom = 26;
    const inner = Math.max(0, width - left - right);
    const ticks = niceTicks(Math.min(0, ...points.map((p) => p.value)), Math.max(0, ...points.map((p) => p.value)));
    const low = ticks[0], high = ticks[ticks.length - 1];
    const y = (v) => top + (1 - (v - low) / (high - low)) * (height - top - bottom);
    const slot = inner / Math.max(1, points.length);
    const x = (i) => left + slot * (i + 0.5);
    const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(inner / 62))));
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join('');
    const active = hover === null ? null : points[hover];
    return (<div ref={ref} className="relative w-full" style={{ minHeight: height }}>
      {empty ? <EmptyState title="No sales in this period" text="Record a sale or widen the date range to see the chart."/> : width > 0 && (<svg width={width} height={height} role="img" aria-label={`${name} chart`} data-chart={name} onPointerLeave={() => setHover(null)} onPointerMove={(e) => {
                const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / slot);
                setHover(i >= 0 && i < points.length ? i : null);
            }}>
          {ticks.map((t) => (<g key={t}>
              <line x1={left} x2={width - right} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--axis)' : 'var(--grid)'}/>
              <text x={left - 8} y={y(t) + 4} textAnchor="end" className="tick">{compact(t)}</text>
            </g>))}
          {points.map((p, i) => (i % every === 0 ? <text key={i} x={x(i)} y={height - 8} textAnchor="middle" className="tick">{p.label}</text> : null))}
          {kind === 'line' ? (<>
              <path d={`${path}L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={color} opacity={0.08}/>
              <path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round"/>
              {points.length === 1 && <circle cx={x(0)} cy={y(points[0].value)} r={4} fill={color}/>}
            </>) : (points.map((p, i) => {
                const w = Math.max(2, Math.min(24, slot - 3));
                const h = Math.abs(y(p.value) - y(0));
                return <rect key={i} x={x(i) - w / 2} y={Math.min(y(p.value), y(0))} width={w} height={h} rx={Math.min(3, h / 2)} fill={p.value < 0 ? 'var(--bad)' : color} opacity={hover === null || hover === i ? 1 : 0.55}/>;
            }))}
          {hover !== null && kind === 'line' && (<>
              <line x1={x(hover)} x2={x(hover)} y1={top} y2={height - bottom} stroke="var(--axis)" strokeDasharray="3 3"/>
              <circle cx={x(hover)} cy={y(points[hover].value)} r={4.5} fill={color} stroke="var(--surface)" strokeWidth={2}/>
            </>)}
        </svg>)}
      {active && !empty && (<div className="tooltip" style={{ left: Math.min(Math.max(x(hover), 70), width - 70) }}>
          <span>{active.label}</span>
          <strong>{format(active.value)}</strong>
        </div>)}
    </div>);
}

/** Horizontal bars, one per category. Values are written beside each bar. */
export function BarList({ rows, format, name }) {
    const max = Math.max(0, ...rows.map((r) => r.value));
    if (!rows.length || max === 0)
        return <EmptyState title="No sales in this period" text="Category totals appear once a sale is recorded."/>;
    return (<ul className="space-y-2.5" aria-label={name} data-chart={name}>
      {rows.map((r) => (<li key={r.label} className="grid grid-cols-[5.5rem_1fr_6.5rem] items-center gap-2 text-xs" title={`${r.label}: ${format(r.value)}${r.detail ? `, ${r.detail}` : ''}`}>
          <span className="text-ink-2">{r.label}</span>
          <span className="h-4"><span className="bar" style={{ width: `${(r.value / max) * 100}%` }}/></span>
          <span className="text-right font-medium tabular-nums">{format(r.value)}</span>
        </li>))}
    </ul>);
}

export function Donut({ slices, unit, name }) {
    const [hover, setHover] = useState(null);
    const shown = slices.filter((s) => s.value > 0);
    const total = shown.reduce((t, s) => t + s.value, 0);
    if (!total)
        return <EmptyState title="Nothing to show" text="Add products with stock to see how it is spread across categories."/>;
    const R = 70, C = 2 * Math.PI * R;
    let offset = 0;
    const focus = shown.find((s) => s.label === hover);
    return (<div className="flex flex-wrap items-center justify-center gap-6" data-chart={name}>
      <svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label={name}>
        {shown.map((s) => {
            const length = (s.value / total) * C;
            const circle = (<circle key={s.label} cx="90" cy="90" r={R} fill="none" stroke={s.color} strokeWidth={hover === s.label ? 30 : 26} strokeDasharray={`${Math.max(0.5, length - (shown.length > 1 ? 2 : 0))} ${C}`} strokeDashoffset={-offset} transform="rotate(-90 90 90)" onPointerEnter={() => setHover(s.label)} onPointerLeave={() => setHover(null)}>
              <title>{`${s.label}: ${s.value} ${unit}`}</title>
            </circle>);
            offset += length;
            return circle;
        })}
        <text x="90" y="88" textAnchor="middle" className="donut-value">{focus ? focus.value : total}</text>
        <text x="90" y="106" textAnchor="middle" className="tick">{focus ? focus.label : unit}</text>
      </svg>
      <ul className="min-w-40 flex-1 space-y-1 text-xs">
        {shown.map((s) => (<li key={s.label} className="flex items-center gap-2" onPointerEnter={() => setHover(s.label)} onPointerLeave={() => setHover(null)}>
            <span aria-hidden className="size-2.5 rounded-sm" style={{ background: s.color }}/>
            <span className="flex-1 text-ink-2">{s.label}</span>
            <span className="tabular-nums font-medium">{s.value}</span>
            <span className="w-10 text-right tabular-nums text-muted">{Math.round((s.value / total) * 100)}%</span>
          </li>))}
      </ul>
    </div>);
}

