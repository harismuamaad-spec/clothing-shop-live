import { useState } from 'react';
import { IconDownload, IconBoxAdd } from '../components/ui/icons.jsx';
import { useShop } from '../store/ShopStore.jsx';
import { saveFile, toCsv } from '../lib/csv.js';
import { dayKey } from '../lib/dates.js';
import { Button, Card, EmptyState, PageHeader, SearchInput, Select, StatCard, StatusBadge, useToast } from '../components/ui/index.jsx';
import { RestockDialog } from '../components/forms/RestockDialog.jsx';
import { IconCrossCircle, IconWarning, IconCheckCircle } from '../components/ui/icons.jsx';

export function LowStock() {
    const { products, data } = useShop();
    const notify = useToast();
    const [query, setQuery] = useState('');
    const [view, setView] = useState('reorder');
    const [restocking, setRestocking] = useState(null);
    const threshold = data.settings.lowStockThreshold;
    const needs = products.filter((p) => p.status !== 'OK').sort((a, b) => a.remainingStock - b.remainingStock || a.name.localeCompare(b.name));
    const count = (s) => products.filter((p) => p.status === s).length;
    const q = query.trim().toLowerCase();
    const base = view === 'reorder' ? needs : view === 'all' ? [...products].sort((a, b) => a.remainingStock - b.remainingStock) : needs.filter((p) => p.status === view);
    const rows = base.filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));

    const exportList = async () => {
        const ok = await saveFile(`reorder-list-${dayKey(new Date())}.csv`, toCsv([['Product ID', 'Product Name', 'Category', 'Size', 'Remaining Quantity', 'Stock Status'], ...needs.map((p) => [p.id, p.name, p.category, p.size, p.remainingStock, p.status])]), 'text/csv;charset=utf-8');
        notify(ok ? 'Reorder list exported.' : 'The file was not saved.', ok ? 'ok' : 'bad');
    };

    return (<>
      <PageHeader crumbs="Low Stock" title="Low Stock and Reorder" subtitle={`Products with fewer than ${threshold} units need restocking.`} actions={<Button icon={<IconDownload aria-hidden/>} disabled={!needs.length} onClick={exportList}>Export reorder list</Button>}/>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Out of Stock" value={String(count('Out of Stock'))} note="0 units left" icon={<IconCrossCircle />} tone="bad"/>
        <StatCard label="Reorder" value={String(count('Reorder'))} note={`1 to ${threshold - 1} units left`} icon={<IconWarning />} tone="warn"/>
        <StatCard label="OK" value={String(count('OK'))} note={`${threshold} or more units`} icon={<IconCheckCircle />}/>
      </div>
      <Card flush title="Reorder list" hint="Most urgent first">
        <div className="grid gap-2 border-b border-line p-3 sm:grid-cols-[2fr_1fr]">
          <SearchInput value={query} onChange={setQuery} placeholder="Search by product or category"/>
          <Select label="Show" value={view} onChange={setView} options={[['reorder', 'Needs restocking'], ['Out of Stock', 'Out of Stock only'], ['Reorder', 'Reorder only'], ['all', 'All products']]}/>
        </div>
        {rows.length ? (<div className="table-wrap">
            <table className="table" data-testid="low-table">
              <thead><tr><th>Product Name</th><th>Category</th><th>Size</th><th className="num">Remaining Quantity</th><th>Stock Status</th><th>Action</th></tr></thead>
              <tbody>
                {rows.map((p) => (<tr key={p.id} data-id={p.id}>
                    <td className="font-medium">{p.name} <span className="mono text-muted">{p.id}</span></td><td>{p.category}</td><td>{p.size}</td>
                    <td className="num font-semibold">{p.remainingStock}</td><td><StatusBadge status={p.status}/></td>
                    <td><Button icon={<IconBoxAdd aria-hidden/>} onClick={() => setRestocking(p)}>Restock</Button></td>
                  </tr>))}
              </tbody>
            </table>
          </div>) : <EmptyState title={q ? 'No matching products' : 'Nothing to reorder'} text={q ? 'Try a different search.' : 'No product falls in this list right now.'}/>}
      </Card>
      {restocking && <RestockDialog product={restocking} onClose={() => setRestocking(null)}/>}
    </>);
}

