import { useEffect, useState } from 'react';
import { Logo } from './ui/Logo.jsx';
import { cloudEnabled, configError, getSession, onSessionChange, signIn } from '../lib/supabase.js';
import { Button, Field } from './ui/index.jsx';

/** With Supabase configured, shows the sign-in screen until a user is signed in. */
export function AuthGate({ children }) {
  const [session, setSession] = useState(getSession);
  useEffect(() => onSessionChange(setSession), []);
  if (configError) return <div className="gate"><div role="alert" className="card gate-card p-5">{configError}</div></div>;
  if (!cloudEnabled) return children(null);
  return session ? children(session.userId) : <SignIn />;
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const found = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = 'Enter a valid email address.';
    if (password.length < 6) found.password = 'Use at least 6 characters.';
    setErrors(found);
    setMessage(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await signIn(email.trim(), password);
    } catch (error) {
      setMessage({ text: error.message, bad: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="gate">
      <form onSubmit={submit} noValidate className="card gate-card space-y-4 p-5">
        <div className="gate-brand">
          <Logo size={44} />
          <p className="brand-sub">Attire</p>
        </div>
        <div>
          <h1 className="text-lg font-semibold">Sign in to your shop</h1>
          <p className="text-sm text-muted">Stock and Sales Record</p>
        </div>
        <Field label="Email" error={errors.email}>{(a) => <input {...a} name="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Password" error={errors.password}>{(a) => <input {...a} name="password" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        {message && <p role="alert" className={`text-sm ${message.bad ? 'text-bad' : 'text-muted'}`}>{message.text}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? 'Please wait…' : 'Sign in'}</Button>
        <p className="text-xs text-muted">Private shop. Accounts are added by the shop owner.</p>
      </form>
    </main>
  );
}
