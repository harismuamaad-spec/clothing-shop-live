import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { buildProductViews } from '../lib/calculations.js';
import { createDemoData } from '../lib/seed.js';
import { isShopData, loadData, readLatest, saveData, STORAGE_KEY } from '../lib/storage.js';
import { cloudEnabled, rpc, signOut } from '../lib/supabase.js';

const Context = createContext(null);

function Provider({ data, warning, commit, children }) {
  const products = useMemo(() => buildProductViews(data.products, data.sales, data.settings.lowStockThreshold), [data]);
  return <Context.Provider value={{ data, products, warning, commit }}>{children}</Context.Provider>;
}

/** Saves in this browser. Used while Supabase is not configured. */
function LocalProvider({ children }) {
  const [initial] = useState(loadData);
  const [data, setData] = useState(initial.data);
  const [warning, setWarning] = useState(initial.warning);
  const ref = useRef(data);

  const commit = useCallback(async (action) => {
    const result = action.local(readLatest(ref.current));
    if (!result.ok) return result;
    if (!saveData(result.data)) setWarning('Changes could not be saved in this browser. They will be lost when you close the page.');
    ref.current = result.data;
    setData(result.data);
    return result;
  }, []);

  useEffect(() => {
    const sync = (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const next = JSON.parse(e.newValue);
        if (isShopData(next)) {
          ref.current = next;
          setData(next);
        }
      } catch {
        /* ignore unreadable writes from elsewhere */
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  return <Provider data={data} warning={warning} commit={commit}>{children}</Provider>;
}

async function fetchShop() {
  let data = await rpc('get_shop');
  if (!data) {
    // First sign in: give the new account the demonstration data.
    await rpc('init_shop', { d: createDemoData() });
    data = await rpc('get_shop');
  }
  if (!isShopData(data)) throw new Error('The data returned by Supabase is not in the expected form. Check that schema.sql was run.');
  return data;
}

/** Saves in Supabase. The database is the source of truth; the app re-reads it after every change. */
function CloudProvider({ children }) {
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState('');
  const [warning, setWarning] = useState('');
  const ref = useRef(null);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const turn = ++latest.current;
    const next = await fetchShop();
    if (turn !== latest.current) return;
    ref.current = next;
    setData(next);
    setWarning('');
    setFailure('');
  }, []);

  const first = useCallback(() => {
    setFailure('');
    reload().catch((e) => setFailure(e.message));
  }, [reload]);

  useEffect(() => {
    first();
    const refresh = () => ref.current && reload().catch((e) => setWarning(`Figures may be out of date. ${e.message}`));
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [first, reload]);

  const commit = useCallback(async (action) => {
    const checked = action.local(ref.current);
    if (!checked.ok) return checked;
    let value;
    try {
      value = await rpc(...action.remote());
    } catch (error) {
      await reload().catch(() => {});
      const unsure = error.status === 0 ? ' The change may or may not have been saved, so check before trying again.' : '';
      return { ok: false, error: error.message + unsure };
    }
    await reload().catch((e) => setWarning(`Saved, but the screen could not be refreshed. ${e.message}`));
    return { ok: true, data: ref.current, value: value ?? checked.value };
  }, [reload]);

  if (!data) {
    return (
      <div className="gate">
        <div className="card gate-card p-5 text-center">
          {failure ? (
            <div role="alert" className="space-y-3">
              <h1 className="text-lg font-semibold">Could not load your shop</h1>
              <p className="text-sm text-muted">{failure}</p>
              <div className="flex justify-center gap-2">
                <button type="button" className="btn btn-primary" onClick={first}>Try again</button>
                <button type="button" className="btn btn-secondary" onClick={signOut}>Sign out</button>
              </div>
            </div>
          ) : <p role="status" className="text-sm text-muted">Loading your shop…</p>}
        </div>
      </div>
    );
  }
  return <Provider data={data} warning={warning} commit={commit}>{children}</Provider>;
}

export const ShopProvider = cloudEnabled ? CloudProvider : LocalProvider;

export function useShop() {
  const store = useContext(Context);
  if (!store) throw new Error('useShop must be used inside ShopProvider');
  return store;
}
