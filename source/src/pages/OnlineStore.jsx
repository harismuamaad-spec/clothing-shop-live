import { useState } from 'react';
import { IconBag, IconBanknote, IconGlobe, IconReceipt, IconStar, IconTrendUp } from '../components/ui/icons.jsx';
import { useShop } from '../store/ShopStore.jsx';
import { channelSplit, isOnline, totals } from '../lib/calculations.js';
import { inRange, lastDays, timeBuckets } from '../lib/dates.js';
import { formatDateTime, formatNumber, pkr } from '../lib/format.js';
import { Button, Card, EmptyState, Modal, PageHeader, Pagination, SearchInput, StatCard, usePagination } from '../components/ui/index.jsx';
import { DateRangeFilter } from '../components/ui/DateRangeFilter.jsx';
import { TrendChart } from '../components/charts/index.jsx';
import { ChannelSplit } from '../components/ChannelSplit.jsx';
import { SaleForm } from '../components/forms/SaleForm.jsx';

export function OnlineStore() {
    const { data } = useShop();
    const [range, setRange] = useState(() => lastDays(90));
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const inPeriod = inRange(data.sales, range);
    const online = inPeriod.filter(isOnline);
    const t = totals(online);
    const { onlineShare } = channelSplit(inPeriod);
    const trend = timeBuckets(online, range);
    const per = trend.unit === 'day' ? 'Daily' : trend.unit === 'week' ? 'Weekly' : 'Monthly';
    const q = query.trim().toLowerCase();
    const rows = online
        .filter((s) => !q || s.productName.toLowerCase().includes(q) || s.id.toLowerCase().includes(q) || s.category.toLowerCase().includes(q))
        .sort((a, b) => b.saleDate.localeCompare(a.saleDate) || b.id.localeCompare(a.id));
    const page = usePagination(rows, [q, range.from, range.to].join('|'));

    return (<>
      <PageHeader crumbs="Online Store" title="Online Store" subtitle="Sales that came through the online store (website, social media or ads), kept apart from shop sales." actions={
        <Button variant="primary" icon={<IconReceipt aria-hidden/>} onClick={() => setOpen(true)}>Record online sale</Button>}/>
      <Card><DateRangeFilter value={range} onChange={setRange}/></Card>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Online Sales" value={formatNumber(t.count)} note="Orders in this period" icon={<IconGlobe />}/>
        <StatCard label="Online Revenue" value={pkr(t.revenue)} note={`${formatNumber(t.items)} items sold`} icon={<IconBanknote />}/>
        <StatCard label="Online Profit" value={pkr(t.profit)} note={t.revenue ? `${((t.profit / t.revenue) * 100).toFixed(1)}% margin` : 'No online sales yet'} icon={<IconTrendUp />}/>
        <StatCard label="Items Sold Online" value={formatNumber(t.items)} note="Units across online sales" icon={<IconBag />}/>
        <StatCard label="Average Order Value" value={t.count ? pkr(Math.round(t.revenue / t.count)) : '–'} note="Revenue per online sale" icon={<IconReceipt />}/>
        <StatCard label="Share of Revenue" value={`${onlineShare.toFixed(1)}%`} note="Online store compared with the shop" icon={<IconStar />}/>
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3" title="Online sales over time" hint={`${per} online revenue (Rs)`}>
          <TrendChart kind="line" name="Online sales over time" format={pkr} color="var(--channel-online)" points={trend.buckets.map((b) => ({ label: b.label, value: b.revenue }))}/>
        </Card>
        <Card className="xl:col-span-2" title="Shop and online store" hint="Revenue in the selected dates"><ChannelSplit sales={inPeriod}/></Card>
      </div>
      <Card flush title="Online sales record" hint={`${t.count} sales in the selected dates`}>
        <div className="border-b border-line p-3"><SearchInput value={query} onChange={setQuery} placeholder="Search by product, category or sale ID"/></div>
        {rows.length ? (<div className="table-wrap">
            <table className="table" data-testid="online-table">
              <thead><tr><th>Sale ID</th><th>Product Name</th><th>Category</th><th className="num">Quantity</th><th className="num">Unit Price</th><th className="num">Total Amount</th><th className="num">Profit</th><th>Date</th></tr></thead>
              <tbody>{page.rows.map((s) => (<tr key={s.id} data-id={s.id}>
                  <td className="mono">{s.id}</td><td className="font-medium">{s.productName} <span className="text-muted">({s.size})</span></td><td>{s.category}</td>
                  <td className="num">{s.quantity}</td><td className="num">{pkr(s.sellingPriceAtSale)}</td><td className="num derived">{pkr(s.totalAmount)}</td><td className="num derived">{pkr(s.totalProfit)}</td><td>{formatDateTime(s.saleDate)}</td>
                </tr>))}</tbody>
            </table>
          </div>) : <EmptyState title="No online sales found" text={online.length ? 'No online sale matches this search.' : 'Use "Record online sale" when an order comes in from the online store.'}/>}
        <Pagination {...page}/>
      </Card>
      {open && <Modal title="Record online sale" onClose={() => setOpen(false)}><SaleForm channel="online" onDone={() => setOpen(false)}/></Modal>}
    </>);
}
