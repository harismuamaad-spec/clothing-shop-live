import { buildProductViews, saleAmount, saleProfit } from './calculations.js';
import { MAX_QTY, validateProduct } from './validation.js';

const fail = (error, fields) => ({ ok: false, error, fields });
const code = (prefix, n) => `${prefix}-${String(n).padStart(4, '0')}`;

const parsed = (i) => ({
    name: i.name.trim(),
    category: i.category,
    size: i.size,
    initialStock: Number(i.initialStock),
    buyingPrice: Number(i.buyingPrice),
    sellingPrice: Number(i.sellingPrice),
});

export function addProduct(data, input, now = new Date()) {
    const fields = validateProduct(input, data.products);
    if (Object.keys(fields).length)
        return fail('Please correct the highlighted fields.', fields);
    const id = code('P', data.nextProductNo);
    const stamp = now.toISOString();
    return {
        ok: true,
        value: id,
        data: { ...data, nextProductNo: data.nextProductNo + 1, products: [...data.products, { id, ...parsed(input), createdAt: stamp, updatedAt: stamp }] },
    };
}

export function updateProduct(data, id, input, now = new Date()) {
    const existing = data.products.find((p) => p.id === id);
    if (!existing)
        return fail('This product no longer exists.');
    const sold = buildProductViews([existing], data.sales, data.settings.lowStockThreshold)[0].quantitySold;
    const fields = validateProduct(input, data.products, id, sold);
    if (Object.keys(fields).length)
        return fail('Please correct the highlighted fields.', fields);
    // Sales are deliberately left untouched: they keep the prices charged on the day.
    const products = data.products.map((p) => (p.id === id ? { ...p, ...parsed(input), updatedAt: now.toISOString() } : p));
    return { ok: true, value: undefined, data: { ...data, products } };
}

export function restockProduct(data, id, quantity, now = new Date()) {
    const existing = data.products.find((p) => p.id === id);
    if (!existing)
        return fail('This product no longer exists.');
    if (!Number.isInteger(quantity) || quantity < 1)
        return fail('Enter a whole number of 1 or more.');
    if (existing.initialStock + quantity > MAX_QTY)
        return fail('That quantity is too large.');
    const products = data.products.map((p) => (p.id === id ? { ...p, initialStock: p.initialStock + quantity, updatedAt: now.toISOString() } : p));
    return { ok: true, value: undefined, data: { ...data, products } };
}

export function deleteProduct(data, id) {
    if (!data.products.some((p) => p.id === id))
        return fail('This product no longer exists.');
    // Past sales stay in the history so revenue and profit do not change.
    return { ok: true, value: undefined, data: { ...data, products: data.products.filter((p) => p.id !== id) } };
}

export function recordSale(data, productId, quantity, requestId, expectedPrice, channel = 'store', now = new Date()) {
    if (channel !== 'store' && channel !== 'online')
        return fail('Choose where this sale was made.');
    if (data.sales.some((s) => s.requestId === requestId))
        return fail('This sale has already been recorded.');
    const product = data.products.find((p) => p.id === productId);
    if (!product)
        return fail('Select a product that exists in inventory.');
    if (!Number.isInteger(quantity) || quantity < 1)
        return fail('Quantity must be a whole number of 1 or more.');
    const view = buildProductViews([product], data.sales, data.settings.lowStockThreshold)[0];
    if (view.remainingStock === 0)
        return fail(`${product.name} is out of stock.`);
    if (quantity > view.remainingStock)
        return fail(`Only ${view.remainingStock} units are available.`);
    if (product.sellingPrice !== expectedPrice)
        return fail('The price changed while you were reviewing. Check the new price and confirm again.');
    const sale = {
        id: code('S', data.nextSaleNo),
        requestId,
        productId,
        productName: product.name,
        category: product.category,
        size: product.size,
        quantity,
        buyingPriceAtSale: product.buyingPrice,
        sellingPriceAtSale: product.sellingPrice,
        totalAmount: saleAmount(product.sellingPrice, quantity),
        totalProfit: saleProfit(product.sellingPrice, product.buyingPrice, quantity),
        saleDate: now.toISOString(),
        channel,
    };
    return { ok: true, value: sale, data: { ...data, nextSaleNo: data.nextSaleNo + 1, sales: [...data.sales, sale] } };
}

export function updateSettings(data, settings) {
    return { ok: true, value: undefined, data: { ...data, settings: { ...settings, currency: 'PKR' } } };
}

