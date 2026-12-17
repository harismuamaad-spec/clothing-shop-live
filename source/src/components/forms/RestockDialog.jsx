import { useRef, useState } from 'react';
import { actions } from '../../lib/actions.js';
import { isWholeNumber } from '../../lib/validation.js';
import { useShop } from '../../store/ShopStore.jsx';
import { Button, Calculated, Field, Modal, useToast } from '../ui/index.jsx';

export function RestockDialog({ product, onClose }) {
    const { commit } = useShop();
    const notify = useToast();
    const [quantity, setQuantity] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const lock = useRef(false);
    const qty = isWholeNumber(quantity) ? Number(quantity) : 0;
    const submit = async (e) => {
        e.preventDefault();
        if (lock.current)
            return;
        lock.current = true;
        setSaving(true);
        const result = await commit(actions.restock(product.id, qty));
        lock.current = false;
        setSaving(false);
        if (!result.ok)
            return setError(result.error);
        notify(`${qty} units of ${product.name} added to stock.`);
        onClose();
    };
    return (<Modal title={`Restock ${product.name}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Units received" error={error}>
          {(a) => <input {...a} name="restock" className="input" inputMode="numeric" value={quantity} onChange={(e) => { setQuantity(e.target.value); setError(''); }}/>}
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Calculated label="Remaining now" value={String(product.remainingStock)}/>
          <Calculated label="Remaining after restock" value={String(product.remainingStock + qty)}/>
        </div>
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Saving…' : 'Add to stock'}</Button>
        </div>
      </form>
    </Modal>);
}

