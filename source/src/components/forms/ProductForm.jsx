import { useRef, useState } from 'react';
import { CATEGORIES, SIZES } from '../../constants.js';
import { actions } from '../../lib/actions.js';
import { saleProfit, stockStatus } from '../../lib/calculations.js';
import { isWholeNumber, validateProduct } from '../../lib/validation.js';
import { pkr } from '../../lib/format.js';
import { useShop } from '../../store/ShopStore.jsx';
import { Button, Calculated, Field, Modal, useToast } from '../ui/index.jsx';

export function ProductForm({ product, onClose }) {
    const { data, commit } = useShop();
    const notify = useToast();
    const [form, setForm] = useState({
        name: product?.name ?? '',
        category: product?.category ?? '',
        size: product?.size ?? '',
        initialStock: product ? String(product.initialStock) : '',
        buyingPrice: product ? String(product.buyingPrice) : '',
        sellingPrice: product ? String(product.sellingPrice) : '',
    });
    const [errors, setErrors] = useState({});
    const [submitted, setSubmitted] = useState(false);
    const sold = product?.quantitySold ?? 0;
    const [saving, setSaving] = useState(false);
    const lock = useRef(false);

    const set = (key) => (e) => {
        const next = { ...form, [key]: e.target.value };
        setForm(next);
        if (submitted)
            setErrors(validateProduct(next, data.products, product?.id, sold));
    };

    const submit = async (e) => {
        e.preventDefault();
        setSubmitted(true);
        if (lock.current)
            return;
        lock.current = true;
        setSaving(true);
        const result = await commit(product ? actions.updateProduct(product.id, form) : actions.addProduct(form));
        lock.current = false;
        setSaving(false);
        if (!result.ok) {
            setErrors(result.fields ?? {});
            if (!result.fields)
                notify(result.error, 'bad');
            return;
        }
        notify(product ? `${form.name.trim()} updated.` : `${form.name.trim()} added to inventory.`);
        onClose();
    };

    const remaining = isWholeNumber(form.initialStock) ? Number(form.initialStock) - sold : null;
    const buy = Number(form.buyingPrice), sell = Number(form.sellingPrice);
    const unitProfit = buy > 0 && sell > 0 ? saleProfit(sell, buy, 1) : null;

    const text = (key, label, mode, placeholder, hint) => (<Field label={label} error={errors[key]} hint={hint}>
      {(a) => <input {...a} name={key} className="input" inputMode={mode} placeholder={placeholder} value={form[key]} onChange={set(key)} autoComplete="off"/>}
    </Field>);
    const choice = (key, label, options) => (<Field label={label} error={errors[key]}>
      {(a) => (<select {...a} name={key} className="input" value={form[key]} onChange={set(key)}>
          <option value="">Select {label.toLowerCase()}</option>
          {options.map((o) => <option key={o}>{o}</option>)}
        </select>)}
    </Field>);

    return (<Modal title={product ? `Edit ${product.id}` : 'Add Product'} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">{text('name', 'Product name', 'text', 'e.g. Oxford Formal Shirt')}</div>
        {choice('category', 'Category', CATEGORIES)}
        {choice('size', 'Size', SIZES)}
        {text('initialStock', 'Initial stock quantity', 'numeric', '0', product ? `Total units ever stocked. ${sold} sold so far.` : undefined)}
        <div className="hidden sm:block"/>
        {text('buyingPrice', 'Buying price (Rs)', 'decimal', '0')}
        {text('sellingPrice', 'Selling price (Rs)', 'decimal', '0')}
        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-3">
          <Calculated label="Remaining stock" value={remaining === null || remaining < 0 ? '–' : String(remaining)}/>
          <Calculated label="Status" value={remaining === null || remaining < 0 ? '–' : stockStatus(remaining, data.settings.lowStockThreshold)}/>
          <Calculated label="Profit per unit" value={unitProfit === null ? '–' : pkr(unitProfit)}/>
        </div>
        {unitProfit !== null && unitProfit <= 0 && <p className="text-xs text-warn sm:col-span-2">The selling price is not above the buying price, so each sale makes no profit.</p>}
        {product && <p className="text-xs text-muted sm:col-span-2">New prices apply to future sales. Past sales keep the price that was charged.</p>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={saving}>{saving ? 'Saving…' : product ? 'Save changes' : 'Save product'}</Button>
        </div>
      </form>
    </Modal>);
}

