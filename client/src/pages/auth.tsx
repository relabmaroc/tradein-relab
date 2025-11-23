import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useAuth, loginSchema, registerSchema } from "@/components/auth/auth-provider";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Smartphone, User, Mail, LockKeyhole, Phone } from "lucide-react";

export default function AuthPage() {
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [location, navigate] = useLocation();
  const { isAuthenticated, loginMutation, registerMutation } = useAuth();

  // Charger les credentials sauvegardés au montage du composant
  const getSavedCredentials = () => {
    const saved = localStorage.getItem("tradeInRememberedCredentials");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return { username: "", password: "", rememberMe: false };
      }
    }
    return { username: "", password: "", rememberMe: false };
  };

  const savedCreds = getSavedCredentials();

  // Détecter le paramètre ?tab=register dans l'URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tab = urlParams.get('tab');
    if (tab === 'register') {
      setActiveTab('register');
    }
  }, []);

  // Rediriger vers le tableau de bord si déjà connecté
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard");
    }
  }, [isAuthenticated, navigate]);

  // Formulaire de connexion
  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: savedCreds.username || "",
      password: savedCreds.password || "",
      rememberMe: savedCreds.rememberMe || false,
    },
  });

  // Formulaire d'inscription
  const registerForm = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      passwordConfirmation: "",
      phone: "",
      role: "client",
    },
  });

  // Fonction de connexion
  function onLoginSubmit(data: z.infer<typeof loginSchema>) {
    // Sauvegarder les credentials si "Remember me" est coché
    if (data.rememberMe) {
      localStorage.setItem("tradeInRememberedCredentials", JSON.stringify({
        username: data.username,
        password: data.password,
        rememberMe: true,
      }));
    } else {
      // Supprimer les credentials sauvegardés si la case n'est pas cochée
      localStorage.removeItem("tradeInRememberedCredentials");
    }
    
    loginMutation.mutate(data);
  }

  // Fonction d'inscription
  function onRegisterSubmit(data: z.infer<typeof registerSchema>) {
    registerMutation.mutate(data);
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-muted/30">
      <div className="max-w-6xl w-full grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        {/* Section de présentation */}
        <div className="hidden md:flex flex-col space-y-6 p-4">
          <div className="flex items-center space-x-2">
            <Smartphone className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">Trade-In Evaluation</h1>
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold">Évaluez et vendez vos appareils en toute simplicité</h2>
            <p className="text-muted-foreground">
              Trade-In Evaluation vous offre une expérience fluide pour analyser l'état de vos appareils, 
              obtenir une estimation précise de leur valeur, et finaliser le processus de reprise.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-8">
              <div className="flex flex-col space-y-2 p-4 border rounded-lg">
                <div className="text-primary font-medium">Analyse IA</div>
                <div className="text-sm text-muted-foreground">Détection automatique des défauts et description précise de l'état de vos appareils</div>
              </div>
              <div className="flex flex-col space-y-2 p-4 border rounded-lg">
                <div className="text-primary font-medium">Diagnostic en temps réel</div>
                <div className="text-sm text-muted-foreground">Vérification des fonctionnalités de votre appareil via notre application dédiée</div>
              </div>
              <div className="flex flex-col space-y-2 p-4 border rounded-lg">
                <div className="text-primary font-medium">Estimation précise</div>
                <div className="text-sm text-muted-foreground">Prix de reprise calculé en fonction des données actuelles du marché</div>
              </div>
              <div className="flex flex-col space-y-2 p-4 border rounded-lg">
                <div className="text-primary font-medium">Processus sécurisé</div>
                <div className="text-sm text-muted-foreground">Signature électronique et documents PDF générés pour chaque transaction</div>
              </div>
            </div>
          </div>
        </div>

        {/* Formulaires d'authentification */}
        <div>
          <Card className="w-full max-w-md mx-auto">
            <CardHeader>
              <CardTitle className="text-2xl">
                {activeTab === "login" ? "Connexion" : "Créer un compte"}
              </CardTitle>
              <CardDescription>
                {activeTab === "login" 
                  ? "Connectez-vous pour accéder à votre espace personnel" 
                  : "Inscrivez-vous pour commencer à évaluer vos appareils"}
              </CardDescription>
            </CardHeader>
            <Tabs defaultValue="login" value={activeTab} onValueChange={(v) => setActiveTab(v as "login" | "register")}>
              <div className="px-6">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="login">Connexion</TabsTrigger>
                  <TabsTrigger value="register">Inscription</TabsTrigger>
                </TabsList>
              </div>

              {/* Onglet de connexion */}
              <TabsContent value="login">
                <CardContent className="pt-6">
                  <Form {...loginForm}>
                    <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                      <FormField
                        control={loginForm.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Nom d'utilisateur</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input 
                                  placeholder="Votre nom d'utilisateur" 
                                  className="pl-10" 
                                  {...field} 
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={loginForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mot de passe</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <LockKeyhole className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input 
                                  type="password" 
                                  placeholder="Votre mot de passe" 
                                  className="pl-10" 
                                  {...field} 
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={loginForm.control}
                        name="rememberMe"
                        render={({ field }) => (
                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id="rememberMe"
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                            <Label htmlFor="rememberMe" className="text-sm cursor-pointer">Se souvenir de moi</Label>
                          </div>
                        )}
                      />
                      <Button 
                        type="submit" 
                        className="w-full" 
                        disabled={loginMutation.isPending}
                      >
                        {loginMutation.isPending ? "Connexion en cours..." : "Se connecter"}
                      </Button>
                    </form>
                  </Form>
                </CardContent>
                <CardFooter className="flex flex-col">
                  <div className="text-sm text-muted-foreground text-center mt-4">
                    Pas encore de compte ?{" "}
                    <Button variant="link" className="p-0" onClick={() => setActiveTab("register")}>
                      Créer un compte
                    </Button>
                  </div>
                </CardFooter>
              </TabsContent>

              {/* Onglet d'inscription */}
              <TabsContent value="register">
                <CardContent className="pt-6">
                  <Form {...registerForm}>
                    <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="space-y-4">
                      <FormField
                        control={registerForm.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Nom d'utilisateur</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input 
                                  placeholder="Choisissez un nom d'utilisateur" 
                                  className="pl-10" 
                                  {...field} 
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input 
                                  type="email" 
                                  placeholder="Votre adresse email" 
                                  className="pl-10" 
                                  {...field} 
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mot de passe</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <LockKeyhole className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input 
                                  type="password" 
                                  placeholder="Créez un mot de passe (min. 8 caractères)" 
                                  className="pl-10" 
                                  {...field} 
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="passwordConfirmation"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Confirmer le mot de passe</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <LockKeyhole className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input 
                                  type="password" 
                                  placeholder="Confirmez votre mot de passe" 
                                  className="pl-10" 
                                  {...field} 
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Téléphone (optionnel)</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input 
                                  placeholder="Votre numéro de téléphone" 
                                  className="pl-10" 
                                  {...field} 
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button 
                        type="submit" 
                        className="w-full" 
                        disabled={registerMutation.isPending}
                      >
                        {registerMutation.isPending ? "Inscription en cours..." : "Créer un compte"}
                      </Button>
                    </form>
                  </Form>
                </CardContent>
                <CardFooter className="flex flex-col gap-2">
                  <div className="text-sm text-muted-foreground text-center mt-4">
                    Déjà un compte ?{" "}
                    <Button variant="link" className="p-0" onClick={() => setActiveTab("login")}>
                      Se connecter
                    </Button>
                  </div>
                  <div className="text-sm text-center">
                    <Link href="/pricing">
                      <Button variant="link" className="p-0 text-primary">
                        Voir les tarifs et fonctionnalités
                      </Button>
                    </Link>
                  </div>
                </CardFooter>
              </TabsContent>
            </Tabs>
          </Card>
        </div>
      </div>
    </div>
  );
}