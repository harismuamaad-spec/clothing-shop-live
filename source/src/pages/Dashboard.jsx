import { useState } from 'react';
import { IconBanknote, IconBoxes, IconCrossCircle, IconBox, IconPlus, IconReceipt, IconTrendUp, IconWarning } from '../components/ui/icons.jsx';
import { useShop } from '../store/ShopStore.jsx';
import { categoryRows, sum, topProducts, totals } from '../lib/calculations.js';
import { inRange, lastDays, timeBuckets } from '../lib/dates.js';
import { formatDate, formatNumber, pkr } from '../lib/format.js';
import { Button, Card, EmptyState, PageHeader, StatCard, StatusBadge } from '../components/ui/index.jsx';
import { BarList, TrendChart } from '../components/charts/index.jsx';
import { ProductForm } from '../components/forms/ProductForm.jsx';
import { ChannelSplit } from '../components/ChannelSplit.jsx';
import { SaleForm } from '../components/forms/SaleForm.jsx';
import { Modal } from '../components/ui/index.jsx';

export function Dashboard() {
    const { data, products } = useShop();
    const [dialog, setDialog] = useState(null);
    const t = totals(data.sales);
    const low = products.filter((p) => p.status === 'Reorder');
    const out = products.filter((p) => p.status === 'Out of Stock');
    const range = lastDays(30);
    const month = inRange(data.sales, range);
    const trend = timeBuckets(month, range);
    const categories = categoryRows(products, data.sales).filter((c) => c.revenue > 0).sort((a, b) => b.revenue - a.revenue);
    const recent = [...data.sales].sort((a, b) => b.saleDate.localeCompare(a.saleDate)).slice(0, 6);
    const top = topProducts(data.sales);
    const alerts = [...out, ...low].sort((a, b) => a.remainingStock - b.remainingStock);

    return (<>
      <PageHeader crumbs="Dashboard" title="Dashboard" subtitle={`Today is ${formatDate(new Date().toISOString())}. Figures cover all recorded sales unless stated.`} actions={<>
          <Button icon={<IconPlus aria-hidden/>} onClick={() => setDialog('product')}>Add Product</Button>
          <Button variant="primary" icon={<IconReceipt aria-hidden/>} onClick={() => setDialog('sale')}>Record Sale</Button>
        </>}/>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Total Products" value={formatNumber(products.length)} note="Items in inventory" icon={<IconBox />} href="#inventory"/>
        <StatCard label="Total Stock Units" value={formatNumber(sum(products.map((p) => p.remainingStock)))} note="Units on hand now" icon={<IconBoxes />} href="#inventory"/>
        <StatCard label="Total Sales Revenue" value={pkr(t.revenue)} note={`${formatNumber(t.items)} items sold`} icon={<IconBanknote />} href="#reports"/>
        <StatCard label="Total Profit" value={pkr(t.profit)} note={t.revenue ? `${((t.profit / t.revenue) * 100).toFixed(1)}% margin` : 'No sales yet'} icon={<IconTrendUp />} href="#reports"/>
        <StatCard label="Low Stock Items" value={formatNumber(low.length)} note={`1 to ${data.settings.lowStockThreshold - 1} units left`} icon={<IconWarning />} tone="warn" href="#low-stock"/>
        <StatCard label="Out of Stock Items" value={formatNumber(out.length)} note="0 units left" icon={<IconCrossCircle />} tone="bad" href="#low-stock"/>
      </div>

      <Card title="Shop and online store" hint="Revenue, all time" actions={<a className="link text-xs" href="#online-store">Open online store</a>}>
        <ChannelSplit sales={data.sales}/>
      </Card>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3" title="Sales overview" hint="Daily revenue, last 30 days">
          <TrendChart kind="line" name="Revenue" format={pkr} points={trend.buckets.map((b) => ({ label: b.label, value: b.revenue }))}/>
        </Card>
        <Card className="xl:col-span-2" title="Sales by category" hint="Revenue, all time">
          <BarList name="Sales by category" format={pkr} rows={categories.map((c) => ({ label: c.category, value: c.revenue, detail: `${c.units} units` }))}/>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card flush className="xl:col-span-3" title="Recent sales activity" actions={<a className="link text-xs" href="#sales">All sales</a>}>
          {recent.length ? (<div className="table-wrap">
              <table className="table">
                <thead><tr><th>Sale</th><th>Product</th><th className="num">Qty</th><th className="num">Amount</th><th>Date</th></tr></thead>
                <tbody>{recent.map((s) => <tr key={s.id}><td className="mono">{s.id}</td><td>{s.productName}</td><td className="num">{s.quantity}</td><td className="num">{pkr(s.totalAmount)}</td><td>{formatDate(s.saleDate)}</td></tr>)}</tbody>
              </table>
            </div>) : <EmptyState title="No sales yet" text="Recorded sales will be listed here."/>}
        </Card>
        <Card flush className="xl:col-span-2" title="Top-selling products" hint="By units sold">
          {top.length ? (<ol className="divide-y divide-line">
              {top.map((p, i) => (<li key={p.productId} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="rank">{i + 1}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.name}</span><span className="text-xs text-muted">Size {p.size} · {pkr(p.revenue)}</span></span>
                  <span className="tabular-nums text-xs font-medium">{p.units} sold</span>
                </li>))}
            </ol>) : <EmptyState title="No ranking yet" text="Record sales to see your best sellers."/>}
        </Card>
      </div>

      <Card flush title="Low-stock alerts" actions={<a className="link text-xs" href="#low-stock">Open reorder list</a>}>
        {alerts.length ? (<ul className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-3">
            {alerts.slice(0, 6).map((p) => (<li key={p.id} className="flex items-center justify-between gap-3 bg-surface px-4 py-3 text-sm">
                <span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="text-xs text-muted">{p.category} · {p.size} · {p.remainingStock} left</span></span>
                <StatusBadge status={p.status}/>
              </li>))}
          </ul>) : <EmptyState title="Stock levels are fine" text="No product is below the low-stock threshold."/>}
      </Card>

      {dialog === 'product' && <ProductForm onClose={() => setDialog(null)}/>}
      {dialog === 'sale' && <Modal title="Record Sale" onClose={() => setDialog(null)}><SaleForm onDone={() => setDialog(null)}/></Modal>}
    </>);
}

