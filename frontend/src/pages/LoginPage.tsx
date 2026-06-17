import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthFormShell } from '../components/AuthFormShell';
import { useAuth } from '../context/AuthContext';

type LocationState = { from?: { pathname?: string } };

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as LocationState | null)?.from?.pathname ?? '/chatbot';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const profile = await login(email, password);
      if (profile.isAdmin) {
        navigate('/admin', { replace: true });
      } else {
        navigate(from, { replace: true });
      }
    } catch (caughtError) {
      setError(extractMessage(caughtError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFormShell
      title="Voetbal Vlaanderen SjotBot"
      description="Log in om je reflecties te bekijken en te beheren."
    >
      <form className="space-y-6" onSubmit={handleSubmit}>
        <div>
          <label className="block font-label text-label text-on-surface-variant mb-1" htmlFor="email">
            E-mailadres
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="block w-full rounded-full border-outline-variant py-3 px-4 text-on-surface shadow-sm focus:border-primary focus:ring-primary font-body text-body bg-surface"
            placeholder="jan.peeters@email.com"
          />
        </div>

        <div>
          <label className="block font-label text-label text-on-surface-variant mb-1" htmlFor="password">
            Wachtwoord
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="block w-full rounded-full border-outline-variant py-3 px-4 pr-10 text-on-surface shadow-sm focus:border-primary focus:ring-primary font-body text-body bg-surface"
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-on-surface-variant hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-lg">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-error/20 bg-error-container/20 px-4 py-3 text-sm text-error">
            {error}
          </div>
        ) : null}

        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-lg shadow-sm font-h1 text-h1 text-on-primary bg-primary-container hover:bg-primary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>{submitting ? 'Bezig met inloggen...' : 'Inloggen'}</span>
            {!submitting && <span className="material-symbols-outlined ml-2 text-lg">arrow_forward</span>}
          </button>
        </div>
      </form>

      <p className="mt-8 text-center font-meta text-meta text-on-surface-variant">
        Nog geen account?{' '}
        <Link to="/register" className="font-semibold text-primary hover:underline">
          Registreer hier
        </Link>
      </p>

      <div className="mt-6 text-center">
        <div className="relative flex items-center justify-center mb-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-outline-variant" />
          </div>
          <span className="relative bg-surface px-3 font-label text-label text-outline">of</span>
        </div>
        <button
          type="button"
          onClick={() => navigate('/guest')}
          className="w-full flex justify-center items-center py-3 px-4 border border-outline-variant rounded-lg text-on-surface-variant font-body text-body hover:bg-surface-container-high transition-colors"
        >
          Doorgaan als gast
        </button>
      </div>
    </AuthFormShell>
  );
}

function extractMessage(error: unknown) {
  if (typeof error === 'object' && error !== null) {
    const err = error as {
      status?: number;
      title?: string;
      detail?: string;
      message?: string;
      errors?: Record<string, string[]>;
    };

    if (err.errors?.Credentials?.length) {
      return err.errors.Credentials[0];
    }

    if (err.status === 400 || err.status === 401) {
      return 'Onjuist e-mailadres of wachtwoord.';
    }

    let msg: string | null = err.detail || err.title || err.message || null;
    if (msg && msg.trim().startsWith('{')) msg = null;
    if (msg) return String(msg);

    if (err.errors && typeof err.errors === 'object') {
      for (const [, messages] of Object.entries(err.errors)) {
        if (Array.isArray(messages) && messages.length > 0) {
          return String(messages[0]);
        }
      }
    }
  }
  return 'Inloggen mislukt';
}