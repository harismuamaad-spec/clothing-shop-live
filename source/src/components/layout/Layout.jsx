import { useState } from 'react';
import { Logo } from '../ui/Logo.jsx';
import { IconChart, IconDashboard, IconMenu, IconBox, IconReceipt, IconSliders, IconGlobe, IconWarning, IconClose } from '../ui/icons.jsx';
import { cloudEnabled, getSession, signOut } from '../../lib/supabase.js';
import { useShop } from '../../store/ShopStore.jsx';

export const ROUTES = [
    { id: 'dashboard', label: 'Dashboard', icon: IconDashboard },
    { id: 'inventory', label: 'Inventory', icon: IconBox },
    { id: 'sales', label: 'Sales', icon: IconReceipt },
    { id: 'online-store', label: 'Online Store', icon: IconGlobe },
    { id: 'low-stock', label: 'Low Stock', icon: IconWarning },
    { id: 'reports', label: 'Reports', icon: IconChart },
    { id: 'shop-settings', label: 'Settings', icon: IconSliders },
];

export function Layout({ route, children }) {
    const { data, products, warning } = useShop();
    const [open, setOpen] = useState(false);
    const alerts = products.filter((p) => p.status !== 'OK').length;
    return (<div className="shell">
      <div className="topbar">
        <button type="button" className="icon-btn on-dark" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <IconClose /> : <IconMenu />}
        </button>
        <Logo size={24} />
      </div>
      {open && <div className="scrim" onClick={() => setOpen(false)}/>}
      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="brand">
          <Logo size={30} />
          <p className="brand-sub">{data.settings.shopName}</p>
        </div>
        <nav aria-label="Main" className="flex-1 space-y-1 px-3">
          {ROUTES.map(({ id, label, icon: Icon }) => (<a key={id} href={`#${id}`} className="nav-link" aria-current={route === id ? 'page' : undefined} onClick={() => setOpen(false)}>
              <Icon aria-hidden/>
              <span className="flex-1">{label}</span>
              {id === 'low-stock' && alerts > 0 && <span className="nav-count" aria-label={`${alerts} products need attention`}>{alerts}</span>}
            </a>))}
        </nav>
        <div className="px-5 py-4 text-xs text-side-muted">
          <p>Currency: PKR<br />{cloudEnabled ? 'Data is saved in Supabase.' : 'Data is saved on this device.'}</p>
          {cloudEnabled && (
            <>
              <p className="mt-2 truncate">{getSession()?.email}</p>
              <button type="button" className="btn on-dark mt-2 w-full" onClick={signOut}>Sign out</button>
            </>
          )}
        </div>
      </aside>
      <main className="content">
        {warning && <div role="alert" className="notice notice-bad"><IconWarning aria-hidden/>{warning}</div>}
        {children}
      </main>
    </div>);
}

