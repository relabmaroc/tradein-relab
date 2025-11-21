import { createContext, ReactNode, useContext, useState } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { User } from "@shared/schema";

// Définition des schémas de validation pour les formulaires
export const loginSchema = z.object({
  username: z.string().min(3, "L'identifiant doit contenir au moins 3 caractères"),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères"),
});

export const registerSchema = z.object({
  username: z.string().min(3, "L'identifiant doit contenir au moins 3 caractères"),
  email: z.string().email("Veuillez entrer une adresse email valide"),
  password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères"),
  passwordConfirmation: z.string(),
  phone: z.string().optional(),
  role: z.string().default("client"),
}).refine((data) => data.password === data.passwordConfirmation, {
  message: "Les mots de passe ne correspondent pas",
  path: ["passwordConfirmation"],
});

export type LoginData = z.infer<typeof loginSchema>;
export type RegisterData = z.infer<typeof registerSchema>;

// Type pour le contexte d'authentification
interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<User, Error, LoginData>;
  registerMutation: UseMutationResult<User, Error, RegisterData>;
  logout: () => void;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  isLoginModalOpen: boolean;
}

// Création du contexte d'authentification
const AuthContext = createContext<AuthContextType | null>(null);

// Hook personnalisé pour utiliser le contexte d'authentification
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth doit être utilisé à l'intérieur d'un AuthProvider");
  }
  return context;
}

// Composant provider pour l'authentification
export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  
  // Requête pour récupérer l'utilisateur courant
  const {
    data: user,
    error,
    isLoading,
    refetch,
  } = useQuery<User | null, Error>({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      try {
        const res = await apiRequest("GET", "/api/auth/me");
        if (res.status === 401) {
          return null;
        }
        return await res.json();
      } catch (error) {
        return null;
      }
    },
    retry: false,
  });

  // Mutation pour la connexion
  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      const res = await apiRequest("POST", "/api/auth/login", credentials);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Échec de la connexion");
      }
      return await res.json();
    },
    onSuccess: (user: User) => {
      queryClient.setQueryData(["/api/auth/me"], user);
      toast({
        title: "Connexion réussie",
        description: `Bienvenue, ${user.username} !`,
      });
      // Fermer la modale de connexion si elle est ouverte
      setIsLoginModalOpen(false);
      
      // Rediriger en fonction du rôle
      setTimeout(() => {
        if (user.role === "global_admin") {
          window.location.href = "/global-admin";
        } else if (user.role === "admin" || user.role === "mid_admin") {
          window.location.href = "/admin";
        }
        // Les utilisateurs normaux restent sur leur page actuelle
      }, 500);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur de connexion",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Mutation pour l'inscription
  const registerMutation = useMutation({
    mutationFn: async (userData: RegisterData) => {
      const res = await apiRequest("POST", "/api/auth/register", userData);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Échec de l'inscription");
      }
      return await res.json();
    },
    onSuccess: async (user: User) => {
      // Connecter automatiquement l'utilisateur après l'inscription
      const password = (registerMutation.variables as RegisterData).password;
      const loginRes = await apiRequest("POST", "/api/auth/login", {
        username: user.username,
        password: password,
      });
      
      if (loginRes.ok) {
        const loggedUser = await loginRes.json();
        queryClient.setQueryData(["/api/auth/me"], loggedUser);
        
        // Rediriger vers la sélection de plan après inscription
        window.location.href = "/select-plan";
        
        toast({
          title: "Inscription réussie",
          description: "Choisissez maintenant votre formule d'abonnement !",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur d'inscription",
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
        description: "À bientôt !",
      });
    } catch (error) {
      toast({
        title: "Erreur de déconnexion",
        description: "Une erreur est survenue lors de la déconnexion",
        variant: "destructive",
      });
    }
  };

  // Fonctions pour gérer la modale de connexion
  const openLoginModal = () => setIsLoginModalOpen(true);
  const closeLoginModal = () => setIsLoginModalOpen(false);

  return (
    <AuthContext.Provider
      value={{
        user: user || null,
        isLoading,
        isAuthenticated: !!user,
        error,
        loginMutation,
        registerMutation,
        logout,
        openLoginModal,
        closeLoginModal,
        isLoginModalOpen,
      }}
    >
      {children}
      
      {/* Modale de connexion/inscription (peut être implémentée plus tard) */}
      <Dialog open={isLoginModalOpen} onOpenChange={setIsLoginModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Connexion</DialogTitle>
            <DialogDescription>
              Connectez-vous pour accéder à votre compte
            </DialogDescription>
          </DialogHeader>
          {/* Le contenu de la modale sera implémenté plus tard */}
        </DialogContent>
      </Dialog>
    </AuthContext.Provider>
  );
}