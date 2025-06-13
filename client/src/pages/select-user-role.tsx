import { useEffect } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, UserCog, User } from "lucide-react";

export default function SelectUserRole() {
  const [location, setLocation] = useLocation();
  const { toast } = useToast();

  // Check for existing role on component mount and redirect accordingly
  useEffect(() => {
    const storedRole = localStorage.getItem('userRole');
    if (storedRole) {
      switch (storedRole) {
        case 'user':
          setLocation('/');
          break;
        case 'mid_admin':
          setLocation('/manager/dashboard');
          break;
        case 'admin':
          setLocation('/admin/dashboard');
          break;
        default:
          setLocation('/');
      }
    }
  }, [setLocation]);

  // Mock user data for different roles
  const userRoles = [
    {
      id: 1,
      role: "user",
      title: "Client",
      description: "Accès à l'évaluation des appareils et au suivi des reprises",
      icon: User,
      color: "bg-blue-500",
      permissions: "Accès limité à vos propres reprises",
    },
    {
      id: 2,
      role: "mid_admin",
      title: "Gestionnaire",
      description: "Validation des reprises et traitement des demandes",
      icon: UserCog,
      color: "bg-amber-500",
      permissions: "Accès aux validations et évaluations",
    },
    {
      id: 3,
      role: "admin",
      title: "Administrateur",
      description: "Gestion complète du système et des utilisateurs",
      icon: Users,
      color: "bg-purple-500",
      permissions: "Accès complet à toutes les fonctionnalités",
    },
  ];

  const selectRole = (roleId: number) => {
    const selectedRole = userRoles.find(role => role.id === roleId);
    
    if (selectedRole) {
      // Store the role for auto-redirection on next login
      localStorage.setItem('userRole', selectedRole.role);
      localStorage.setItem('demoUserRole', selectedRole.role);
      localStorage.setItem('demoUserName', `demo_${selectedRole.role}`);
      
      toast({
        title: `Mode ${selectedRole.title}`,
        description: `Vous êtes maintenant connecté en tant que ${selectedRole.title}`,
      });
      
      // Redirect based on role
      switch (selectedRole.role) {
        case 'user':
          setLocation('/');
          break;
        case 'mid_admin':
          setLocation('/manager/dashboard');
          break;
        case 'admin':
          setLocation('/admin/dashboard');
          break;
        default:
          setLocation('/');
      }
      
      // Force reload to apply new role
      window.location.reload();
    }
  };

  return (
    <div className="container max-w-4xl py-12">
      <div className="space-y-4 text-center mb-8">
        <h1 className="text-3xl font-bold">Sélection du Rôle Utilisateur</h1>
        <p className="text-muted-foreground">
          Choisissez un rôle pour explorer l'application en mode démonstration
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {userRoles.map((userRole) => (
          <Card 
            key={userRole.id} 
            className="relative overflow-hidden transition-all hover:shadow-md"
          >
            <div className={`absolute h-2 top-0 left-0 right-0 ${userRole.color}`}></div>
            <CardHeader className="pt-8">
              <div className={`p-2 rounded-full w-12 h-12 flex items-center justify-center ${userRole.color} bg-opacity-20 mb-4`}>
                <userRole.icon className={`h-6 w-6 ${userRole.color.replace('bg-', 'text-')}`} />
              </div>
              <CardTitle>{userRole.title}</CardTitle>
              <CardDescription>
                {userRole.description}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold">Permissions:</span> {userRole.permissions}
              </p>
            </CardContent>
            <CardFooter>
              <Button 
                className="w-full"
                onClick={() => selectRole(userRole.id)}
                variant={userRole.role === 'admin' ? 'default' : 'outline'}
              >
                Sélectionner ce rôle
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
      
      <div className="mt-8 text-center">
        <p className="text-sm text-muted-foreground">
          Cette page est destinée à la démonstration uniquement. Les paramètres de sécurité réels seraient appliqués en production.
        </p>
      </div>
    </div>
  );
}