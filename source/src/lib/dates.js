
const pad = (n) => String(n).padStart(2, '0');

/** Calendar date in the viewer's own time zone, as YYYY-MM-DD. */
export const dayKey = (d) => {
    const x = typeof d === 'string' ? new Date(d) : d;
    return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

export const fromKey = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
};

export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

export const lastDays = (n) => ({ from: dayKey(addDays(new Date(), -(n - 1))), to: dayKey(new Date()) });

export const inRange = (sales, range) => sales.filter((s) => {
    const k = dayKey(s.saleDate);
    return (!range.from || k >= range.from) && (!range.to || k <= range.to);
});

/** Groups sales by day, week or month depending on how long the range is. Empty periods stay in as zeros. */
export function timeBuckets(sales, range) {
    const keys = sales.map((s) => dayKey(s.saleDate)).sort();
    const from = range.from || keys[0];
    const to = range.to || dayKey(new Date());
    if (!from || from > to)
        return { unit: 'day', buckets: [] };
    const span = Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86400000) + 1;
    const unit = span <= 31 ? 'day' : span <= 186 ? 'week' : 'month';
    const short = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const groups = new Map();
    const keyFor = (d) => {
        if (unit === 'month')
            return dayKey(d).slice(0, 7);
        if (unit === 'week')
            return dayKey(addDays(d, -((d.getDay() + 6) % 7)));
        return dayKey(d);
    };
    for (let d = fromKey(from); dayKey(d) <= to; d = addDays(d, 1)) {
        const k = keyFor(d);
        if (!groups.has(k)) {
            const label = unit === 'month' ? d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }) : short(unit === 'week' ? fromKey(k) : d);
            groups.set(k, { label, revenue: 0, profit: 0, units: 0 });
        }
    }
    for (const s of sales) {
        const k = dayKey(s.saleDate);
        if (k < from || k > to)
            continue;
        const b = groups.get(keyFor(fromKey(k)));
        if (!b)
            continue;
        b.revenue = (Math.round(b.revenue * 100) + Math.round(s.totalAmount * 100)) / 100;
        b.profit = (Math.round(b.profit * 100) + Math.round(s.totalProfit * 100)) / 100;
        b.units += s.quantity;
    }
    return { unit, buckets: [...groups.values()] };
}

