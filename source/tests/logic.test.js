import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemoData, emptyData } from '../src/lib/seed.js';
import { addProduct, deleteProduct, recordSale, updateProduct } from '../src/lib/shop.js';
import { bestAndLowestCategory, buildProductViews, categoryRows, channelSplit, stockStatus, totals } from '../src/lib/calculations.js';
import { isShopData } from '../src/lib/storage.js';
import { toCsv } from '../src/lib/csv.js';

const shirt = { name: 'Test Shirt', category: 'Shirts', size: 'M', initialStock: '20', buyingPrice: '1000', sellingPrice: '1500' };
const start = () => emptyData(createDemoData());
const ok = (r) => { assert.ok(r.ok, r.error); return r; };
const view = (d, id) => buildProductViews(d.products, d.sales, d.settings.lowStockThreshold).find((p) => p.id === id);

test('status rules', () => {
    assert.equal(stockStatus(0, 5), 'Out of Stock');
    assert.equal(stockStatus(4, 5), 'Reorder');
    assert.equal(stockStatus(5, 5), 'OK');
});

test('sale updates stock, sales and profit; history keeps its price', () => {
    let { data, value: id } = ok(addProduct(start(), shirt));
    data = ok(recordSale(data, id, 5, 'a', 1500)).data;
    assert.deepEqual([view(data, id).remainingStock, view(data, id).totalSales, view(data, id).totalProfit], [15, 7500, 2500]);
    data = ok(updateProduct(data, id, { ...shirt, sellingPrice: '2000' })).data;
    assert.equal(view(data, id).totalSales, 7500);
    data = ok(recordSale(data, id, 1, 'b', 2000)).data;
    assert.equal(totals(data.sales).revenue, 9500);
    assert.equal(totals(data.sales).profit, 3500);
});

test('rejects overselling, duplicates, bad quantities and stale prices', () => {
    let { data, value: id } = ok(addProduct(start(), shirt));
    assert.equal(recordSale(data, id, 21, 'a', 1500).ok, false);
    assert.equal(recordSale(data, id, 0, 'a', 1500).ok, false);
    assert.equal(recordSale(data, id, -2, 'a', 1500).ok, false);
    assert.equal(recordSale(data, id, 1.5, 'a', 1500).ok, false);
    assert.equal(recordSale(data, id, 1, 'a', 1400).ok, false);
    data = ok(recordSale(data, id, 20, 'a', 1500)).data;
    assert.equal(recordSale(data, id, 1, 'a', 1500).ok, false);
    assert.equal(view(data, id).status, 'Out of Stock');
    assert.equal(updateProduct(data, id, { ...shirt, initialStock: '19' }).ok, false);
});

test('rejects invalid product input', () => {
    for (const bad of [{ initialStock: '-1' }, { initialStock: '2.5' }, { buyingPrice: '0' }, { sellingPrice: '-5' }, { sellingPrice: 'abc' }, { name: ' ' }, { category: 'Shoes' }])
        assert.equal(addProduct(start(), { ...shirt, ...bad }).ok, false, JSON.stringify(bad));
});

test('deleting a product keeps revenue', () => {
    const demo = createDemoData();
    const after = ok(deleteProduct(demo, 'P-0001')).data;
    assert.equal(totals(after.sales).revenue, totals(demo.sales).revenue);
});

test('decimal money adds exactly', () => {
    let { data, value: id } = ok(addProduct(start(), { ...shirt, buyingPrice: '0.1', sellingPrice: '0.3' }));
    for (const k of ['a', 'b', 'c'])
        data = ok(recordSale(data, id, 1, k, 0.3)).data;
    assert.deepEqual([totals(data.sales).revenue, totals(data.sales).profit], [0.9, 0.6]);
});

test('demo data is valid and covers every status', () => {
    const d = createDemoData();
    assert.ok(isShopData(d));
    const v = buildProductViews(d.products, d.sales, 5);
    assert.equal(v.length, 18);
    for (const s of ['OK', 'Reorder', 'Out of Stock'])
        assert.ok(v.some((p) => p.status === s));
    const { best, lowest } = bestAndLowestCategory(categoryRows(v, d.sales));
    assert.ok(best && lowest && best.units >= lowest.units);
});

test('CSV escapes quotes and formula-like text', () => {
    assert.equal(toCsv([['a,b', '=1+1', -5]]), '"a,b",\'=1+1,-5');
});


test('sales record where they were made; old sales without a channel count as in-store', () => {
    let { data, value: id } = ok(addProduct(start(), shirt));
    data = ok(recordSale(data, id, 2, 'a', 1500)).data;
    data = ok(recordSale(data, id, 3, 'b', 1500, 'online')).data;
    assert.deepEqual(data.sales.map((s) => s.channel), ['store', 'online']);
    assert.equal(recordSale(data, id, 1, 'c', 1500, 'phone').ok, false);
    delete data.sales[0].channel;
    assert.ok(isShopData(data));
    const split = channelSplit(data.sales);
    assert.deepEqual([split.store.revenue, split.online.revenue, split.onlineShare], [3000, 4500, 60]);
});

test('demo data has sales in both the shop and the online store', () => {
    const split = channelSplit(createDemoData().sales);
    assert.ok(split.store.count > 0 && split.online.count > 0);
    assert.ok(split.onlineShare > 15 && split.onlineShare < 60);
});
