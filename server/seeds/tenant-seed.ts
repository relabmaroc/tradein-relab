import { db } from '../db';
import { shops, subscriptions, users } from '@shared/schema';
import { hashPassword } from '../auth';

async function seedTenants() {
  console.log('[Seed] Starting tenant seeding...');
  
  try {
    // Create 3 demo shops
    const shopData = [
      {
        name: 'TechRepair Paris',
        address: '123 Avenue des Champs-Élysées, 75008 Paris',
        phone: '+33 1 42 56 78 90',
        email: 'contact@techrepair-paris.fr',
        status: 'active' as const,
      },
      {
        name: 'Mobile Solutions Lyon',
        address: '45 Rue de la République, 69002 Lyon',
        phone: '+33 4 78 90 12 34',
        email: 'info@mobilesolutions-lyon.fr',
        status: 'active' as const,
      },
      {
        name: 'SmartPhone Expert Marseille',
        address: '78 La Canebière, 13001 Marseille',
        phone: '+33 4 91 23 45 67',
        email: 'contact@smartphone-marseille.fr',
        status: 'active' as const,
      },
    ];

    const createdShops = await db.insert(shops).values(shopData).returning();
    console.log(`[Seed] Created ${createdShops.length} shops`);

    // Create subscriptions for each shop
    const subscriptionData = [
      {
        shopId: createdShops[0].id,
        plan: 'professional',
        status: 'active' as const,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2026-01-01'),
        renewalDate: new Date('2026-01-01'),
        graceUntil: null,
        meta: null,
      },
      {
        shopId: createdShops[1].id,
        plan: 'starter',
        status: 'active' as const,
        startDate: new Date('2025-03-01'),
        endDate: new Date('2025-12-01'),
        renewalDate: new Date('2025-12-01'),
        graceUntil: null,
        meta: null,
      },
      {
        shopId: createdShops[2].id,
        plan: 'enterprise',
        status: 'trial' as const,
        startDate: new Date('2025-11-01'),
        endDate: null,
        renewalDate: null,
        graceUntil: new Date('2025-11-30'),
        meta: null,
      },
    ];

    const createdSubscriptions = await db.insert(subscriptions).values(subscriptionData).returning();
    console.log(`[Seed] Created ${createdSubscriptions.length} subscriptions`);

    // Create hierarchical users for each shop
    const userData = [];
    
    // Shop 1: TechRepair Paris (Complete hierarchy)
    userData.push(
      // Shop Admin
      {
        username: 'admin_paris',
        email: 'admin@techrepair-paris.fr',
        password: hashPassword('paris123'),
        role: 'admin',
        shopId: createdShops[0].id,
        managerId: null,
        phone: '+33 6 12 34 56 78',
        credits: 500,
        emailVerified: true,
        verificationToken: null,
        verificationTokenExpiry: null,
        stripeCustomerId: null,
        buyerProfile: null,
      },
    );

    const parisAdmin = await db.insert(users).values(userData[0]).returning();
    
    // Managers for Shop 1
    const parisManagers = await db.insert(users).values([
      {
        username: 'manager_paris_north',
        email: 'manager.north@techrepair-paris.fr',
        password: hashPassword('paris123'),
        role: 'manager',
        shopId: createdShops[0].id,
        managerId: parisAdmin[0].id,
        phone: '+33 6 23 45 67 89',
        credits: 100,
        emailVerified: true,
        verificationToken: null,
        verificationTokenExpiry: null,
        stripeCustomerId: null,
        buyerProfile: null,
      },
      {
        username: 'manager_paris_south',
        email: 'manager.south@techrepair-paris.fr',
        password: hashPassword('paris123'),
        role: 'manager',
        shopId: createdShops[0].id,
        managerId: parisAdmin[0].id,
        phone: '+33 6 34 56 78 90',
        credits: 100,
        emailVerified: true,
        verificationToken: null,
        verificationTokenExpiry: null,
        stripeCustomerId: null,
        buyerProfile: null,
      },
    ]).returning();

    // Commercials for Shop 1
    await db.insert(users).values([
      {
        username: 'commercial_paris_1',
        email: 'commercial1@techrepair-paris.fr',
        password: hashPassword('paris123'),
        role: 'commercial',
        shopId: createdShops[0].id,
        managerId: parisManagers[0].id,
        phone: '+33 6 45 67 89 01',
        credits: 50,
        emailVerified: true,
        verificationToken: null,
        verificationTokenExpiry: null,
        stripeCustomerId: null,
        buyerProfile: null,
      },
      {
        username: 'commercial_paris_2',
        email: 'commercial2@techrepair-paris.fr',
        password: hashPassword('paris123'),
        role: 'commercial',
        shopId: createdShops[0].id,
        managerId: parisManagers[0].id,
        phone: '+33 6 56 78 90 12',
        credits: 50,
        emailVerified: true,
        verificationToken: null,
        verificationTokenExpiry: null,
        stripeCustomerId: null,
        buyerProfile: null,
      },
      {
        username: 'commercial_paris_3',
        email: 'commercial3@techrepair-paris.fr',
        password: hashPassword('paris123'),
        role: 'commercial',
        shopId: createdShops[0].id,
        managerId: parisManagers[1].id,
        phone: '+33 6 67 89 01 23',
        credits: 50,
        emailVerified: true,
        verificationToken: null,
        verificationTokenExpiry: null,
        stripeCustomerId: null,
        buyerProfile: null,
      },
    ]).returning();

    // Shop 2: Mobile Solutions Lyon (Simpler hierarchy)
    const lyonAdmin = await db.insert(users).values({
      username: 'admin_lyon',
      email: 'admin@mobilesolutions-lyon.fr',
      password: hashPassword('lyon123'),
      role: 'admin',
      shopId: createdShops[1].id,
      managerId: null,
      phone: '+33 6 78 90 12 34',
      credits: 300,
      emailVerified: true,
      verificationToken: null,
      verificationTokenExpiry: null,
      stripeCustomerId: null,
      buyerProfile: null,
    }).returning();

    const lyonManager = await db.insert(users).values({
      username: 'manager_lyon',
      email: 'manager@mobilesolutions-lyon.fr',
      password: hashPassword('lyon123'),
      role: 'manager',
      shopId: createdShops[1].id,
      managerId: lyonAdmin[0].id,
      phone: '+33 6 89 01 23 45',
      credits: 100,
      emailVerified: true,
      verificationToken: null,
      verificationTokenExpiry: null,
      stripeCustomerId: null,
      buyerProfile: null,
    }).returning();

    await db.insert(users).values([
      {
        username: 'commercial_lyon_1',
        email: 'commercial1@mobilesolutions-lyon.fr',
        password: hashPassword('lyon123'),
        role: 'commercial',
        shopId: createdShops[1].id,
        managerId: lyonManager[0].id,
        phone: '+33 6 90 12 34 56',
        credits: 25,
        emailVerified: true,
        verificationToken: null,
        verificationTokenExpiry: null,
        stripeCustomerId: null,
        buyerProfile: null,
      },
      {
        username: 'commercial_lyon_2',
        email: 'commercial2@mobilesolutions-lyon.fr',
        password: hashPassword('lyon123'),
        role: 'commercial',
        shopId: createdShops[1].id,
        managerId: lyonManager[0].id,
        phone: '+33 6 01 23 45 67',
        credits: 25,
        emailVerified: true,
        verificationToken: null,
        verificationTokenExpiry: null,
        stripeCustomerId: null,
        buyerProfile: null,
      },
    ]).returning();

    // Shop 3: SmartPhone Expert Marseille (Minimal setup)
    await db.insert(users).values({
      username: 'admin_marseille',
      email: 'admin@smartphone-marseille.fr',
      password: hashPassword('marseille123'),
      role: 'admin',
      shopId: createdShops[2].id,
      managerId: null,
      phone: '+33 6 12 23 34 45',
      credits: 150,
      emailVerified: true,
      verificationToken: null,
      verificationTokenExpiry: null,
      stripeCustomerId: null,
      buyerProfile: null,
    }).returning();

    console.log('[Seed] Created users with hierarchical structure');
    console.log('\n========== DEMO ACCOUNTS ==========');
    console.log('\nShop 1: TechRepair Paris (Professional Plan - Active)');
    console.log('  Admin:       admin_paris / paris123');
    console.log('  Manager 1:   manager_paris_north / paris123');
    console.log('  Manager 2:   manager_paris_south / paris123');
    console.log('  Commercial:  commercial_paris_1 / paris123');
    console.log('  Commercial:  commercial_paris_2 / paris123');
    console.log('  Commercial:  commercial_paris_3 / paris123');
    
    console.log('\nShop 2: Mobile Solutions Lyon (Starter Plan - Active)');
    console.log('  Admin:       admin_lyon / lyon123');
    console.log('  Manager:     manager_lyon / lyon123');
    console.log('  Commercial:  commercial_lyon_1 / lyon123');
    console.log('  Commercial:  commercial_lyon_2 / lyon123');
    
    console.log('\nShop 3: SmartPhone Expert Marseille (Enterprise Plan - Trial)');
    console.log('  Admin:       admin_marseille / marseille123');
    
    console.log('\n===================================\n');
    console.log('[Seed] Tenant seeding completed successfully!');
    
  } catch (error) {
    console.error('[Seed] Error during seeding:', error);
    throw error;
  }
}

// Run the seed if this file is executed directly
if (require.main === module) {
  seedTenants()
    .then(() => {
      console.log('[Seed] Done!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('[Seed] Failed:', error);
      process.exit(1);
    });
}

export { seedTenants };
