import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth, loginSchema, registerSchema } from "@/components/auth/auth-provider";
import { Link, useLocation } from "wouter";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardFooter, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { 
  Form, 
  FormControl, 
  FormField, 
  FormItem, 
  FormLabel, 
  FormMessage 
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Smartphone, CreditCard, Shield, Mail, User, LockKeyhole } from "lucide-react";

export default function Auth() {
  const [activeTab, setActiveTab] = useState("login");
  const [location, navigate] = useLocation();
  const { loginMutation, registerMutation, user, isAuthenticated } = useAuth();

  // Rediriger si l'utilisateur est déjà connecté
  if (user && isAuthenticated) {
    navigate("/dashboard");
    return null;
  }

  // Formulaire de connexion
  const loginForm = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  // Formulaire d'inscription
  const registerForm = useForm({
    resolver: zodResolver(
      registerSchema.extend({
        confirmPassword: registerSchema.shape.password,
      }).refine(
        (data) => data.password === data.confirmPassword,
        {
          message: "Les mots de passe ne correspondent pas",
          path: ["confirmPassword"],
        }
      )
    ),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
      role: "client",
      phone: "",
    },
  });

  // Gérer la soumission du formulaire de connexion
  const handleLoginSubmit = (data: any) => {
    loginMutation.mutate(data);
  };

  // Gérer la soumission du formulaire d'inscription
  const handleRegisterSubmit = (data: any) => {
    // Enlever confirmPassword du payload
    const { confirmPassword, ...registerData } = data;
    registerMutation.mutate(registerData);
  };

  return (
    <div className="bg-gray-50 min-h-screen py-12">
      <div className="container px-4 md:px-6">
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-12 items-start max-w-6xl mx-auto">
          {/* Formulaires */}
          <div className="space-y-4">
            <div className="space-y-2 text-center">
              <h1 className="text-3xl font-bold">Bienvenue</h1>
              <p className="text-gray-500 dark:text-gray-400">
                Connectez-vous ou créez un compte pour accéder à la plateforme
              </p>
            </div>
            
            <Tabs 
              defaultValue="login" 
              value={activeTab} 
              onValueChange={setActiveTab}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="login">Connexion</TabsTrigger>
                <TabsTrigger value="register">Inscription</TabsTrigger>
              </TabsList>
              
              {/* Onglet de connexion */}
              <TabsContent value="login">
                <Card>
                  <CardHeader>
                    <CardTitle>Connexion</CardTitle>
                    <CardDescription>
                      Connectez-vous à votre compte pour accéder à vos trade-ins
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Form {...loginForm}>
                      <form onSubmit={loginForm.handleSubmit(handleLoginSubmit)} className="space-y-4">
                        <FormField
                          control={loginForm.control}
                          name="username"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Nom d'utilisateur</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <User className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                  <Input 
                                    placeholder="Entrez votre nom d'utilisateur" 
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
                                  <LockKeyhole className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                  <Input 
                                    placeholder="Entrez votre mot de passe" 
                                    type="password" 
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
                          disabled={loginMutation.isPending}
                        >
                          {loginMutation.isPending ? "Connexion en cours..." : "Se connecter"}
                        </Button>
                      </form>
                    </Form>
                  </CardContent>
                  <CardFooter className="flex flex-col">
                    <div className="text-sm text-gray-500 mt-2">
                      Pas encore de compte ?{" "}
                      <button 
                        onClick={() => setActiveTab("register")}
                        className="text-primary underline cursor-pointer"
                      >
                        Créer un compte
                      </button>
                    </div>
                  </CardFooter>
                </Card>
              </TabsContent>
              
              {/* Onglet d'inscription */}
              <TabsContent value="register">
                <Card>
                  <CardHeader>
                    <CardTitle>Inscription</CardTitle>
                    <CardDescription>
                      Créez un compte pour commencer à utiliser la plateforme
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Form {...registerForm}>
                      <form onSubmit={registerForm.handleSubmit(handleRegisterSubmit)} className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            control={registerForm.control}
                            name="username"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Nom d'utilisateur</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <User className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                    <Input 
                                      placeholder="Choisir un nom d'utilisateur" 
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
                                    <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                    <Input 
                                      placeholder="votre@email.com" 
                                      type="email" 
                                      className="pl-10" 
                                      {...field} 
                                    />
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            control={registerForm.control}
                            name="password"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Mot de passe</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <LockKeyhole className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                    <Input 
                                      placeholder="Choisir un mot de passe" 
                                      type="password" 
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
                            name="confirmPassword"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Confirmer le mot de passe</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <LockKeyhole className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                    <Input 
                                      placeholder="Confirmer votre mot de passe" 
                                      type="password" 
                                      className="pl-10" 
                                      {...field} 
                                    />
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        <FormField
                          control={registerForm.control}
                          name="phone"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Téléphone (optionnel)</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Smartphone className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                  <Input 
                                    placeholder="Numéro de téléphone" 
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
                  <CardFooter className="flex flex-col">
                    <div className="text-sm text-gray-500 mt-2">
                      Déjà un compte ?{" "}
                      <button 
                        onClick={() => setActiveTab("login")}
                        className="text-primary underline cursor-pointer"
                      >
                        Se connecter
                      </button>
                    </div>
                  </CardFooter>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
          
          {/* Bannière explicative */}
          <div className="hidden lg:flex flex-col justify-center p-6 bg-gradient-to-br from-primary/20 to-primary/5 rounded-2xl">
            <div className="space-y-6">
              <div className="space-y-2">
                <h2 className="text-3xl font-bold">
                  Évaluez vos appareils en quelques clics
                </h2>
                <p className="text-gray-600">
                  Notre plateforme d'évaluation de trade-in utilise l'IA pour analyser vos
                  appareils et vous proposer une estimation précise de leur valeur.
                </p>
              </div>
              
              <div className="space-y-4">
                <div className="flex gap-2">
                  <div className="bg-primary rounded-full p-2 text-white">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-medium">Photos intelligentes</h3>
                    <p className="text-sm text-gray-600">
                      Prenez des photos de votre appareil et laissez notre IA analyser son état
                    </p>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <div className="bg-primary rounded-full p-2 text-white">
                    <Shield className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-medium">Diagnostic complet</h3>
                    <p className="text-sm text-gray-600">
                      Test automatique des fonctionnalités pour une évaluation précise
                    </p>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <div className="bg-primary rounded-full p-2 text-white">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-medium">Système de crédits</h3>
                    <p className="text-sm text-gray-600">
                      Rechargez votre compte pour effectuer des évaluations quand vous le souhaitez
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}