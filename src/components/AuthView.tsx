import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, FileText, Languages, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { loginDemoUser, loginUser, registerUser } from '../services/api';
import type { User } from '../types';

interface AuthViewProps {
  onAuthenticated: (token: string, user: User) => void;
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'register'
          ? await registerUser({ name: name.trim(), email: email.trim(), password })
          : await loginUser({ email: email.trim(), password });
      onAuthenticated(result.token, result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoAccess() {
    setError(null);
    setSubmitting(true);
    try {
      const result = await loginDemoUser();
      onAuthenticated(result.token, result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F8FC] flex flex-col lg:flex-row">
      {/* Left Brand Showcase */}
      <div className="lg:w-[46%] bg-gradient-to-br from-[#172D69] via-[#263C85] to-[#5C50D9] text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight font-[Manrope]">
              DocuTrust AI
            </span>
          </div>

          <div className="mt-12 lg:mt-20 max-w-md">
            <p className="text-sm font-medium text-indigo-200 mb-3">
              Document Intelligence Platform
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight text-white">
              Understand your documents. Trust every detail.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-indigo-100/90 leading-relaxed">
              Centralize agreements, invoices, and compliance policies in one secure workspace with structured AI analysis, verification checks, and multi-language simplification.
            </p>

            <ul className="mt-8 space-y-4 text-sm text-indigo-50">
              <li className="flex items-start gap-3">
                <FileText className="w-5 h-5 text-indigo-200 shrink-0 mt-0.5" />
                <span>Instant AI clause, entity, and risk extraction from PDF and text files</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-indigo-200 shrink-0 mt-0.5" />
                <span>Automated completeness and compliance verification checks</span>
              </li>
              <li className="flex items-start gap-3">
                <Languages className="w-5 h-5 text-indigo-200 shrink-0 mt-0.5" />
                <span>Plain-language summaries translated across 8 global languages</span>
              </li>
            </ul>
          </div>
        </div>

        <p className="mt-10 text-xs text-indigo-200/80">
          JWT-authenticated workspace · Server-side document intelligence
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[440px] bg-white rounded-2xl border border-[#E9EAF3] p-7 sm:p-9 shadow-[0_8px_30px_rgba(23,45,105,0.05)]">
          <div className="mb-6">
            <BrandLogo />
            <h2 className="mt-5 text-2xl font-bold text-[#20213A]">
              {mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}
            </h2>
            <p className="mt-1.5 text-sm text-[#898BA2]">
              {mode === 'login'
                ? 'Access your documents, analysis reports, and verification history.'
                : 'Start organizing and analyzing your documents with DocuTrust AI.'}
            </p>
          </div>

          {/* Mode Toggle */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] mb-6"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 text-sm font-medium rounded-lg transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#20213A] shadow-xs'
                  : 'text-[#898BA2] hover:text-[#20213A]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 text-sm font-medium rounded-lg transition-colors ${
                mode === 'register'
                  ? 'bg-white text-[#20213A] shadow-xs'
                  : 'text-[#898BA2] hover:text-[#20213A]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium text-[#20213A] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Elena Vance"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] placeholder:text-[#898BA2] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-[#20213A] mb-1.5"
              >
                Work Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] placeholder:text-[#898BA2] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-[#20213A] mb-1.5"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] placeholder:text-[#898BA2] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 px-4 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>
                {submitting
                  ? 'Authenticating...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E9EAF3]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-[#898BA2]">or explore immediately</span>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleDemoAccess}
            className="w-full py-2.5 px-4 rounded-xl border border-[#E9EAF3] bg-[#F7F8FC] hover:bg-[#EEF0FA] text-[#20213A] text-sm font-semibold transition-colors cursor-pointer"
          >
            Open Sample Workspace (Elena Vance)
          </button>
        </div>
      </div>
    </div>
  );
}
