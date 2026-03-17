import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let errorMessage = `${res.status}: ${res.statusText}`;
    try {
      const text = await res.text();
      if (text.includes('<!DOCTYPE') || text.includes('<html')) {
        console.error('Réponse HTML reçue au lieu de JSON:', text.substring(0, 200));
      } else {
        try {
          const errorData = JSON.parse(text);
          errorMessage = errorData.message || errorData.error || errorMessage;
        } catch {
          if (text) errorMessage = text;
        }
      }
    } catch {
      // garder le message par défaut
    }
    throw new Error(errorMessage);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
  skipAuth: boolean = false
): Promise<Response> {
  const isFormData = data instanceof FormData;
  
  // Utiliser l'URL complète pour éviter les problèmes avec les chemins relatifs
  const baseUrl = window.location.origin;
  const fullUrl = url.startsWith('http') ? url : `${baseUrl}${url}`;
  
  // Configurer les headers spécifiquement pour prévenir les problèmes de format
  let headers: Record<string, string> = {
    'Accept': 'application/json'
  };
  
  // Ajouter Content-Type seulement si ce n'est pas FormData
  if (data && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  
  console.log(`Requête API: ${method} ${fullUrl}`, { headers, data: data ? 'données présentes' : 'aucune donnée' });
  
  const res = await fetch(fullUrl, {
    method,
    headers,
    // Ne pas utiliser JSON.stringify pour FormData
    body: data ? (isFormData ? data : JSON.stringify(data)) : undefined,
    credentials: skipAuth ? "omit" : "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
