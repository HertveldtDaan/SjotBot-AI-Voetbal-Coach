export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000';

export type ApiValidationError = Record<string, string[]>;

export type ApiRequestError = {
  status: number;
  title?: string;
  detail?: string;
  message: string;
  errors?: ApiValidationError;
};

export async function apiRequest<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const isFormData = options.body instanceof FormData;
  
  const headers: HeadersInit = {
    ...(options.headers ?? {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  // Only set application/json if we're not sending FormData
  if (!isFormData && !headers['Content-Type' as keyof HeadersInit]) {
    (headers as any)['Content-Type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      headers,
    });
  } catch (error) {
    // Dit vangt fatale netwerkfouten op (bijv. server ligt volledig plat, geen internet, DNS falen)
    console.error(`[API Network Error] Kan de server niet bereiken op ${path}:`, error);
    throw {
      status: 0,
      message: 'Kan geen verbinding maken met de server. Controleer uw internetverbinding of probeer het later opnieuw.'
    } satisfies ApiRequestError;
  }

  if (response.status === 401) {
    window.dispatchEvent(new Event('auth:unauthorized'));
  }

  if (!response.ok) {
    const contentType = response.headers.get('content-type') ?? '';
    const rawText = await response.text();
    const text = rawText.trim();

    if (contentType.includes('json') || text.startsWith('{')) {
      try {
        const payload = JSON.parse(text);
        const title = payload.title || payload.detail;
        const detail = payload.detail || payload.title;
        const errors = (payload.errors ?? payload.Errors) as ApiValidationError | undefined;
        
        throw {
          status: response.status,
          title: title,
          detail: detail,
          errors: errors,
          message: (title && !title.startsWith('{')) ? title : 'Validatie mislukt',
        } satisfies ApiRequestError;
      } catch (err) {
        // Fall back to handling below if JSON parsing fails or it was not an ApiRequestError
        if ((err as any)?.status) throw err;
      }
    }

    // Unstructured error from the server, proxy, or gateway
    console.error(`[API Error] ${response.status} ${response.statusText} op ${path}:`, text);
    
    let errorMessage = 'Er is een onverwachte fout opgetreden.';
    
    if (response.status >= 500) {
      errorMessage = 'De server is tijdelijk onbereikbaar. Probeer het later opnieuw.';
    } else if (response.status === 404) {
      errorMessage = 'De opgevraagde bron is niet gevonden.';
    } else if (response.status === 429) {
      errorMessage = 'Te veel verzoeken. Wacht even en probeer het opnieuw.';
    } else if (response.status === 401 || response.status === 403) {
      errorMessage = 'U heeft geen toegang. Log opnieuw in.';
    } else {
      errorMessage = `Netwerkfout (${response.status}). Probeer het later opnieuw.`;
    }

    throw { status: response.status, message: errorMessage } satisfies ApiRequestError;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
