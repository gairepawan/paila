import React, { useEffect, useState } from 'react';
import { Lock, Mail, User as UserIcon, X } from 'lucide-react';
import { PailaLogoMark } from './PailaLogo';

export type AuthMode = 'signin' | 'signup' | 'reset';

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onSignIn: (email: string, password: string) => Promise<AuthResult>;
  onSignUp: (name: string, email: string, password: string) => Promise<AuthResult>;
  onResetPassword: (email: string) => Promise<AuthResult>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'signin',
  onClose,
  onSignIn,
  onSignUp,
  onResetPassword,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setInfo(null);
      setPassword('');
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      if (mode === 'signin') {
        const res = await onSignIn(email.trim(), password);
        if (!res.ok) setError(res.error ?? 'Could not sign in.');
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          return;
        }
        const res = await onSignUp(name.trim(), email.trim(), password);
        if (!res.ok) setError(res.error ?? 'Could not create account.');
      } else {
        const res = await onResetPassword(email.trim());
        if (res.ok) {
          setInfo('Password reset link sent — check your inbox.');
        } else {
          setError(res.error ?? 'Could not send reset email.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E352B]/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-[#FFFFFF] border border-[#E3E1D7] rounded-2xl shadow-2xl overflow-hidden animate-fade-up"
        role="dialog"
        aria-modal="true"
        aria-label="Sign in to Paila"
      >
        <div className="relative px-6 pt-6 pb-4 text-center bg-[#FAF9F4] border-b border-[#ECEAE1]">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 p-1.5 rounded-lg text-[#5A7263] hover:bg-[#ECEAE1] hover:text-[#1E352B] cursor-pointer"
            aria-label="Close sign in dialog"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex justify-center">
            <PailaLogoMark size={52} className="rounded-[14px] shadow-xs" />
          </div>
          <h2 className="text-2xl font-bold tracking-[-0.03em] text-[#1E352B] mt-2.5 leading-none">
            Paila.
          </h2>
          <p className="font-nepali text-xs text-[#5A7263] mt-1">पाइला · Small steps. A meaningful life.</p>
        </div>

        <div className="p-6 space-y-4">
          {mode !== 'reset' && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F1EFE6] border border-[#E3E1D7]">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setInfo(null);
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'signin' ? 'bg-white text-[#1E352B] shadow-xs' : 'text-[#5A7263]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setInfo(null);
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'signup' ? 'bg-white text-[#1E352B] shadow-xs' : 'text-[#5A7263]'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#FBECE9] border border-[#ECCDC7] text-[#8F3D30] text-xs font-medium"
            >
              {error}
            </div>
          )}
          {info && (
            <div className="p-3 rounded-xl bg-[#EDF2E6] border border-[#DCE4D2] text-[#2F5541] text-xs font-medium">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="paila-label">Your Name</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#7A8A80] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    className="paila-input !pl-9"
                    type="text"
                    required
                    maxLength={80}
                    placeholder="John Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="paila-label">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7A8A80] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  className="paila-input !pl-9"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="paila-label !mb-0">Password</label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setError(null);
                        setInfo(null);
                      }}
                      className="text-[11px] font-semibold text-[#2F5541] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7A8A80] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    className="paila-input !pl-9"
                    type="password"
                    required
                    minLength={mode === 'signup' ? 6 : 1}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full paila-btn-primary !py-2.5 disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'signin'
                ? 'Sign In to Paila'
                : mode === 'signup'
                ? 'Create My Account'
                : 'Send Reset Link'}
            </button>
          </form>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
                setInfo(null);
              }}
              className="w-full text-center text-xs font-semibold text-[#5A7263] hover:text-[#1E352B] cursor-pointer"
            >
              Back to Sign In
            </button>
          )}

          <p className="text-center text-[11px] text-[#7A8A80] pt-1">
            हरेक पाइला, नयाँ सम्भावना। · Your entries are private to your account.
          </p>
        </div>
      </div>
    </div>
  );
};
