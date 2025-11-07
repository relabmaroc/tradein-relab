import { db } from '../db';
import { users, shops } from '@shared/schema';
import { eq, isNotNull, sql } from 'drizzle-orm';

async function migrateCreditsToShops() {
  try {
    console.log('🔄 Début de la migration des crédits vers les boutiques...\n');

    // Récupérer tous les utilisateurs avec leurs crédits et shopId
    const allUsers = await db.select({
      id: users.id,
      username: users.username,
      shopId: users.shopId,
      credits: users.credits
    })
    .from(users)
    .where(isNotNull(users.shopId));

    if (allUsers.length === 0) {
      console.log('ℹ️  Aucun utilisateur avec boutique trouvé.');
      process.exit(0);
    }

    console.log(`📊 ${allUsers.length} utilisateur(s) avec boutique trouvé(s)`);

    // Grouper les utilisateurs par boutique et calculer le total des crédits
    const shopCreditsMap = new Map<number, { totalCredits: number; userCount: number; usernames: string[] }>();

    for (const user of allUsers) {
      if (!user.shopId) continue;

      const existing = shopCreditsMap.get(user.shopId) || { totalCredits: 0, userCount: 0, usernames: [] };
      existing.totalCredits += user.credits || 0;
      existing.userCount += 1;
      existing.usernames.push(user.username);
      shopCreditsMap.set(user.shopId, existing);
    }

    console.log(`\n🏪 ${shopCreditsMap.size} boutique(s) à mettre à jour\n`);

    // Mettre à jour chaque boutique avec le total des crédits
    let updatedShops = 0;
    for (const [shopId, shopData] of shopCreditsMap.entries()) {
      const [shop] = await db.select().from(shops).where(eq(shops.id, shopId));

      if (!shop) {
        console.warn(`⚠️  Boutique ${shopId} introuvable, ignorée.`);
        continue;
      }

      // Ajouter les crédits existants de la boutique (s'il y en a)
      const newTotal = (shop.credits || 0) + shopData.totalCredits;

      await db.update(shops)
        .set({ 
          credits: newTotal,
          updatedAt: new Date()
        })
        .where(eq(shops.id, shopId));

      console.log(`✅ Boutique "${shop.name}" (ID: ${shopId})`);
      console.log(`   - Crédits utilisateurs: ${shopData.totalCredits}`);
      console.log(`   - Crédits boutique avant: ${shop.credits || 0}`);
      console.log(`   - Crédits boutique après: ${newTotal}`);
      console.log(`   - Nombre d'utilisateurs: ${shopData.userCount}`);
      console.log(`   - Utilisateurs: ${shopData.usernames.join(', ')}\n`);

      updatedShops++;
    }

    // Optionnel: Remettre les crédits des utilisateurs à 0
    console.log('\n🔄 Remise à zéro des crédits utilisateurs...');
    await db.update(users)
      .set({ credits: 0 })
      .where(isNotNull(users.shopId));

    console.log('✅ Crédits utilisateurs remis à zéro\n');

    console.log('═══════════════════════════════════════════');
    console.log('✅ Migration terminée avec succès !');
    console.log(`   - ${updatedShops} boutique(s) mise(s) à jour`);
    console.log(`   - ${allUsers.length} utilisateur(s) traité(s)`);
    console.log('═══════════════════════════════════════════\n');

    process.exit(0);
  } catch (error: any) {
    console.error('❌ Erreur lors de la migration:', error);
    process.exit(1);
  }
}

migrateCreditsToShops();
