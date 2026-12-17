import { useState } from 'react';
import { IconArrowDown, IconArrowUp, IconArrowUpDown, IconBoxAdd, IconPencil, IconPlus, IconTrash } from '../components/ui/icons.jsx';
import { CATEGORIES, SIZES } from '../constants.js';
import { useShop } from '../store/ShopStore.jsx';
import { actions } from '../lib/actions.js';
import { pkr } from '../lib/format.js';
import { Button, Card, ConfirmDialog, EmptyState, IconButton, PageHeader, Pagination, SearchInput, Select, StatusBadge, usePagination, useToast } from '../components/ui/index.jsx';
import { ProductForm } from '../components/forms/ProductForm.jsx';
import { RestockDialog } from '../components/forms/RestockDialog.jsx';
const SORTS = [['id', 'Product ID'], ['name', 'Product name'], ['remainingStock', 'Quantity remaining'], ['quantitySold', 'Quantity sold'], ['totalSales', 'Total sales'], ['totalProfit', 'Total profit']];

export function Inventory() {
    const { products, commit } = useShop();
    const notify = useToast();
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const [size, setSize] = useState('');
    const [status, setStatus] = useState('');
    const [sort, setSort] = useState({ key: 'id', dir: 1 });
    const [form, setForm] = useState(null);
    const [removing, setRemoving] = useState(null);
    const [restocking, setRestocking] = useState(null);

    const q = query.trim().toLowerCase();
    const filtered = products
        .filter((p) => (!q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)) && (!category || p.category === category) && (!size || p.size === size) && (!status || p.status === status))
        .sort((a, b) => {
        const x = a[sort.key], y = b[sort.key];
        return (typeof x === 'number' ? x - y : x.localeCompare(y)) * sort.dir || a.id.localeCompare(b.id);
    });
    const page = usePagination(filtered, [q, category, size, status, sort.key, sort.dir].join('|'));
    const filtering = !!(q || category || size || status);
    const clear = () => { setQuery(''); setCategory(''); setSize(''); setStatus(''); };

    const head = (key, label, numeric = true) => (<th className={numeric ? 'num' : ''} aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="sort" onClick={() => setSort({ key, dir: sort.key === key ? (sort.dir === 1 ? -1 : 1) : 1 })}>
        {label}
        {sort.key !== key ? <IconArrowUpDown aria-hidden className="opacity-40"/> : sort.dir === 1 ? <IconArrowUp aria-hidden/> : <IconArrowDown aria-hidden/>}
      </button>
    </th>);

    const remove = async () => {
        const target = removing;
        setRemoving(null);
        const result = await commit(actions.deleteProduct(target.id));
        notify(result.ok ? `${target.name} deleted.` : result.error, result.ok ? 'ok' : 'bad');
    };

    return (<>
      <PageHeader crumbs="Inventory" title="Inventory Management" subtitle="All products, with current stock, sales and profit." actions={<Button variant="primary" icon={<IconPlus aria-hidden/>} onClick={() => setForm({})}>Add Product</Button>}/>
      <Card flush>
        <div className="grid gap-2 border-b border-line p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1.3fr]">
          <SearchInput value={query} onChange={setQuery} placeholder="Search by name or ID"/>
          <Select label="Filter by category" value={category} onChange={setCategory} options={[['', 'All categories'], ...CATEGORIES.map((c) => [c, c])]}/>
          <Select label="Filter by size" value={size} onChange={setSize} options={[['', 'All sizes'], ...SIZES.map((c) => [c, c])]}/>
          <Select label="Filter by stock status" value={status} onChange={setStatus} options={[['', 'All statuses'], ['OK', 'OK'], ['Reorder', 'Reorder'], ['Out of Stock', 'Out of Stock']]}/>
          <div className="flex gap-2">
            <Select label="Sort by" value={sort.key} onChange={(key) => setSort({ ...sort, key: key })} options={SORTS.map(([v, t]) => [v, `Sort: ${t}`])}/>
            <IconButton label={sort.dir === 1 ? 'Ascending. Switch to descending' : 'Descending. Switch to ascending'} onClick={() => setSort({ ...sort, dir: sort.dir === 1 ? -1 : 1 })}>{sort.dir === 1 ? <IconArrowUp /> : <IconArrowDown />}</IconButton>
          </div>
        </div>
        {filtered.length ? (<div className="table-wrap">
            <table className="table table-dense" data-testid="inventory-table">
              <thead>
                <tr>
                  {head('id', 'Product ID', false)}
                  {head('name', 'Product Name', false)}
                  <th>Category</th><th>Size</th><th className="num">Quantity in Stock</th>
                  {head('quantitySold', 'Quantity Sold')}
                  <th className="num">Buying Price</th><th className="num">Selling Price</th>
                  {head('remainingStock', 'Remaining Stock')}
                  {head('totalSales', 'Total Sales')}
                  {head('totalProfit', 'Total Profit')}
                  <th>Stock Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {page.rows.map((p) => (<tr key={p.id} data-id={p.id}>
                    <td className="mono">{p.id}</td>
                    <td className="font-medium">{p.name}</td>
                    <td>{p.category}</td>
                    <td>{p.size}</td>
                    <td className="num">{p.initialStock}</td>
                    <td className="num derived">{p.quantitySold}</td>
                    <td className="num">{pkr(p.buyingPrice)}</td>
                    <td className="num">{pkr(p.sellingPrice)}</td>
                    <td className="num derived font-semibold">{p.remainingStock}</td>
                    <td className="num derived">{pkr(p.totalSales)}</td>
                    <td className="num derived">{pkr(p.totalProfit)}</td>
                    <td><StatusBadge status={p.status}/></td>
                    <td>
                      <div className="flex gap-1">
                        <IconButton label={`Restock ${p.name}`} onClick={() => setRestocking(p)}><IconBoxAdd /></IconButton>
                        <IconButton label={`Edit ${p.name}`} onClick={() => setForm({ product: p })}><IconPencil /></IconButton>
                        <IconButton danger label={`Delete ${p.name}`} onClick={() => setRemoving(p)}><IconTrash /></IconButton>
                      </div>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>) : filtering ? (<EmptyState title="No matching products" text="Try a different search or filter." action={<Button onClick={clear}>Clear filters</Button>}/>) : (<EmptyState title="Your inventory is empty" text="Add your first product to start tracking stock." action={<Button variant="primary" onClick={() => setForm({})}>Add Product</Button>}/>)}
        <Pagination {...page}/>
      </Card>
      {form && <ProductForm product={form.product} onClose={() => setForm(null)}/>}
      {restocking && <RestockDialog product={restocking} onClose={() => setRestocking(null)}/>}
      {removing && (<ConfirmDialog title="Delete product?" confirmLabel="Delete product" onCancel={() => setRemoving(null)} onConfirm={remove} message={`${removing.name} (${removing.id}) will be removed from inventory with ${removing.remainingStock} units in stock. Its past sales stay in the sales history and reports. This cannot be undone.`}/>)}
    </>);
}

