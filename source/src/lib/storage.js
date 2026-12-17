import { CATEGORIES, SIZES } from '../constants.js';
import { createDemoData } from './seed.js';

export const STORAGE_KEY = 'clothing-shop-data-v1';
export const DAMAGED_KEY = 'clothing-shop-data-damaged';

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const text = (v) => typeof v === 'string';

/** Checks the shape of saved or imported data before the app trusts it. */
export function isShopData(x) {
    if (!x || x.version !== 1 || !Array.isArray(x.products) || !Array.isArray(x.sales) || !x.settings)
        return false;
    if (!text(x.settings.shopName) || !num(x.settings.lowStockThreshold) || x.settings.lowStockThreshold < 1)
        return false;
    if (!num(x.nextProductNo) || !num(x.nextSaleNo))
        return false;
    const productsOk = x.products.every((p) => p && text(p.id) && text(p.name) && CATEGORIES.includes(p.category) && SIZES.includes(p.size) &&
        Number.isInteger(p.initialStock) && p.initialStock >= 0 && num(p.buyingPrice) && p.buyingPrice > 0 && num(p.sellingPrice) && p.sellingPrice > 0);
    const salesOk = x.sales.every((s) => s && text(s.id) && text(s.productId) && text(s.productName) && CATEGORIES.includes(s.category) &&
        Number.isInteger(s.quantity) && s.quantity > 0 && num(s.totalAmount) && num(s.totalProfit) && num(s.sellingPriceAtSale) &&
        num(s.buyingPriceAtSale) && (s.channel === undefined || s.channel === 'store' || s.channel === 'online') && text(s.saleDate) && !Number.isNaN(Date.parse(s.saleDate)));
    if (!productsOk || !salesOk)
        return false;
    // No product may have sold more than it stocked.
    return x.products.every((p) => x.sales.filter((s) => s.productId === p.id).reduce((t, s) => t + s.quantity, 0) <= p.initialStock);
}

export function loadData() {
    let raw;
    try {
        raw = localStorage.getItem(STORAGE_KEY);
    }
    catch {
        return { data: createDemoData(), warning: 'This browser is blocking storage, so changes will be lost when you close the page.' };
    }
    if (raw === null) {
        const data = createDemoData();
        saveData(data);
        return { data };
    }
    try {
        const parsed = JSON.parse(raw);
        if (isShopData(parsed))
            return { data: parsed };
    }
    catch {
        /* handled below */
    }
    try {
        localStorage.setItem(DAMAGED_KEY, raw);
    }
    catch {
        /* nothing more can be done */
    }
    const data = createDemoData();
    saveData(data);
    return { data, warning: 'Saved data could not be read. A copy was set aside and demo data was loaded. Restore a backup from Settings if you have one.' };
}

export function saveData(data) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return true;
    }
    catch {
        return false;
    }
}

/** The newest saved copy, so that a second open tab cannot be overwritten with stale figures. */
export function readLatest(fallback) {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
        return isShopData(parsed) ? parsed : fallback;
    }
    catch {
        return fallback;
    }
}

