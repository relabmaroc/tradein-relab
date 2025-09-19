import AdminProtectedRoute from "@/components/auth/admin-protected-route";
import RepairsLogisticsPanel from "@/components/admin/repairs-logistics-panel";

export default function RepairsPage() {
  return (
    <AdminProtectedRoute>
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">Suivi des Réparations</h1>
          <p className="text-gray-500 mt-2">
            Gestion logistique des réparations avec suivi des composants, coûts et fiabilité diagnostique
          </p>
        </div>
        
        <RepairsLogisticsPanel />
      </div>
    </AdminProtectedRoute>
  );
}