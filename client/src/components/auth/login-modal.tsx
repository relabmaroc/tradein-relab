import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { X, LogIn } from "lucide-react";
import { useAuth } from "./auth-provider";
import { GoogleLogo, PhoneLogo } from "./auth-logos";

const loginSchema = z.object({
  username: z.string().min(1, { message: "Username is required" }),
  password: z.string().min(1, { message: "Password is required" }),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginModal() {
  const { isAuthenticated, loginMutation, openRegisterModal, closeLoginModal } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  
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
  
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: savedCreds.username || "",
      password: savedCreds.password || "",
      rememberMe: savedCreds.rememberMe || false,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      // Sauvegarder les credentials si "Remember me" est coché
      if (values.rememberMe) {
        localStorage.setItem("tradeInRememberedCredentials", JSON.stringify({
          username: values.username,
          password: values.password,
          rememberMe: true,
        }));
      } else {
        // Supprimer les credentials sauvegardés si la case n'est pas cochée
        localStorage.removeItem("tradeInRememberedCredentials");
      }

      await loginMutation.mutateAsync({
        username: values.username,
        password: values.password,
      });
    } catch (error) {
      console.error("Login error:", error);
    }
  };

  // Connect to the global modal state
  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    const handleClose = () => setIsOpen(false);

    window.addEventListener("openLoginModal", handleOpen);
    window.addEventListener("closeLoginModal", handleClose);

    return () => {
      window.removeEventListener("openLoginModal", handleOpen);
      window.removeEventListener("closeLoginModal", handleClose);
    };
  }, []);

  // Also update the modal when the isAuthenticated state changes
  useEffect(() => {
    if (isAuthenticated) {
      setIsOpen(false);
    }
  }, [isAuthenticated]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      setIsOpen(open);
      if (!open) closeLoginModal();
    }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-medium">Sign in to your account</DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-4 top-4"
            onClick={closeLoginModal}
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </Button>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input placeholder="Enter your username" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <div className="flex items-center justify-between">
              <FormField
                control={form.control}
                name="rememberMe"
                render={({ field }) => (
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="rememberMe"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                    <Label htmlFor="rememberMe" className="text-sm">Remember me</Label>
                  </div>
                )}
              />
              
              <Button variant="link" className="text-sm" size="sm">
                Forgot your password?
              </Button>
            </div>
            
            <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
              <LogIn className="mr-2 h-4 w-4" />
              Sign in
            </Button>
          </form>
        </Form>
        
        <div className="relative mt-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white text-gray-500">
              Or continue with
            </span>
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" className="w-full">
            <GoogleLogo className="mr-2 h-4 w-4" />
            Google
          </Button>
          <Button variant="outline" className="w-full">
            <PhoneLogo className="mr-2 h-4 w-4" />
            Phone
          </Button>
        </div>
        
        <div className="mt-4 text-center text-sm">
          <span className="text-gray-600">
            Don't have an account?{' '}
            <Button 
              variant="link" 
              className="p-0 h-auto" 
              onClick={() => {
                closeLoginModal();
                openRegisterModal();
              }}
            >
              Sign up
            </Button>
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
