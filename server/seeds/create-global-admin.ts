import { db } from '../db';
import { users } from '@shared/schema';
import { hashPassword } from '../utils/crypto';

async function createGlobalAdmin() {
  try {
    const hashedPassword = await hashPassword('superadmin123');
    
    const result = await db.insert(users).values({
      username: 'superadmin',
      email: 'superadmin@tradein-platform.com',
      password: hashedPassword,
      role: 'global_admin',
      shopId: null,
      managerId: null,
      phone: '+33 1 00 00 00 00',
      credits: 10000,
      emailVerified: true,
      verificationToken: null,
      verificationTokenExpiry: null,
      stripeCustomerId: null,
      buyerProfile: null,
    }).returning();

    console.log('✅ Global Admin créé avec succès !');
    console.log('\n========== SUPER ADMIN ==========');
    console.log('Username: superadmin');
    console.log('Password: superadmin123');
    console.log('Role:     global_admin');
    console.log('=================================\n');
    
    process.exit(0);
  } catch (error: any) {
    if (error?.message?.includes('duplicate key')) {
      console.log('ℹ️  Le super admin existe déjà !');
      console.log('\n========== SUPER ADMIN ==========');
      console.log('Username: superadmin');
      console.log('Password: superadmin123');
      console.log('Role:     global_admin');
      console.log('=================================\n');
      process.exit(0);
    }
    console.error('❌ Erreur:', error);
    process.exit(1);
  }
}

createGlobalAdmin();
