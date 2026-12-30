import { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { PrigoLogo } from '../common/PrigoLogo';

interface LoginScreenProps {
  onSignIn: (identifier: string, password: string) => Promise<void>;
  externalError?: string | null;
}

export function LoginScreen({ onSignIn, externalError }: LoginScreenProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSignIn(identifier, password);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Sign in failed. Check your credentials.';
      if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
        setError('Invalid Email / Login ID or Password.');
      } else if (msg.includes('auth/user-disabled')) {
        setError('Access Denied: your account has been blocked by Admin.');
      } else if (msg.includes('auth/too-many-requests')) {
        setError('Too many attempts. Please try again in a few minutes.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const visibleError = error || externalError;

  return (
    <div className="flex min-h-dvh w-screen flex-col items-center justify-center bg-[#f0f2f5] px-4 py-8">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#e9edef] bg-white shadow-sm">
        <div className="bg-[#008069] px-6 py-6 text-white">
          <PrigoLogo variant="onDark" />
          <p className="mt-3 text-sm text-white/90">
            Sign in with your Email or Login ID
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {visibleError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {visibleError}
            </div>
          )}

          <div>
            <label
              htmlFor="login-id"
              className="mb-1.5 block text-xs font-semibold text-[#54656f]"
            >
              Email or Login ID
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667781]" />
              <input
                id="login-id"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. rahul.tc101 or email"
                className="w-full rounded-xl border border-[#d1d7db] bg-white py-2.5 pl-9 pr-3 text-sm text-[#111b21] outline-none transition focus:border-[#008069] focus:ring-2 focus:ring-[#008069]/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-semibold text-[#54656f]"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667781]" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-[#d1d7db] bg-white py-2.5 pl-9 pr-10 text-sm text-[#111b21] outline-none transition focus:border-[#008069] focus:ring-2 focus:ring-[#008069]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#667781] hover:bg-[#f0f2f5]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00a884] py-2.5 text-sm font-semibold text-white transition hover:bg-[#008069] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              'Sign In'
            )}
          </button>

          <p className="pt-1 text-center text-[11px] text-[#667781]">
            Powered by Firebase Auth & Cloud Firestore
          </p>
        </form>
      </div>
    </div>
  );
}
