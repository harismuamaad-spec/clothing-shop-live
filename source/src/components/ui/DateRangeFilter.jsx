import { dayKey, lastDays } from '../../lib/dates.js';

const PRESETS = [
    ['7 days', () => lastDays(7)],
    ['30 days', () => lastDays(30)],
    ['90 days', () => lastDays(90)],
    ['All time', () => ({ from: '', to: '' })],
];

export const rangeIsInvalid = (r) => !!r.from && !!r.to && r.from > r.to;

export function DateRangeFilter({ value, onChange }) {
    return (<div className="flex flex-wrap items-end gap-3">
      <div className="segmented" role="group" aria-label="Quick date range">
        {PRESETS.map(([label, make]) => {
            const r = make();
            const active = r.from === value.from && r.to === value.to;
            return <button type="button" key={label} aria-pressed={active} onClick={() => onChange(r)}>{label}</button>;
        })}
      </div>
      {['from', 'to'].map((k) => (<label key={k} className="flex items-center gap-2 text-xs text-muted">
          {k === 'from' ? 'From' : 'To'}
          <input type="date" className="input w-auto" max={dayKey(new Date())} value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })}/>
        </label>))}
      {rangeIsInvalid(value) && <p className="w-full text-xs text-bad">The "From" date is after the "To" date.</p>}
    </div>);
}

