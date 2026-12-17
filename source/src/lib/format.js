const number = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2, minimumFractionDigits: 0 });

export const formatNumber = (n) => number.format(n);
export const pkr = (n) => `${n < 0 ? '−' : ''}Rs ${number.format(Math.abs(n))}`;
export const compact = (n) => {
    const a = Math.abs(n);
    const sign = n < 0 ? '−' : '';
    if (a >= 1_000_000)
        return `${sign}${+(a / 1_000_000).toFixed(1)}M`;
    if (a >= 1_000)
        return `${sign}${+(a / 1_000).toFixed(1)}k`;
    return `${sign}${a}`;
};
export const formatDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
export const formatDateTime = (iso) => `${formatDate(iso)}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;

