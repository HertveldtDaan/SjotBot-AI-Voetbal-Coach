import { FormEvent, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthFormShell } from '../components/AuthFormShell';
import { useAuth } from '../context/AuthContext';
import type { ApiRequestError, ApiValidationError } from '../lib/api';

const ageGroupOptions = ['U5','U6','U7','U8','U9', 'U10','U11', 'U12','U13', 'U14','U15', 'U16','U17'];

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [ageGroupPlayers, setAgeGroupPlayers] = useState(ageGroupOptions[0]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ApiValidationError>({});
  const [submitting, setSubmitting] = useState(false);
  const [gdprAccepted, setGdprAccepted] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const passwordHint = useMemo(
    () => 'Minimaal 6 tekens met hoofd- en kleine letters, een cijfer en een speciaal teken.',
    [],
  );

  const validatePassword = (value: string) => {
    const errors: string[] = [];

    if (value.length < 6) {
      errors.push('Wachtwoord moet minstens 6 tekens lang zijn.');
    }
    if (!/[A-Z]/.test(value)) {
      errors.push('Wachtwoord moet minstens één hoofdletter bevatten.');
    }
    if (!/[a-z]/.test(value)) {
      errors.push('Wachtwoord moet minstens één kleine letter bevatten.');
    }
    if (!/\d/.test(value)) {
      errors.push("Wachtwoord moet minstens één cijfer ('0'-'9') bevatten.");
    }
    if (!/[^A-Za-z0-9]/.test(value)) {
      errors.push('Wachtwoord moet minstens één speciaal teken bevatten.');
    }

    return errors;
  };

  const renderFieldErrors = (messages?: string[]) => {
    if (!messages || messages.length === 0) {
      return null;
    }

    return (
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-error">
        {messages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!gdprAccepted) {
      setErrorMessage('Gelieve akkoord te gaan met de privacyvoorwaarden.');
      return;
    }

    const nextFieldErrors: ApiValidationError = {};
    const passwordErrors = validatePassword(password);

    if (passwordErrors.length > 0) {
      nextFieldErrors.Password = passwordErrors;
    }

    if (password !== confirmPassword) {
      nextFieldErrors.ConfirmPassword = ['Wachtwoorden komen niet overeen.'];
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      const allMessages = Object.values(nextFieldErrors).flat();
      setErrorMessage(
        allMessages.length > 1 ? 'Gelieve aan de volgende vereisten te voldoen:' : allMessages[0],
      );
      setFieldErrors(nextFieldErrors);
      return;
    }

    setErrorMessage(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      await register({ name, ageGroupPlayers, email, password });
      navigate('/chatbot', { replace: true });
    } catch (caughtError) {
      let apiError = caughtError as ApiRequestError;

      if (typeof apiError.message === 'string' && apiError.message.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(apiError.message);
          apiError = { ...apiError, ...parsed };
        } catch {
          // Ignore
        }
      }
      
      const allErrors = apiError.errors ? Object.values(apiError.errors).flat() : [];

      if (allErrors.length > 0) {
        setFieldErrors(apiError.errors || {});
        setErrorMessage(allErrors.length === 1 ? allErrors[0] : 'Gelieve aan de volgende vereisten te voldoen:');
      } else {
        const msg = apiError.message || apiError.detail || apiError.title || 'Er is een onverwachte fout opgetreden';
        setErrorMessage(msg.trim().startsWith('{') ? 'Registration failed' : msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFormShell
      title="Voetbal Vlaanderen SjotBot"
      description="Maak je coachprofiel aan."
    >
      <form className="space-y-6" onSubmit={handleSubmit}>

        <div>
          <label className="block font-body text-label text-on-surface-variant mb-1" htmlFor="name">
            Naam
          </label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`block w-full rounded-lg border py-3 px-4 text-on-surface shadow-sm focus:ring-primary font-body text-body bg-surface ${
              fieldErrors.Name ? 'border-error focus:border-error' : 'border-outline-variant focus:border-primary'
            }`}
            placeholder="Arthur"
            required
            type="text"
          />
          {renderFieldErrors(fieldErrors.Name)}
        </div>

        <div>
          <label className="block font-body text-label text-on-surface-variant mb-1" htmlFor="age-group">
            Leeftijdsgroep spelers
          </label>
          <select
            id="age-group"
            value={ageGroupPlayers}
            onChange={(e) => setAgeGroupPlayers(e.target.value)}
            className={`block w-full rounded-lg border py-3 px-4 text-on-surface shadow-sm focus:ring-primary font-body text-body bg-surface ${
              fieldErrors.AgeGroupPlayers ? 'border-error focus:border-error' : 'border-outline-variant focus:border-primary'
            }`}
          >
            {ageGroupOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          {renderFieldErrors(fieldErrors.AgeGroupPlayers)}
        </div>

        <div>
          <label className="block font-body text-label text-on-surface-variant mb-1" htmlFor="email">
            E-mailadres
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`block w-full rounded-lg border py-3 px-4 text-on-surface shadow-sm focus:ring-primary font-body text-body bg-surface ${
              fieldErrors.Email ? 'border-error focus:border-error' : 'border-outline-variant focus:border-primary'
            }`}
            placeholder="coach@voorbeeld.be"
            required
          />
          {renderFieldErrors(fieldErrors.Email)}
        </div>

        <div>
          <label className="block font-body text-label text-on-surface-variant mb-1" htmlFor="password">
            Wachtwoord
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`block w-full rounded-lg border py-3 px-4 pr-11 text-on-surface shadow-sm focus:ring-primary font-body text-body bg-surface ${
                fieldErrors.Password ? 'border-error focus:border-error' : 'border-outline-variant focus:border-primary'
              }`}
              placeholder="Kies een veilig wachtwoord"
              required
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-on-surface-variant transition-colors hover:text-primary"
              aria-label={showPassword ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'}
              aria-pressed={showPassword}
            >
              <span className="material-symbols-outlined text-lg">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
          <p className="mt-2 text-on-surface-variant text-meta font-body">{passwordHint}</p>
          {renderFieldErrors(fieldErrors.Password)}
        </div>

        <div>
          <label className="block font-body text-label text-on-surface-variant mb-1" htmlFor="confirm-password">
            Herhaal wachtwoord
          </label>
          <div className="relative">
            <input
              id="confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`block w-full rounded-lg border py-3 px-4 pr-11 text-on-surface shadow-sm focus:ring-primary font-body text-body bg-surface ${
                fieldErrors.ConfirmPassword ? 'border-error focus:border-error' : 'border-outline-variant focus:border-primary'
              }`}
              placeholder="Herhaal je wachtwoord"
              required
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((current) => !current)}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-on-surface-variant transition-colors hover:text-primary"
              aria-label={showConfirmPassword ? 'Herhaal wachtwoord verbergen' : 'Herhaal wachtwoord tonen'}
              aria-pressed={showConfirmPassword}
            >
              <span className="material-symbols-outlined text-lg">
                {showConfirmPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
          {renderFieldErrors(fieldErrors.ConfirmPassword)}
        </div>

        <div className="flex items-start gap-3">
          <input
            id="gdpr-accepted"
            type="checkbox"
            checked={gdprAccepted}
            onChange={(e) => setGdprAccepted(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-outline-variant text-primary focus:ring-primary"
            required
          />
          <label htmlFor="gdpr-accepted" className="text-body text-on-surface-variant font-body">
            Ik ga akkoord met de{' '}
            <button
              type="button"
              className="text-blue-600 underline cursor-pointer"
              onClick={() => setShowModal(true)}
            >
              Privacyvoorwaarden
            </button>
          </label>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting || !gdprAccepted}
            className="w-full flex justify-center py-4 px-4 border border-transparent rounded-lg shadow-sm font-h1 text-h1 text-white bg-primary-container hover:bg-primary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-container transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? 'Account aanmaken...' : 'Account aanmaken'}
          </button>
        </div>
      </form>

      <p className="mt-4 text-center font-meta text-meta text-on-surface-variant">
        Ben je al geregistreerd?{' '}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Terug naar inloggen
        </Link>
      </p>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center px-4">
          <div className="w-full max-w-lg bg-surface-container-lowest rounded-xl shadow-lg border border-outline-variant p-6">
            <h2 className="font-display text-h1 text-on-surface mb-3">Privacy &amp; Onderzoek (VUB)</h2>
            <p className="font-body text-body text-on-surface-variant">
              Voor een academisch onderzoek (VUB-thesis) rond AI-gebruik bij trainers, worden alle ingevoerde chats en de gegenereerde antwoorden veilig opgeslagen. Deze data wordt uitsluitend gebruikt om het leerproces van trainers te analyseren. Door akkoord te gaan, geef je toestemming voor deze gegevensverwerking.
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-h1 hover:bg-primary/90 transition-colors"
                onClick={() => setShowModal(false)}
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthFormShell>
  );
}