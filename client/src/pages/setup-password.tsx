import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, CheckCircle, AlertCircle, Eye, EyeOff, Lock } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

const passwordSchema = z.object({
  password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères"),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Les mots de passe ne correspondent pas",
  path: ["confirmPassword"],
});

type PasswordForm = z.infer<typeof passwordSchema>;

export default function SetupPassword() {
  const [, setLocation] = useLocation();
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string>("");
  const [tokenState, setTokenState] = useState<"loading" | "valid" | "invalid" | "expired">("loading");
  const [submitState, setSubmitState] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const form = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("token");
    setToken(t);

    if (!t) {
      setTokenState("invalid");
      return;
    }

    // Validate token with server
    fetch(`/api/auth/setup-password/validate?token=${t}`)
      .then(r => r.json())
      .then(data => {
        if (data.ok) {
          setUsername(data.username);
          setTokenState("valid");
        } else if (data.error?.includes("expiré")) {
          setTokenState("expired");
        } else {
          setTokenState("invalid");
        }
      })
      .catch(() => setTokenState("invalid"));
  }, []);

  const onSubmit = async (values: PasswordForm) => {
    setErrorMessage("");
    try {
      const res = await fetch("/api/auth/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: values.password }),
      });
      const data = await res.json();
      if (data.ok) {
        setSubmitState("success");
        setTimeout(() => setLocation("/auth"), 3000);
      } else {
        setErrorMessage(data.error || "Une erreur est survenue");
        setSubmitState("error");
      }
    } catch {
      setErrorMessage("Impossible de contacter le serveur");
      setSubmitState("error");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-indigo-100 dark:bg-indigo-900/40 rounded-full">
              <Lock className="h-8 w-8 text-indigo-600" />
            </div>
          </div>
          <CardTitle className="text-2xl">Configuration du mot de passe</CardTitle>
          {username && (
            <CardDescription>
              Bienvenue <strong>{username}</strong> ! Choisissez un mot de passe sécurisé.
            </CardDescription>
          )}
        </CardHeader>

        <CardContent>
          {/* Loading state */}
          {tokenState === "loading" && (
            <div className="flex flex-col items-center py-8 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="text-sm text-muted-foreground">Vérification du lien...</p>
            </div>
          )}

          {/* Invalid token */}
          {tokenState === "invalid" && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Ce lien est invalide ou a déjà été utilisé. Contactez votre administrateur.
              </AlertDescription>
            </Alert>
          )}

          {/* Expired token */}
          {tokenState === "expired" && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Ce lien a expiré (validité 48h). Contactez votre administrateur pour recevoir un nouveau lien.
              </AlertDescription>
            </Alert>
          )}

          {/* Success state */}
          {submitState === "success" && (
            <div className="flex flex-col items-center py-6 gap-4">
              <div className="p-3 bg-green-100 dark:bg-green-900/40 rounded-full">
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-green-700 dark:text-green-400">
                  Mot de passe configuré avec succès !
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Redirection vers la page de connexion...
                </p>
              </div>
            </div>
          )}

          {/* Valid token – password form */}
          {tokenState === "valid" && submitState !== "success" && (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-2">
                {submitState === "error" && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{errorMessage}</AlertDescription>
                  </Alert>
                )}

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nouveau mot de passe</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="Minimum 8 caractères"
                            {...field}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-0 top-0 h-full px-3"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirmer le mot de passe</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showConfirm ? "text" : "password"}
                            placeholder="Répétez le mot de passe"
                            {...field}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-0 top-0 h-full px-3"
                            onClick={() => setShowConfirm(!showConfirm)}
                          >
                            {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  className="w-full"
                  disabled={form.formState.isSubmitting}
                >
                  {form.formState.isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Configuration en cours...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Configurer mon mot de passe
                    </>
                  )}
                </Button>

                <p className="text-xs text-center text-muted-foreground">
                  Après configuration, vous pourrez vous connecter avec votre adresse e-mail et ce mot de passe.
                </p>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
