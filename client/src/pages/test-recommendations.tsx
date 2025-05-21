import React, { useState } from "react";
import { DirectRecommendations } from "@/components/partner/direct-recommendations";
import { toast } from "@/hooks/use-toast";

export default function TestRecommendationsPage() {
  const [isPending, setIsPending] = useState(false);

  const handleApprove = async (deviceModel: string, storage: string, condition: string) => {
    setIsPending(true);
    try {
      const response = await fetch("/api/partner/test-validate-recommendation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          deviceModel,
          storage,
          condition,
          approved: true
        }),
      });

      if (!response.ok) {
        throw new Error(`Erreur lors de l'approbation: ${response.statusText}`);
      }

      const data = await response.json();
      
      toast({
        title: "Recommandation approuvée",
        description: `Modèle: ${deviceModel}, Stockage: ${storage}, État: ${condition}`,
      });

      // Actualiser les recommandations après l'approbation
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (error) {
      console.error("Erreur lors de l'approbation:", error);
      toast({
        title: "Erreur",
        description: `Erreur lors de l'approbation: ${error instanceof Error ? error.message : "Erreur inconnue"}`,
        variant: "destructive",
      });
    } finally {
      setIsPending(false);
    }
  };

  const handleReject = async (deviceModel: string, storage: string, condition: string) => {
    setIsPending(true);
    try {
      const response = await fetch("/api/partner/test-validate-recommendation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          deviceModel,
          storage,
          condition,
          approved: false
        }),
      });

      if (!response.ok) {
        throw new Error(`Erreur lors du rejet: ${response.statusText}`);
      }

      const data = await response.json();
      
      toast({
        title: "Recommandation rejetée",
        description: `Modèle: ${deviceModel}, Stockage: ${storage}, État: ${condition}`,
      });

      // Actualiser les recommandations après le rejet
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (error) {
      console.error("Erreur lors du rejet:", error);
      toast({
        title: "Erreur",
        description: `Erreur lors du rejet: ${error instanceof Error ? error.message : "Erreur inconnue"}`,
        variant: "destructive",
      });
    } finally {
      setIsPending(false);
    }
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
        isPending={isPending}
        userRole="manager" // Définir le rôle explicitement comme manager pour voir les boutons d'approbation
      />
    </div>
  );
}