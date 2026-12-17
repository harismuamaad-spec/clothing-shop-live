import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { IconChevronLeft, IconChevronRight, IconErrorCircle, IconCheckCircle, IconInbox, IconSearch, IconWarning, IconClose, IconCrossCircle } from './icons.jsx';
export function Button({ variant = 'secondary', icon, children, className = '', ...rest }) {
    return (<button type="button" {...rest} className={`btn btn-${variant} ${className}`}>
      {icon}
      {children}
    </button>);
}

export function IconButton({ label, children, danger, ...rest }) {
    return (<button type="button" aria-label={label} title={label} {...rest} className={`icon-btn ${danger ? 'icon-btn-danger' : ''}`}>
      {children}
    </button>);
}

export function PageHeader({ crumbs, title, subtitle, actions }) {
    return (<header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1 text-xs text-muted">
          <a href="#dashboard" className="hover:text-accent">Home</a>
          <IconChevronRight aria-hidden/>
          <span aria-current="page">{crumbs}</span>
        </nav>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>);
}

export function Card({ title, hint, actions, children, className = '', flush }) {
    return (<section className={`card min-w-0 ${className}`}>
      {title && (<div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold">{title}</h2>
            {hint && <p className="text-xs text-muted">{hint}</p>}
          </div>
          {actions}
        </div>)}
      <div className={flush ? '' : 'p-4'}>{children}</div>
    </section>);
}

export function StatCard({ label, value, note, icon, tone = 'neutral', href }) {
    const body = (<>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
        <span aria-hidden className={`stat-icon stat-${tone}`}>{icon}</span>
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight break-words" data-testid={`stat-${label}`}>{value}</div>
      <div className="mt-1 text-xs text-muted">{note}</div>
    </>);
    return href ? <a href={href} className="card card-link block min-w-0 p-4">{body}</a> : <div className="card min-w-0 p-4">{body}</div>;
}

export function StatusBadge({ status }) {
    const map = { OK: ['badge-ok', <IconCheckCircle key="i" aria-hidden/>], Reorder: ['badge-warn', <IconWarning key="i" aria-hidden/>], 'Out of Stock': ['badge-bad', <IconCrossCircle key="i" aria-hidden/>] };
    const [cls, icon] = map[status];
    return <span className={`badge ${cls}`}>{icon}{status}</span>;
}

export function EmptyState({ title, text, action }) {
    return (<div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <IconInbox aria-hidden className="text-3xl text-muted"/>
      <p className="font-medium">{title}</p>
      <p className="max-w-sm text-sm text-muted">{text}</p>
      {action}
    </div>);
}

export function Field({ label, error, hint, children }) {
    const id = useId();
    const note = error || hint;
    return (<div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-ink-2">{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && (<p id={`${id}-note`} className={`mt-1 flex items-start gap-1 text-xs ${error ? 'text-bad' : 'text-muted'}`}>
          {error && <IconErrorCircle aria-hidden className="mt-0.5 shrink-0"/>}
          {note}
        </p>)}
    </div>);
}

/** A calculated value: shaded and not editable, so it reads differently from an input. */
export function Calculated({ label, value, testid }) {
    return (<div className="calc">
      <span className="text-xs text-muted">{label}</span>
      <output className="font-semibold" data-testid={testid}>{value}</output>
    </div>);
}

export function SearchInput({ value, onChange, placeholder }) {
    return (<div className="relative min-w-0">
      <IconSearch aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"/>
      <input type="search" className="input pl-9" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)}/>
    </div>);
}

export function Select({ label, value, onChange, options }) {
    return (<select className="input" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => {
            const [v, t] = typeof o === 'string' ? [o, o] : o;
            return <option key={v} value={v}>{t}</option>;
        })}
    </select>);
}

export function Modal({ title, onClose, children, wide }) {
    const ref = useRef(null);
    const close = useRef(onClose);
    close.current = onClose;
    useEffect(() => {
        const previous = document.activeElement;
        const box = ref.current;
        (box.querySelector('input, select, [data-autofocus]') ?? box).focus();
        const key = (e) => {
            if (e.key === 'Escape')
                close.current();
            if (e.key !== 'Tab')
                return;
            const items = box.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]');
            if (!items.length)
                return;
            const first = items[0];
            const last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            }
            else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', key);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', key);
            document.body.style.overflow = '';
            previous?.focus?.();
        };
    }, []);
    return (<div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={`modal ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
          <h2 className="font-semibold">{title}</h2>
          <IconButton label="Close" onClick={onClose}><IconClose /></IconButton>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>);
}

export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel }) {
    return (<Modal title={title} onClose={onCancel}>
      <p className="text-sm text-ink-2">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onCancel} data-autofocus>Cancel</Button>
        <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>);
}
const ToastContext = createContext(() => { });
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
    const [items, setItems] = useState([]);
    const next = useRef(0);
    const notify = useCallback((message, tone = 'ok') => {
        const id = ++next.current;
        setItems((list) => [...list.slice(-2), { id, message, tone }]);
        setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 4500);
    }, []);
    return (<ToastContext.Provider value={notify}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (<div key={t.id} role="status" className={`toast ${t.tone === 'bad' ? 'toast-bad' : ''}`}>
            {t.tone === 'bad' ? <IconErrorCircle aria-hidden/> : <IconCheckCircle aria-hidden/>}
            <span>{t.message}</span>
          </div>))}
      </div>
    </ToastContext.Provider>);
}

export function usePagination(rows, resetKey, size = 10) {
    const [state, setState] = useState({ page: 1, key: resetKey });
    const pages = Math.max(1, Math.ceil(rows.length / size));
    const page = state.key === resetKey ? Math.min(state.page, pages) : 1;
    return { rows: rows.slice((page - 1) * size, page * size), page, pages, size, total: rows.length, setPage: (p) => setState({ page: p, key: resetKey }) };
}

export function Pagination({ page, pages, total, size, setPage }) {
    if (!total)
        return null;
    return (<div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-muted">
      <span>Showing {(page - 1) * size + 1} to {Math.min(page * size, total)} of {total}</span>
      <div className="flex items-center gap-2">
        <IconButton label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}><IconChevronLeft /></IconButton>
        <span>Page {page} of {pages}</span>
        <IconButton label="Next page" disabled={page === pages} onClick={() => setPage(page + 1)}><IconChevronRight /></IconButton>
      </div>
    </div>);
}

