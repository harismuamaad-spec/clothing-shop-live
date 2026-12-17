import { Component, useEffect, useState } from 'react';
import { AuthGate } from './components/AuthGate.jsx';
import { ShopProvider } from './store/ShopStore.jsx';
import { ToastProvider } from './components/ui/index.jsx';
import { Layout, ROUTES } from './components/layout/Layout.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { Inventory } from './pages/Inventory.jsx';
import { Sales } from './pages/Sales.jsx';
import { OnlineStore } from './pages/OnlineStore.jsx';
import { LowStock } from './pages/LowStock.jsx';
import { Reports } from './pages/Reports.jsx';
import { Settings } from './pages/Settings.jsx';

const PAGES = {
    dashboard: Dashboard, inventory: Inventory, sales: Sales, 'online-store': OnlineStore, 'low-stock': LowStock, reports: Reports, 'shop-settings': Settings,
};

const readRoute = () => {
    const id = window.location.hash.slice(1);
    return ROUTES.some((r) => r.id === id) ? id : 'dashboard';
};

class ErrorBoundary extends Component {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    render() {
        if (!this.state.failed)
            return this.props.children;
        return (<div role="alert" className="p-8">
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="my-2 text-sm text-muted">Your saved data has not been deleted. Reload the page to continue.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>
      </div>);
    }
}

export function App() {
    const [route, setRoute] = useState(readRoute);
    useEffect(() => {
        const change = () => { setRoute(readRoute()); window.scrollTo(0, 0); };
        window.addEventListener('hashchange', change);
        return () => window.removeEventListener('hashchange', change);
    }, []);
    useEffect(() => { document.title = 'Kamil Attire'; }, []);
    const Page = PAGES[route];
    return (<ErrorBoundary>
      <AuthGate>
        {(userId) => (
          <ShopProvider key={userId ?? 'local'}>
            <ToastProvider>
              <Layout route={route}><Page key={route}/></Layout>
            </ToastProvider>
          </ShopProvider>
        )}
      </AuthGate>
    </ErrorBoundary>);
}

