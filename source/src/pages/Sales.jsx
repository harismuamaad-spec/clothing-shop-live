import { useState } from 'react';
import { CATEGORIES, CHANNELS, channelName } from '../constants.js';
import { useShop } from '../store/ShopStore.jsx';
import { isOnline, totals } from '../lib/calculations.js';
import { inRange } from '../lib/dates.js';
import { formatDateTime, pkr } from '../lib/format.js';
import { Card, EmptyState, PageHeader, Pagination, SearchInput, Select, usePagination } from '../components/ui/index.jsx';
import { DateRangeFilter } from '../components/ui/DateRangeFilter.jsx';
import { SaleForm } from '../components/forms/SaleForm.jsx';

export function Sales() {
    const { data } = useShop();
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const [channel, setChannel] = useState('');
    const [range, setRange] = useState({ from: '', to: '' });
    const q = query.trim().toLowerCase();
    const rows = inRange(data.sales, range)
        .filter((s) => (!q || s.productName.toLowerCase().includes(q) || s.id.toLowerCase().includes(q) || s.productId.toLowerCase().includes(q)) && (!category || s.category === category) && (!channel || (channel === 'online') === isOnline(s)))
        .sort((a, b) => b.saleDate.localeCompare(a.saleDate) || b.id.localeCompare(a.id));
    const t = totals(rows);
    const page = usePagination(rows, [q, category, channel, range.from, range.to].join('|'));

    return (<>
      <PageHeader crumbs="Sales" title="Sales Management" subtitle="Enter new sales and look up old ones."/>
      <div className="grid gap-4">
        <Card title="Record a sale"><SaleForm wide/></Card>
        <Card flush title="Sales history" hint={`${t.count} sales · ${t.items} items · ${pkr(t.revenue)} revenue · ${pkr(t.profit)} profit`}>
          <div className="space-y-3 border-b border-line p-3">
            <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr]">
              <SearchInput value={query} onChange={setQuery} placeholder="Search by product, sale ID or product ID"/>
              <Select label="Filter sales by category" value={category} onChange={setCategory} options={[['', 'All categories'], ...CATEGORIES.map((c) => [c, c])]}/>
              <Select label="Filter sales by where they were made" value={channel} onChange={setChannel} options={[['', 'Shop and online'], ...CHANNELS]}/>
            </div>
            <DateRangeFilter value={range} onChange={setRange}/>
          </div>
          {rows.length ? (<div className="table-wrap">
              <table className="table" data-testid="sales-table">
                <thead><tr><th>Sale ID</th><th>Product Name</th><th>Category</th><th>Sold Through</th><th className="num">Quantity Sold</th><th className="num">Unit Selling Price</th><th className="num">Total Amount</th><th className="num">Profit</th><th>Sale Date</th></tr></thead>
                <tbody>
                  {page.rows.map((s) => (<tr key={s.id} data-id={s.id}>
                      <td className="mono">{s.id}</td><td className="font-medium">{s.productName} <span className="text-muted">({s.size})</span></td><td>{s.category}</td><td><span className={`chip ${isOnline(s) ? 'chip-online' : ''}`}>{channelName(s.channel)}</span></td>
                      <td className="num">{s.quantity}</td><td className="num">{pkr(s.sellingPriceAtSale)}</td><td className="num derived">{pkr(s.totalAmount)}</td><td className="num derived">{pkr(s.totalProfit)}</td><td>{formatDateTime(s.saleDate)}</td>
                    </tr>))}
                </tbody>
              </table>
            </div>) : <EmptyState title="No sales found" text={data.sales.length ? 'No sale matches this search or date range.' : 'Use the form to record your first sale.'}/>}
          <Pagination {...page}/>
        </Card>
      </div>
    </>);
}

