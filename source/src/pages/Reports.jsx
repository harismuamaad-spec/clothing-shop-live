import { useState } from 'react';
import { IconArrowDownRight, IconTrophy, IconBanknote, IconDownload, IconBag, IconStar, IconTrendUp } from '../components/ui/icons.jsx';
import { CATEGORIES } from '../constants.js';
import { useShop } from '../store/ShopStore.jsx';
import { bestAndLowestCategory, categoryRows, isOnline, topProducts, totals } from '../lib/calculations.js';
import { dayKey, inRange, lastDays, timeBuckets } from '../lib/dates.js';
import { formatNumber, pkr } from '../lib/format.js';
import { saveFile, toCsv } from '../lib/csv.js';
import { Button, Card, EmptyState, PageHeader, StatCard, useToast } from '../components/ui/index.jsx';
import { DateRangeFilter, rangeIsInvalid } from '../components/ui/DateRangeFilter.jsx';
import { ChannelSplit } from '../components/ChannelSplit.jsx';
import { BarList, Donut, TrendChart } from '../components/charts/index.jsx';

export function Reports() {
    const { data, products } = useShop();
    const notify = useToast();
    const [range, setRange] = useState(() => lastDays(90));
    const sales = inRange(data.sales, range);
    const t = totals(sales);
    const rows = categoryRows(products, sales);
    const active = rows.filter((r) => r.products > 0 || r.units > 0).sort((a, b) => b.units - a.units || b.revenue - a.revenue);
    const { best, lowest } = bestAndLowestCategory(rows);
    const bestProduct = topProducts(sales, 1)[0];
    const trend = timeBuckets(sales, range);
    const per = trend.unit === 'day' ? 'Daily' : trend.unit === 'week' ? 'Weekly' : 'Monthly';
    const slug = `${range.from || 'start'}_to_${range.to || dayKey(new Date())}`;

    const download = async (name, table) => {
        const ok = await saveFile(`${name}-${slug}.csv`, toCsv(table), 'text/csv;charset=utf-8');
        notify(ok ? 'CSV report exported.' : 'The file was not saved.', ok ? 'ok' : 'bad');
    };
    const exportSales = () => download('sales-report', [
        ['Sale ID', 'Date', 'Product ID', 'Product Name', 'Category', 'Size', 'Quantity', 'Unit Buying Price (PKR)', 'Unit Selling Price (PKR)', 'Total Amount (PKR)', 'Profit (PKR)', 'Sold Through'],
        ...[...sales].sort((a, b) => a.saleDate.localeCompare(b.saleDate)).map((s) => [s.id, dayKey(s.saleDate), s.productId, s.productName, s.category, s.size, s.quantity, s.buyingPriceAtSale, s.sellingPriceAtSale, s.totalAmount, s.totalProfit, isOnline(s) ? 'Online store' : 'In-store']),
        ['TOTAL', '', '', '', '', '', t.items, '', '', t.revenue, t.profit, ''],
    ]);
    const exportSummary = () => download('category-summary', [
        ['Category', 'Products', 'Units in Stock', 'Units Sold', 'Revenue (PKR)', 'Profit (PKR)'],
        ...active.map((r) => [r.category, r.products, r.stock, r.units, r.revenue, r.profit]),
        ['TOTAL', products.length, active.reduce((n, r) => n + r.stock, 0), t.items, t.revenue, t.profit],
    ]);

    return (<>
      <PageHeader crumbs="Reports" title="Reports and Analytics" subtitle="Choose the dates you want to see." actions={<>
          <Button icon={<IconDownload aria-hidden/>} disabled={rangeIsInvalid(range)} onClick={exportSummary}>Export summary CSV</Button>
          <Button variant="primary" icon={<IconDownload aria-hidden/>} disabled={rangeIsInvalid(range) || !sales.length} onClick={exportSales}>Export sales CSV</Button>
        </>}/>
      <Card><DateRangeFilter value={range} onChange={setRange}/></Card>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Total Revenue" value={pkr(t.revenue)} note={`${t.count} completed sales`} icon={<IconBanknote />}/>
        <StatCard label="Total Profit" value={pkr(t.profit)} note={t.revenue ? `${((t.profit / t.revenue) * 100).toFixed(1)}% margin` : 'No sales in range'} icon={<IconTrendUp />}/>
        <StatCard label="Total Items Sold" value={formatNumber(t.items)} note="Units across all sales" icon={<IconBag />}/>
        <StatCard label="Best-Selling Product" value={bestProduct?.name ?? '–'} note={bestProduct ? `${bestProduct.units} units · size ${bestProduct.size}` : 'No sales in range'} icon={<IconStar />}/>
        <StatCard label="Best-Selling Category" value={best?.category ?? '–'} note={best ? `${best.units} units · ${pkr(best.revenue)}` : 'No sales in range'} icon={<IconTrophy />}/>
        <StatCard label="Lowest-Selling Category" value={lowest?.category ?? '–'} note={lowest ? `${lowest.units} units · ${pkr(lowest.revenue)}` : 'Needs two categories to compare'} icon={<IconArrowDownRight />} tone="warn"/>
      </div>
      <Card title="Shop and online store" hint="Revenue in the selected range"><ChannelSplit sales={sales}/></Card>
      <Card title="Sales over time" hint={`${per} revenue (Rs)`}>
        <TrendChart kind="line" name="Sales over time" format={pkr} points={trend.buckets.map((b) => ({ label: b.label, value: b.revenue }))} height={260}/>
      </Card>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Sales by category" hint="Revenue in the selected range">
          <BarList name="Category revenue" format={pkr} rows={[...active].sort((a, b) => b.revenue - a.revenue).map((r) => ({ label: r.category, value: r.revenue, detail: `${r.units} units` }))}/>
        </Card>
        <Card title="Category distribution" hint="Units currently in stock (not affected by dates)">
          <Donut name="Category distribution" unit="units" slices={CATEGORIES.map((c, i) => ({ label: c, value: rows[i].stock, color: `var(--cat-${i + 1})` }))}/>
        </Card>
      </div>
      <Card title="Profit overview" hint={`${per} profit (Rs)`}>
        <TrendChart kind="bar" name="Profit" format={pkr} color="var(--series-2)" points={trend.buckets.map((b) => ({ label: b.label, value: b.profit }))}/>
      </Card>
      <Card flush title="Category performance" hint="Ranked by units sold. Categories with no products and no sales are left out.">
        {active.length ? (<div className="table-wrap">
            <table className="table" data-testid="category-table">
              <thead><tr><th>Category</th><th className="num">Products</th><th className="num">Units in stock</th><th className="num">Units sold</th><th className="num">Revenue</th><th className="num">Profit</th></tr></thead>
              <tbody>{active.map((r) => <tr key={r.category} data-id={r.category}><td className="font-medium">{r.category}</td><td className="num">{r.products}</td><td className="num">{r.stock}</td><td className="num">{r.units}</td><td className="num">{pkr(r.revenue)}</td><td className="num">{pkr(r.profit)}</td></tr>)}</tbody>
              <tfoot><tr><td>Total (SUM)</td><td className="num">{products.length}</td><td className="num">{active.reduce((n, r) => n + r.stock, 0)}</td><td className="num">{t.items}</td><td className="num">{pkr(t.revenue)}</td><td className="num">{pkr(t.profit)}</td></tr></tfoot>
            </table>
          </div>) : <EmptyState title="Nothing to report" text="Add products and record sales to build a report."/>}
      </Card>
    </>);
}

