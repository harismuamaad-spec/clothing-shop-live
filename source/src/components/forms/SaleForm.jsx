import { useRef, useState } from 'react';
import { IconCheckCircle } from '../ui/icons.jsx';
import { CHANNELS, channelName } from '../../constants.js';
import { actions } from '../../lib/actions.js';
import { saleAmount, saleProfit } from '../../lib/calculations.js';
import { isWholeNumber } from '../../lib/validation.js';
import { pkr } from '../../lib/format.js';
import { useShop } from '../../store/ShopStore.jsx';
import { Button, Calculated, Field, Modal, StatusBadge, useToast } from '../ui/index.jsx';

const newRequestId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function SaleForm({ onDone, wide, channel }) {
    const { products, commit } = useShop();
    const notify = useToast();
    const [where, setWhere] = useState('store');
    const soldThrough = channel ?? where;
    const [productId, setProductId] = useState('');
    const [quantity, setQuantity] = useState('1');
    const [review, setReview] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const lock = useRef(false);

    const product = products.find((p) => p.id === productId);
    const qty = isWholeNumber(quantity) ? Number(quantity) : 0;
    let quantityError = '';
    if (product) {
        if (product.remainingStock === 0)
            quantityError = 'This product is out of stock.';
        else if (qty < 1)
            quantityError = 'Enter a whole number of 1 or more.';
        else if (qty > product.remainingStock)
            quantityError = `Only ${product.remainingStock} units are available.`;
    }
    const valid = !!product && !quantityError;

    const submit = (e) => {
        e.preventDefault();
        if (!product)
            return setError('Select a product first.');
        if (!valid)
            return;
        setError('');
        setReview({ requestId: newRequestId(), price: product.sellingPrice });
    };

    const confirm = () => {
        if (!review || lock.current)
            return;
        lock.current = true;
        setSaving(true);
        // A short pause shows the saving state; the lock stops a double click from saving twice.
        setTimeout(async () => {
            const result = await commit(actions.recordSale(productId, qty, review.requestId, review.price, soldThrough));
            lock.current = false;
            setSaving(false);
            setReview(null);
            if (!result.ok) {
                setError(result.error);
                notify(result.error, 'bad');
                return;
            }
            notify(`${channelName(soldThrough)} sale ${result.value.id} recorded: ${result.value.quantity} × ${result.value.productName}.`);
            setProductId('');
            setQuantity('1');
            onDone?.();
        }, 350);
    };

    return (<form onSubmit={submit} noValidate className="space-y-4">
      <div className={wide ? `grid items-start gap-4 ${channel ? 'md:grid-cols-[3fr_1fr]' : 'md:grid-cols-[3fr_1fr_1fr]'}` : 'space-y-4'}>
      <Field label="Product" error={!product ? error : undefined}>
        {(a) => (<select {...a} name="product" className="input" value={productId} onChange={(e) => { setProductId(e.target.value); setError(''); }}>
            <option value="">Select a product</option>
            {[...products].sort((x, y) => x.name.localeCompare(y.name)).map((p) => (<option key={p.id} value={p.id} disabled={p.remainingStock === 0}>
                {p.name} ({p.size}) · {p.id} · {p.remainingStock === 0 ? 'out of stock' : `${p.remainingStock} left`}
              </option>))}
          </select>)}
      </Field>
      {!channel && (<Field label="Sold through">
        {(a) => (<select {...a} name="channel" className="input" value={where} onChange={(e) => setWhere(e.target.value)}>
            {CHANNELS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>)}
      </Field>)}
      <Field label="Quantity sold" error={quantityError || (product ? error : undefined)}>
        {(a) => <input {...a} name="quantity" className="input" inputMode="numeric" value={quantity} onChange={(e) => { setQuantity(e.target.value); setError(''); }}/>}
      </Field>
      </div>
      <div className={`grid grid-cols-2 gap-2 ${wide ? 'lg:grid-cols-4' : ''}`}>
        <Calculated label="Selling price per unit" value={product ? pkr(product.sellingPrice) : '–'}/>
        <Calculated label="Available now" value={product ? String(product.remainingStock) : '–'}/>
        <Calculated label="Sale total" testid="sale-total" value={valid ? pkr(saleAmount(product.sellingPrice, qty)) : '–'}/>
        <Calculated label="Profit on this sale" testid="sale-profit" value={valid ? pkr(saleProfit(product.sellingPrice, product.buyingPrice, qty)) : '–'}/>
      </div>
      {product && <div className="flex items-center gap-2 text-xs text-muted">Current status <StatusBadge status={product.status}/></div>}
      <Button type="submit" variant="primary" className={wide ? 'w-full sm:w-auto' : 'w-full'} disabled={!!product && !valid} icon={<IconCheckCircle aria-hidden/>}>Review sale</Button>

      {review && product && (<Modal title="Confirm sale" onClose={() => !saving && setReview(null)}>
          <dl className="summary">
            <div><dt>Sold through</dt><dd>{channelName(soldThrough)}</dd></div>
            <div><dt>Product</dt><dd>{product.name} ({product.size})</dd></div>
            <div><dt>Quantity</dt><dd>{qty}</dd></div>
            <div><dt>Unit price</dt><dd>{pkr(review.price)}</dd></div>
            <div><dt>Total amount</dt><dd>{pkr(saleAmount(review.price, qty))}</dd></div>
            <div><dt>Profit</dt><dd>{pkr(saleProfit(review.price, product.buyingPrice, qty))}</dd></div>
            <div><dt>Stock after sale</dt><dd>{Math.max(0, product.remainingStock - qty)}</dd></div>
          </dl>
          <div className="mt-5 flex justify-end gap-2">
            <Button onClick={() => setReview(null)} disabled={saving}>Back</Button>
            <Button variant="primary" onClick={confirm} disabled={saving} data-autofocus>
              {saving && <span className="spinner" aria-hidden/>}
              {saving ? 'Saving…' : 'Confirm sale'}
            </Button>
          </div>
        </Modal>)}
    </form>);
}

