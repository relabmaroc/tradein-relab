import { db } from '../db';
import { planConfigs } from '@shared/schema';

async function seedPlans() {
  console.log('[Seed] Starting plan configs seeding...');
  
  try {
    // Définir les 3 plans avec leurs prix et fonctionnalités
    const planData = [
      {
        planId: 'starter',
        displayName: 'Starter',
        monthlyPriceCents: 4900, // 49.00€
        maxUsers: 5,
        maxEvaluationsPerMonth: 50,
        allowAiAnalysis: true,
        allowRepairWorkflow: false,
        allowWarehouseManagement: false,
        allowDataWipeProof: false,
        allowAdvancedReporting: false,
        allowPrioritySupport: false,
        allowCustomBranding: false,
        allowApiAccess: false,
        description: 'Parfait pour démarrer votre activité de reprise',
        features: [
          'Jusqu\'à 5 utilisateurs',
          '50 évaluations par mois',
          'Analyse IA des appareils',
          'Dashboard basique',
          'Support standard',
          'Rapport d\'évaluation PDF'
        ],
        isActive: true,
        sortOrder: 1,
      },
      {
        planId: 'professional',
        displayName: 'Professional',
        monthlyPriceCents: 9900, // 99.00€
        maxUsers: 15,
        maxEvaluationsPerMonth: 200,
        allowAiAnalysis: true,
        allowRepairWorkflow: true,
        allowWarehouseManagement: true,
        allowDataWipeProof: true,
        allowAdvancedReporting: false,
        allowPrioritySupport: true,
        allowCustomBranding: false,
        allowApiAccess: false,
        description: 'Pour les professionnels qui veulent aller plus loin',
        features: [
          'Jusqu\'à 15 utilisateurs',
          '200 évaluations par mois',
          'Analyse IA avancée',
          'Workflow de réparation',
          'Gestion d\'entrepôt',
          'Preuve d\'effacement des données',
          'Support prioritaire',
          'Rapports détaillés'
        ],
        isActive: true,
        sortOrder: 2,
      },
      {
        planId: 'enterprise',
        displayName: 'Enterprise',
        monthlyPriceCents: 24900, // 249.00€
        maxUsers: 999999, // Illimité
        maxEvaluationsPerMonth: 999999, // Illimité
        allowAiAnalysis: true,
        allowRepairWorkflow: true,
        allowWarehouseManagement: true,
        allowDataWipeProof: true,
        allowAdvancedReporting: true,
        allowPrioritySupport: true,
        allowCustomBranding: true,
        allowApiAccess: true,
        description: 'Solution complète pour les grandes entreprises',
        features: [
          'Utilisateurs illimités',
          'Évaluations illimitées',
          'Analyse IA multi-modèles',
          'Workflow de réparation avancé',
          'Gestion multi-entrepôts',
          'Preuve d\'effacement certifiée',
          'Reporting et analytics avancés',
          'Support prioritaire 24/7',
          'Marque personnalisée (White-label)',
          'Accès API complet',
          'Gestionnaire de compte dédié'
        ],
        isActive: true,
        sortOrder: 3,
      },
    ];

    // Insérer les plans (ou ignorer si déjà existants)
    for (const plan of planData) {
      try {
        await db.insert(planConfigs).values(plan).onConflictDoNothing();
        console.log(`[Seed] ✓ Plan "${plan.displayName}" créé/vérifié`);
      } catch (error) {
        console.log(`[Seed] ℹ Plan "${plan.displayName}" existe déjà`);
      }
    }

    console.log('[Seed] Plan seeding completed successfully!');
    console.log('\n========== PLANS DISPONIBLES ==========\n');
    planData.forEach(plan => {
      console.log(`${plan.displayName} - ${plan.monthlyPriceCents / 100}€/mois`);
      console.log(`  • ${plan.maxUsers === 999999 ? 'Illimité' : plan.maxUsers} utilisateurs`);
      console.log(`  • ${plan.maxEvaluationsPerMonth === 999999 ? 'Illimitées' : plan.maxEvaluationsPerMonth} évaluations/mois`);
      console.log(`  • ${plan.features.length} fonctionnalités incluses`);
      console.log('');
    });
    console.log('=======================================\n');
  } catch (error) {
    console.error('[Seed] Error seeding plans:', error);
    throw error;
  }
}

export { seedPlans };

// Run the seed if this file is executed directly
seedPlans()
  .then(() => {
    console.log('[Seed] Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('[Seed] Failed:', error);
    process.exit(1);
  });
