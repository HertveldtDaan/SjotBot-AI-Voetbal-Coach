import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api';

type CoachProfile = {
  id: string;
  email: string | null;
  name: string;
  ageGroupPlayers: string;
  isAdmin: boolean;
};

type StoredAuth = {
  token: string;
  coach: CoachProfile;
};

type CoachRegistrationResult = {
  succeeded: boolean;
  coach: CoachProfile | null;
  errors: Record<string, string[]>;
};

type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
};

type RegisterPayload = {
  name: string;
  ageGroupPlayers: string;
  email: string;
  password: string;
};

type AuthContextValue = {
  coach: CoachProfile | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<CoachProfile>;
  register: (payload: RegisterPayload) => Promise<void>;
  updateCoach: (coach: CoachProfile) => void;
  logout: () => void;
};

const STORAGE_KEY = 'coach-portal-auth';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredAuth(): StoredAuth | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as StoredAuth;
    if (parsed?.coach && typeof parsed.coach.isAdmin !== 'boolean') {
      parsed.coach.isAdmin = false;
    }
    return parsed;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

async function fetchCoach(token: string): Promise<CoachProfile> {
  return apiRequest<CoachProfile>('/api/coach/me', {}, token);
}

async function loginWithCredentials(email: string, password: string): Promise<StoredAuth> {
  const tokens = await apiRequest<AuthTokens>('/api/coach/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

  const coach = await fetchCoach(tokens.accessToken);
  return { coach, token: tokens.accessToken };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [coach, setCoach] = useState<CoachProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const stored = readStoredAuth();
    if (!stored) {
      setLoading(false);
      return;
    }

    setCoach(stored.coach);
    setToken(stored.token);
    setLoading(false);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      localStorage.removeItem(STORAGE_KEY);
      setCoach(null);
      setToken(null);
      navigate('/login', { replace: true });
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [navigate]);

  const persistAuth = (auth: StoredAuth) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
    setCoach(auth.coach);
    setToken(auth.token);
  };

  const login = async (email: string, password: string) => {
    const auth = await loginWithCredentials(email, password);
    persistAuth(auth);
    return auth.coach;
  };

  const register = async (payload: RegisterPayload) => {
    const result = await apiRequest<CoachRegistrationResult>('/api/coach/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!result.succeeded || !result.coach) {
      throw {
        status: 400,
        message: 'Registration failed',
        errors: result.errors,
      };
    }

    const auth = await loginWithCredentials(payload.email, payload.password);
    persistAuth(auth);
  };

  const updateCoach = (updatedCoach: CoachProfile) => {
    const stored = readStoredAuth();
    const next = {
      coach: updatedCoach,
      token: stored?.token ?? token ?? '',
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setCoach(updatedCoach);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setCoach(null);
    setToken(null);
  };

  const value = useMemo(
    () => ({ coach, token, loading, login, register, updateCoach, logout }),
    [coach, token, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}