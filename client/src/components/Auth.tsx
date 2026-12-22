import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Activity,
  BarChart3,
  AlertCircle,
} from 'lucide-react';
import type { Profile } from '../../../shared.ts';
import { strong, protect, passwordHint } from '../../../shared.ts';
import { api } from '../api.ts';
import { Brand } from './Brand.tsx';

interface AuthProps {
  onLogin: (profile: Profile) => void;
}

export function Auth({ onLogin }: AuthProps) {
  const [signup, setSignup] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const formData = Object.fromEntries(new FormData(e.currentTarget));
      const password = String(formData.password ?? '');
      if (signup && !strong(password)) {
        setError(passwordHint);
        return;
      }
      const key = await api<JsonWebKey>('key');
      const credential = await protect(password, key);
      const payload: Record<string, string> = {
        email: String(formData.email ?? '').trim(),
        credential,
      };
      if (signup) {
        payload.name = String(formData.name ?? '').trim();
      }
      const profile = await api<Profile>(
        signup ? 'register' : 'login',
        'POST',
        payload,
      );
      onLogin(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-panel auth-showcase" aria-hidden="true">
        <Brand inverted />
        <div className="showcase-copy">
          <span className="eyebrow">Personal Glucose Diary</span>
          <h2>Precision tracking, minus the clutter.</h2>
          <p>
            Log up to four daily blood glucose readings and monitor daily,
            month-to-date, and monthly averages in a calm monochrome workspace.
          </p>
        </div>
        <div className="showcase-features">
          <div className="feature-item">
            <Activity size={18} />
            <div>
              <strong>4 Daily Slots</strong>
              <span>Fasting, breakfast, lunch, and dinner.</span>
            </div>
          </div>
          <div className="feature-item">
            <BarChart3 size={18} />
            <div>
              <strong>Instant Reports</strong>
              <span>Daily, month-to-date, and previous month stats.</span>
            </div>
          </div>
          <div className="feature-item">
            <ShieldCheck size={18} />
            <div>
              <strong>Private &amp; Secure</strong>
              <span>Encrypted credentials and isolated records.</span>
            </div>
          </div>
        </div>
        <div className="showcase-footer">
          <span>Units: mg/dl</span>
          <span>Range: 40–600</span>
          <span>UTC+05:30</span>
        </div>
      </div>

      <section className="auth-panel auth-form-panel">
        <div className="auth-mobile-brand">
          <Brand />
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-header">
            <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
            <p>
              {signup
                ? 'Start logging and analyzing your blood glucose readings.'
                : 'Sign in to view your glucose dashboard and reports.'}
            </p>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentication">
            <button
              type="button"
              role="tab"
              aria-selected={!signup}
              className={!signup ? 'tab active' : 'tab'}
              onClick={() => {
                setSignup(false);
                setVisible(false);
                setError('');
              }}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={signup}
              className={signup ? 'tab active' : 'tab'}
              onClick={() => {
                setSignup(true);
                setVisible(false);
                setError('');
              }}
            >
              Sign up
            </button>
          </div>

          {signup && (
            <label className="field">
              <span>Full name</span>
              <input
                required
                name="name"
                placeholder="e.g. Aarav Mehta"
                autoComplete="name"
              />
            </label>
          )}

          <label className="field">
            <span>Email address</span>
            <input
              required
              type="email"
              name="email"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </label>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <div className="password-wrap">
              <input
                id="auth-password"
                required
                type={visible ? 'text' : 'password'}
                name="password"
                autoComplete={signup ? 'new-password' : 'current-password'}
                placeholder="Enter password"
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible((v) => !v)}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {signup && <p className="hint">{passwordHint}</p>}
          </div>

          {error && (
            <div className="alert" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <button className="btn-primary full-width" disabled={submitting}>
            <span>
              {submitting
                ? 'Please wait...'
                : signup
                  ? 'Create account'
                  : 'Log in'}
            </span>
            {!submitting && <ArrowRight size={17} />}
          </button>

          <p className="auth-switch">
            {signup ? 'Already have an account? ' : 'New to Sweety? '}
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setSignup((s) => !s);
                setVisible(false);
                setError('');
              }}
            >
              {signup ? 'Log in' : 'Create an account'}
            </button>
          </p>
        </form>
      </section>
    </main>
  );
}
