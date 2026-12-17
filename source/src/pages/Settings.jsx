import { useRef, useState } from 'react';
import { IconDownload, IconReset, IconSave, IconTrash, IconUpload } from '../components/ui/icons.jsx';
import { useShop } from '../store/ShopStore.jsx';
import { actions } from '../lib/actions.js';
import { cloudEnabled } from '../lib/supabase.js';
import { validateSettings } from '../lib/validation.js';
import { createDemoData, emptyData } from '../lib/seed.js';
import { isShopData } from '../lib/storage.js';
import { saveFile } from '../lib/csv.js';
import { dayKey } from '../lib/dates.js';
import { Button, Card, ConfirmDialog, Field, PageHeader, useToast } from '../components/ui/index.jsx';

export function Settings() {
    const { data } = useShop();
    // Remount the form whenever saved settings change (reset, restore, another tab).
    return <SettingsForm key={JSON.stringify(data.settings)}/>;
}

function SettingsForm() {
    const { data, commit } = useShop();
    const notify = useToast();
    const [form, setForm] = useState({ ...data.settings, thresholdText: String(data.settings.lowStockThreshold) });
    const [errors, setErrors] = useState({});
    const [ask, setAsk] = useState(null);
    const file = useRef(null);

    const save = async (e) => {
        e.preventDefault();
        const found = validateSettings(form);
        setErrors(found);
        if (Object.keys(found).length)
            return;
        const { thresholdText, ...rest } = form;
        const result = await commit(actions.saveSettings({ ...rest, shopName: rest.shopName.trim(), lowStockThreshold: Number(thresholdText) }));
        notify(result.ok ? 'Settings saved.' : result.error, result.ok ? 'ok' : 'bad');
    };

    const replace = async (next, done) => {
        const result = await commit(actions.replaceAll(next));
        notify(result.ok ? done : result.error, result.ok ? 'ok' : 'bad');
    };

    const backup = async () => {
        const ok = await saveFile(`shop-backup-${dayKey(new Date())}.json`, JSON.stringify(data, null, 2), 'application/json');
        notify(ok ? 'Backup saved.' : 'The file was not saved.', ok ? 'ok' : 'bad');
    };

    const restore = async (chosen) => {
        if (file.current)
            file.current.value = '';
        if (!chosen)
            return;
        try {
            const next = JSON.parse(await chosen.text());
            if (!isShopData(next))
                throw new Error();
            setAsk({ title: 'Restore this backup?', message: `Current data will be replaced with ${next.products.length} products and ${next.sales.length} sales from ${chosen.name}.`, label: 'Replace data', run: () => next, done: 'Backup restored.' });
        }
        catch {
            notify('That file is not a valid shop backup.', 'bad');
        }
    };

    const input = (key, label, hint) => (<Field label={label} error={errors[key]} hint={hint}>
      {(a) => <input {...a} name={key} className="input" maxLength={120} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}/>}
    </Field>);

    return (<>
      <PageHeader crumbs="Settings" title="Settings" subtitle="Shop details and data."/>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Shop information">
          <form onSubmit={save} noValidate className="space-y-4">
            {input('shopName', 'Shop name')}
            {input('ownerName', 'Owner name')}
            {input('phone', 'Phone number')}
            {input('address', 'Address')}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Currency" hint="Fixed for this system.">{(a) => <input {...a} className="input" value="PKR (Pakistani Rupee)" readOnly/>}</Field>
              {input('thresholdText', 'Low-stock threshold', 'Default is 5. Below this shows Reorder.')}
            </div>
            <div className="flex justify-end"><Button type="submit" variant="primary" icon={<IconSave aria-hidden/>}>Save settings</Button></div>
          </form>
        </Card>
        <div className="space-y-4">
          <Card title="Backup and restore" hint={cloudEnabled ? 'Data is stored in Supabase. A backup file is a second copy.' : 'Data lives in this browser only, so keep a backup.'}>
            <div className="flex flex-wrap gap-2">
              <Button icon={<IconDownload aria-hidden/>} onClick={backup}>Download backup</Button>
              <Button icon={<IconUpload aria-hidden/>} onClick={() => file.current?.click()}>Restore from backup</Button>
              <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => restore(e.target.files?.[0])}/>
            </div>
          </Card>
          <Card title="Demonstration data">
            <p className="mb-3 text-sm text-muted">The app starts with sample products and sales for demonstration. Reset brings them back. Clear gives you an empty shop for real records.</p>
            <div className="flex flex-wrap gap-2">
              <Button icon={<IconReset aria-hidden/>} onClick={() => setAsk({ title: 'Reset demo data?', message: 'All products, sales and settings will be replaced with the original sample data.', label: 'Reset data', run: () => createDemoData(), done: 'Demo data restored.' })}>Reset demo data</Button>
              <Button variant="danger" icon={<IconTrash aria-hidden/>} onClick={() => setAsk({ title: 'Clear all records?', message: 'Every product and sale will be permanently removed. Shop settings are kept. Download a backup first if you may need this data.', label: 'Clear records', run: () => emptyData(data), done: 'All records cleared.' })}>Clear all records</Button>
            </div>
          </Card>
        </div>
      </div>
      {ask && <ConfirmDialog title={ask.title} message={ask.message} confirmLabel={ask.label} onCancel={() => setAsk(null)} onConfirm={() => { setAsk(null); replace(ask.run(), ask.done); }}/>}
    </>);
}

