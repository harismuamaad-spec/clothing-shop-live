import { useEffect, useState } from 'react';
import { Logo } from './ui/Logo.jsx';
import { cloudEnabled, configError, getSession, onSessionChange, signIn, signUp } from '../lib/supabase.js';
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
  const [mode, setMode] = useState('in');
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
      if (mode === 'in') await signIn(email.trim(), password);
      else if (!(await signUp(email.trim(), password))) {
        setMode('in');
        setMessage({ text: 'Check your email and confirm the address, then sign in.' });
      }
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
          <h1 className="text-lg font-semibold">{mode === 'in' ? 'Sign in to your shop' : 'Create a shop account'}</h1>
          <p className="text-sm text-muted">Stock and Sales Record</p>
        </div>
        <Field label="Email" error={errors.email}>{(a) => <input {...a} name="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Password" error={errors.password}>{(a) => <input {...a} name="password" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} className="input" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        {message && <p role="alert" className={`text-sm ${message.bad ? 'text-bad' : 'text-muted'}`}>{message.text}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}</Button>
        <button type="button" className="link text-sm" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMessage(null); setErrors({}); }}>
          {mode === 'in' ? 'New here? Create an account' : 'Already have an account? Sign in'}
        </button>
      </form>
    </main>
  );
}
