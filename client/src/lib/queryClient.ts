import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    // Essayer de lire la réponse comme JSON d'abord, puis se rabattre sur le texte brut
    let errorData;
    try {
      errorData = await res.json();
      // Si le serveur renvoie un message d'erreur JSON, l'utiliser
      throw new Error(errorData.message || `${res.status}: ${res.statusText}`);
    } catch (jsonError) {
      // Si ce n'est pas du JSON valide, essayer de lire le texte
      try {
        const text = await res.text();
        // Vérifier si le texte commence par un DOCTYPE (HTML) et fournir un message plus explicite
        if (text.includes('<!DOCTYPE') || text.includes('<html')) {
          console.error('Réponse HTML reçue au lieu de JSON:', text.substring(0, 200));
          throw new Error(`Le serveur a renvoyé une page HTML au lieu d'un JSON valide (${res.status})`);
        }
        throw new Error(`${res.status}: ${text || res.statusText}`);
      } catch (textError) {
        // Si tout échoue, utiliser le statusText
        throw new Error(`${res.status}: ${res.statusText}`);
      }
    }
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const isFormData = data instanceof FormData;
  
  const res = await fetch(url, {
    method,
    // Ne pas définir Content-Type pour FormData, le navigateur s'en charge
    headers: data && !isFormData ? { "Content-Type": "application/json" } : {},
    // Ne pas utiliser JSON.stringify pour FormData
    body: data ? (isFormData ? data : JSON.stringify(data)) : undefined,
    credentials: "include",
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
