import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users, BadgeCheck, X, Edit, ArrowLeft } from "lucide-react";
import { UserEditModal } from "@/components/admin/user-edit-modal";
import { Link } from "wouter";

interface User {
  id: number;
  username: string;
  email: string;
  role: string;
  needsValidation?: boolean;
  createdAt: string;
}

export default function UserManagement() {
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);

  // Récupérer la liste des utilisateurs
  const { data: users, isLoading: isUsersLoading } = useQuery<User[]>({
    queryKey: ['/api/users'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const handleEditUser = (userId: number) => {
    setSelectedUserId(userId);
    setIsUserModalOpen(true);
  };

  return (
    <div className="container mx-auto py-6">
      {/* En-tête avec navigation */}
      <div className="mb-6 flex items-center gap-4">
        <Link href="/profile">
          <Button variant="outline" size="sm" data-testid="button-back-profile">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour au profil
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gestion des utilisateurs</h1>
          <p className="text-gray-500">
            Gérez les comptes utilisateurs et leurs permissions
          </p>
        </div>
      </div>

      {/* Modal de modification d'utilisateur */}
      <UserEditModal
        userId={selectedUserId}
        isOpen={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
      />

      {/* Tableau des utilisateurs */}
      <Card>
        <CardHeader className="px-6 flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Gestion des utilisateurs
          </CardTitle>
          <Button size="sm" data-testid="button-add-user">
            <Users className="mr-2 h-4 w-4" />
            Ajouter un utilisateur
          </Button>
        </CardHeader>
        <CardContent>
          {isUsersLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              <p className="mt-2 text-gray-500">Chargement des utilisateurs...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full table-auto">
                <thead>
                  <tr className="bg-muted/50 text-left">
                    <th className="p-2 font-medium">ID</th>
                    <th className="p-2 font-medium">Nom d'utilisateur</th>
                    <th className="p-2 font-medium">Email</th>
                    <th className="p-2 font-medium">Rôle</th>
                    <th className="p-2 font-medium">Validation requise</th>
                    <th className="p-2 font-medium">Date de création</th>
                    <th className="p-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users?.map((user) => (
                    <tr key={user.id} className="border-b hover:bg-gray-50" data-testid={`row-user-${user.id}`}>
                      <td className="p-2 font-mono text-sm">{user.id}</td>
                      <td className="p-2 font-medium">{user.username}</td>
                      <td className="p-2 text-gray-600">{user.email}</td>
                      <td className="p-2">
                        <Badge 
                          variant={
                            user.role === 'admin' 
                              ? 'destructive' 
                              : user.role === 'mid_admin' 
                              ? 'default' 
                              : 'secondary'
                          }
                          data-testid={`badge-role-${user.id}`}
                        >
                          {user.role === 'admin' && 'Administrateur'}
                          {user.role === 'mid_admin' && 'Gestionnaire'}
                          {(user.role === 'client' || user.role === 'user') && 'Client'}
                        </Badge>
                      </td>
                      <td className="p-2">
                        {user.needsValidation ? (
                          <Badge variant="outline" className="text-amber-700 border-amber-300">
                            <BadgeCheck className="h-3 w-3 mr-1" />
                            Oui
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-gray-600 border-gray-300">
                            <X className="h-3 w-3 mr-1" />
                            Non
                          </Badge>
                        )}
                      </td>
                      <td className="p-2 text-gray-600">
                        {new Date(user.createdAt).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="p-2">
                        <div className="flex space-x-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => handleEditUser(user.id)}
                            data-testid={`button-edit-${user.id}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              
              {(!users || users.length === 0) && (
                <div className="text-center py-8 text-gray-500">
                  <Users className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p>Aucun utilisateur trouvé</p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}