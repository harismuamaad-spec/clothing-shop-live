import { CATEGORIES } from '../constants.js';

/** Money is added in paisa (whole numbers) so that decimals never drift. */
const toPaisa = (rupees) => Math.round(rupees * 100);

export const sumMoney = (values) => values.reduce((total, v) => total + toPaisa(v), 0) / 100;
export const sum = (values) => values.reduce((total, v) => total + v, 0);

export const saleAmount = (sellingPrice, quantity) => (toPaisa(sellingPrice) * quantity) / 100;
export const saleProfit = (sellingPrice, buyingPrice, quantity) => ((toPaisa(sellingPrice) - toPaisa(buyingPrice)) * quantity) / 100;

/** IF remaining = 0 → Out of Stock; ELSE IF remaining < threshold → Reorder; ELSE OK. */
export function stockStatus(remaining, threshold) {
    if (remaining === 0)
        return 'Out of Stock';
    if (remaining < threshold)
        return 'Reorder';
    return 'OK';
}

export function buildProductViews(products, sales, threshold) {
    const byProduct = new Map();
    for (const sale of sales) {
        const list = byProduct.get(sale.productId);
        if (list)
            list.push(sale);
        else
            byProduct.set(sale.productId, [sale]);
    }
    return products.map((product) => {
        const own = byProduct.get(product.id) ?? [];
        const quantitySold = sum(own.map((s) => s.quantity));
        const remainingStock = product.initialStock - quantitySold;
        return {
            ...product,
            quantitySold,
            remainingStock,
            totalSales: sumMoney(own.map((s) => s.totalAmount)),
            totalProfit: sumMoney(own.map((s) => s.totalProfit)),
            status: stockStatus(remainingStock, threshold),
        };
    });
}

export function totals(sales) {
    return {
        revenue: sumMoney(sales.map((s) => s.totalAmount)),
        profit: sumMoney(sales.map((s) => s.totalProfit)),
        items: sum(sales.map((s) => s.quantity)),
        count: sales.length,
    };
}

export function categoryRows(products, sales) {
    return CATEGORIES.map((category) => {
        const s = sales.filter((x) => x.category === category);
        const p = products.filter((x) => x.category === category);
        const t = totals(s);
        return { category, units: t.items, revenue: t.revenue, profit: t.profit, products: p.length, stock: sum(p.map((x) => x.remainingStock)) };
    });
}

/** Ranked by units sold, then revenue. Categories with no products and no sales are left out. */
export function bestAndLowestCategory(rows) {
    const active = rows.filter((r) => r.products > 0 || r.units > 0).sort((a, b) => b.units - a.units || b.revenue - a.revenue);
    if (!active.some((r) => r.units > 0))
        return { best: undefined, lowest: undefined };
    return { best: active[0], lowest: active.length > 1 ? active[active.length - 1] : undefined };
}

export function topProducts(sales, limit = 5) {
    const map = new Map();
    for (const s of sales) {
        const row = map.get(s.productId) ?? { productId: s.productId, name: s.productName, size: s.size, units: 0, revenue: 0 };
        row.units += s.quantity;
        row.revenue = sumMoney([row.revenue, s.totalAmount]);
        row.name = s.productName;
        map.set(s.productId, row);
    }
    return [...map.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue).slice(0, limit);
}


/** Sales saved before channels existed have no channel, and count as in-store. */
export const isOnline = (sale) => sale.channel === 'online';

export function channelSplit(sales) {
    const online = totals(sales.filter(isOnline));
    const store = totals(sales.filter((s) => !isOnline(s)));
    const revenue = sumMoney([online.revenue, store.revenue]);
    return { store, online, onlineShare: revenue ? (online.revenue / revenue) * 100 : 0 };
}
