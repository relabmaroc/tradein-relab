import { createContext, ReactNode, useContext, useState, useEffect } from "react";
import {
  useQuery,
  useMutation,
  UseQueryResult,
  UseMutationResult,
  QueryClient,
} from "@tanstack/react-query";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

// Définir les types d'utilisateur
export interface User {
  id: number;
  username: string;
  email: string;
  role: string;
  credits: number;
  phone: string | null;
  createdAt: Date;
}

// Schéma de validation pour la connexion
export const loginSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(6),
});

export type LoginCredentials = z.infer<typeof loginSchema>;

// Schéma de validation pour l'inscription
export const registerSchema = z.object({
  username: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.string().optional().default("client"),
  phone: z.string().nullable().optional(),
});

export type RegisterCredentials = Omit<z.infer<typeof registerSchema>, "confirmPassword">;

// Définir le type du contexte d'authentification
interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<User, Error, LoginCredentials>;
  registerMutation: UseMutationResult<User, Error, RegisterCredentials>;
  logout: () => void;
  openLoginModal: () => void;
  refetchUser: () => Promise<User | null>;
}

// Créer le contexte d'authentification
export const AuthContext = createContext<AuthContextType | null>(null);

// Hook personnalisé pour accéder au contexte
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth doit être utilisé à l'intérieur d'un AuthProvider");
  }
  return context;
}

// Propriétés du fournisseur d'authentification
interface AuthProviderProps {
  children: ReactNode;
}

// Composant fournisseur d'authentification
export function AuthProvider({ children }: AuthProviderProps) {
  const [showLoginModal, setShowLoginModal] = useState(false);
  const { toast } = useToast();

  // Récupérer l'utilisateur courant
  const {
    data: user,
    isLoading,
    error,
    refetch,
  } = useQuery<User | null, Error>({
    queryKey: ["/api/auth/me"],
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    staleTime: 1000 * 60 * 5, // 5 minutes
    gcTime: 1000 * 60 * 10, // 10 minutes
  });

  // Mutation pour la connexion
  const loginMutation = useMutation<User, Error, LoginCredentials>({
    mutationFn: async (credentials) => {
      const response = await apiRequest("POST", "/api/auth/login", credentials);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Échec de connexion");
      }
      return data;
    },
    onSuccess: (userData) => {
      toast({
        title: "Connexion réussie",
        description: `Bienvenue, ${userData.username}!`,
      });
      queryClient.setQueryData(["/api/auth/me"], userData);
      setShowLoginModal(false);
    },
    onError: (error) => {
      toast({
        title: "Échec de connexion",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Mutation pour l'inscription
  const registerMutation = useMutation<User, Error, RegisterCredentials>({
    mutationFn: async (credentials) => {
      const response = await apiRequest("POST", "/api/auth/register", credentials);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Échec d'inscription");
      }
      return data;
    },
    onSuccess: (userData) => {
      toast({
        title: "Inscription réussie",
        description: `Compte créé pour ${userData.username}`,
      });
      queryClient.setQueryData(["/api/auth/me"], userData);
      setShowLoginModal(false);
    },
    onError: (error) => {
      toast({
        title: "Échec d'inscription",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Fonction de déconnexion
  const logout = async () => {
    try {
      await apiRequest("POST", "/api/auth/logout");
      queryClient.setQueryData(["/api/auth/me"], null);
      queryClient.invalidateQueries();
      toast({
        title: "Déconnexion réussie",
        description: "Vous avez été déconnecté avec succès.",
      });
    } catch (error) {
      toast({
        title: "Erreur de déconnexion",
        description: "Une erreur est survenue lors de la déconnexion.",
        variant: "destructive",
      });
    }
  };

  // Fonction pour ouvrir la modale de connexion
  const openLoginModal = () => setShowLoginModal(true);

  // Fonction pour rafraîchir les données de l'utilisateur
  const refetchUser = async (): Promise<User | null> => {
    try {
      const result = await refetch();
      return result.data || null;
    } catch (error) {
      return null;
    }
  };

  // Valeur du contexte
  const contextValue: AuthContextType = {
    user: user || null,
    isLoading,
    isAuthenticated: !!user,
    error: error as Error,
    loginMutation,
    registerMutation,
    logout,
    openLoginModal,
    refetchUser,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}