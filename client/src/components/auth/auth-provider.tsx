import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";

type User = {
  id: number;
  username: string;
  email: string;
  role: string;
  phone?: string;
};

type LoginCredentials = {
  username: string;
  password: string;
};

type RegisterData = {
  username: string;
  email: string;
  password: string;
  phone?: string;
};

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  openRegisterModal: () => void;
  closeRegisterModal: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  // Function to get user from localStorage (demo mode)
  const getDemoUser = (): User | null => {
    const roleFromStorage = localStorage.getItem('demoUserRole');
    
    if (roleFromStorage) {
      const roleId = roleFromStorage === 'admin' ? 1 : (roleFromStorage === 'mid_admin' ? 2 : 3);
      const roleName = roleFromStorage === 'admin' ? 'Administrateur' : 
                       (roleFromStorage === 'mid_admin' ? 'Gestionnaire' : 'Client');
      
      return {
        id: roleId,
        username: localStorage.getItem('demoUserName') || `demo_${roleFromStorage}`,
        email: `${roleFromStorage}@example.com`,
        role: roleFromStorage,
        phone: '+33123456789'
      };
    }
    
    // Default user is admin if no role selected
    return {
      id: 1,
      username: 'admin',
      email: 'admin@example.com',
      role: 'admin',
      phone: '+33123456789'
    };
  };

  const [user, setUser] = useState<User | null>(getDemoUser());
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const { toast } = useToast();

  // Fetch current user
  const { data: userData, isLoading, error } = useQuery({
    queryKey: ['/api/auth/me'],
    queryFn: ({ queryKey }) => getQueryFn({ on401: "returnNull" })({ queryKey }),
    retry: false,
  });

  // DEMO MODE: Comment out API authentication for demo purposes
  // Update user state when data changes
  /*useEffect(() => {
    if (userData) {
      setUser(userData);
    }
  }, [userData]);*/

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginCredentials) => {
      const res = await apiRequest('POST', '/api/auth/login', credentials);
      return res.json();
    },
    onSuccess: (data) => {
      setUser(data);
      closeLoginModal();
      queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
      toast({
        title: "Welcome back!",
        description: "You have successfully logged in.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Login failed",
        description: error.message || "Please check your credentials and try again.",
        variant: "destructive",
      });
    },
  });

  // Register mutation
  const registerMutation = useMutation({
    mutationFn: async (data: RegisterData) => {
      const res = await apiRequest('POST', '/api/auth/register', data);
      return res.json();
    },
    onSuccess: () => {
      closeRegisterModal();
      openLoginModal();
      toast({
        title: "Registration successful!",
        description: "Your account has been created. Please log in.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message || "Please check your information and try again.",
        variant: "destructive",
      });
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      // DEMO MODE: Simulate successful response
      return { success: true };
    },
    onSuccess: () => {
      // DEMO MODE: Don't actually log out in demo mode
      // setUser(null);
      toast({
        title: "Demo Mode",
        description: "Logout would happen here in production.",
      });
    },
    onError: () => {
      toast({
        title: "Logout failed",
        description: "There was an issue logging you out. Please try again.",
        variant: "destructive",
      });
    },
  });

  // DEMO MODE: Simplified login without API calls
  const login = async (credentials: LoginCredentials) => {
    toast({
      title: "Demo Mode",
      description: "Login would happen here in production.",
    });
  };

  // DEMO MODE: Simplified register without API calls
  const register = async (data: RegisterData) => {
    toast({
      title: "Demo Mode",
      description: "Registration would happen here in production.",
    });
  };

  // DEMO MODE: Simplified logout without API calls
  const logout = async () => {
    // Clear user role from localStorage
    localStorage.removeItem('demoUserRole');
    localStorage.removeItem('demoUserName');
    
    // Set default admin user
    setUser({
      id: 1,
      username: 'admin',
      email: 'admin@example.com',
      role: 'admin',
      phone: '+33123456789'
    });
    
    toast({
      title: "Mode Démo",
      description: "Déconnexion effectuée. Vous êtes à nouveau l'utilisateur par défaut (admin).",
    });
  };

  const openLoginModal = () => setLoginModalOpen(true);
  const closeLoginModal = () => setLoginModalOpen(false);
  const openRegisterModal = () => {
    closeLoginModal();
    setRegisterModalOpen(true);
  };
  const closeRegisterModal = () => setRegisterModalOpen(false);

  // Expose login modal state to other components
  useEffect(() => {
    window.openLoginModal = openLoginModal;
    window.closeLoginModal = closeLoginModal;
    window.openRegisterModal = openRegisterModal;
    window.closeRegisterModal = closeRegisterModal;

    return () => {
      delete window.openLoginModal;
      delete window.closeLoginModal;
      delete window.openRegisterModal;
      delete window.closeRegisterModal;
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        openLoginModal,
        closeLoginModal,
        openRegisterModal,
        closeRegisterModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

// Helper function to handle 401 responses differently
const getQueryFn = ({ on401 }: { on401: "returnNull" | "throw" }) => 
  async ({ queryKey }: { queryKey: unknown[] }) => {
    try {
      const res = await fetch(queryKey[0] as string, {
        credentials: "include",
      });

      if (on401 === "returnNull" && res.status === 401) {
        return null;
      }

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || res.statusText);
      }

      return await res.json();
    } catch (err) {
      if (on401 === "returnNull" && err instanceof Error && err.message.includes("401")) {
        return null;
      }
      throw err;
    }
  };

// Extend Window interface for global modal functions
declare global {
  interface Window {
    openLoginModal?: () => void;
    closeLoginModal?: () => void;
    openRegisterModal?: () => void;
    closeRegisterModal?: () => void;
  }
}
