import React from "react";
import { DirectRecommendations } from "@/components/partner/direct-recommendations";
import { toast } from "@/hooks/use-toast";

export default function TestRecommendationsPage() {
  const handleApprove = (deviceModel: string, storage: string, condition: string) => {
    toast({
      title: "Recommandation approuvée",
      description: `Modèle: ${deviceModel}, Stockage: ${storage}, État: ${condition}`,
    });
  };

  const handleReject = (deviceModel: string, storage: string, condition: string) => {
    toast({
      title: "Recommandation rejetée",
      description: `Modèle: ${deviceModel}, Stockage: ${storage}, État: ${condition}`,
    });
  };

  return (
    <div className="container mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold mb-8">Test des Recommandations de Prix</h1>
      <div className="mb-8">
        <p className="text-muted-foreground mb-4">
          Cette page permet de tester l'affichage des recommandations de prix sans authentification.
          Elle utilise le nouveau composant DirectRecommendations qui charge les données directement depuis l'API.
        </p>
      </div>
      
      <DirectRecommendations
        onApprove={handleApprove}
        onReject={handleReject}
        isPending={false}
      />
    </div>
  );
}