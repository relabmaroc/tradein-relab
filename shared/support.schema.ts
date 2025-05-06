import { relations } from 'drizzle-orm';
import { 
  pgTable, 
  serial, 
  text, 
  timestamp, 
  integer, 
  boolean,
  pgEnum
} from 'drizzle-orm/pg-core';
import { createInsertSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './schema';

// Énumération pour le statut des tickets
export const ticketStatusEnum = pgEnum('ticket_status', [
  'open',    // Ticket ouvert, nécessitant une attention
  'pending', // En attente de réponse du client
  'closed',  // Ticket résolu et fermé
  'reopened' // Ticket réouvert après fermeture
]);

// Énumération pour la priorité des tickets
export const ticketPriorityEnum = pgEnum('ticket_priority', [
  'low',     // Priorité basse
  'medium',  // Priorité moyenne
  'high',    // Priorité haute
  'urgent'   // Priorité urgente
]);

// Table des tickets de support
export const supportTickets = pgTable('support_tickets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id),
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  status: ticketStatusEnum('status').notNull().default('open'),
  priority: ticketPriorityEnum('priority').notNull().default('medium'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  closedAt: timestamp('closed_at'),
  assignedTo: integer('assigned_to').references(() => users.id)
});

// Relations pour les tickets
export const ticketsRelations = relations(supportTickets, ({ one, many }) => ({
  user: one(users, {
    fields: [supportTickets.userId],
    references: [users.id]
  }),
  assignedToUser: one(users, {
    fields: [supportTickets.assignedTo],
    references: [users.id]
  }),
  messages: many(ticketMessages)
}));

// Table des messages sur les tickets
export const ticketMessages = pgTable('ticket_messages', {
  id: serial('id').primaryKey(),
  ticketId: integer('ticket_id').notNull().references(() => supportTickets.id),
  userId: integer('user_id').notNull().references(() => users.id),
  message: text('message').notNull(),
  isInternal: boolean('is_internal').default(false), // Messages internes visibles uniquement par le staff
  createdAt: timestamp('created_at').defaultNow().notNull()
});

// Relations pour les messages
export const ticketMessagesRelations = relations(ticketMessages, ({ one }) => ({
  ticket: one(supportTickets, {
    fields: [ticketMessages.ticketId],
    references: [supportTickets.id]
  }),
  user: one(users, {
    fields: [ticketMessages.userId],
    references: [users.id]
  })
}));

// Table des sessions de chat en direct
export const chatSessions = pgTable('chat_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id), // User ID (client ou manager)
  adminId: integer('admin_id').references(() => users.id), // Admin ID qui gère le chat
  startedAt: timestamp('started_at').defaultNow().notNull(),
  endedAt: timestamp('ended_at'),
  subject: text('subject'),
  isActive: boolean('is_active').default(true),
  userRole: text('user_role').notNull() // 'client' ou 'manager'
});

// Relations pour les sessions de chat
export const chatSessionsRelations = relations(chatSessions, ({ one, many }) => ({
  user: one(users, {
    fields: [chatSessions.userId],
    references: [users.id]
  }),
  admin: one(users, {
    fields: [chatSessions.adminId],
    references: [users.id]
  }),
  messages: many(chatMessages)
}));

// Table des messages de chat
export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id').notNull().references(() => chatSessions.id),
  userId: integer('user_id').notNull().references(() => users.id),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  isRead: boolean('is_read').default(false)
});

// Relations pour les messages de chat
export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  session: one(chatSessions, {
    fields: [chatMessages.sessionId],
    references: [chatSessions.id]
  }),
  user: one(users, {
    fields: [chatMessages.userId],
    references: [users.id]
  })
}));

// Schémas Zod pour la validation des entrées

// Ticket de support
export const insertTicketSchema = createInsertSchema(supportTickets)
  .omit({ id: true, createdAt: true, updatedAt: true, closedAt: true });

// Message de ticket
export const insertTicketMessageSchema = createInsertSchema(ticketMessages)
  .omit({ id: true, createdAt: true });

// Session de chat
export const insertChatSessionSchema = createInsertSchema(chatSessions)
  .omit({ id: true, startedAt: true, endedAt: true });

// Message de chat
export const insertChatMessageSchema = createInsertSchema(chatMessages)
  .omit({ id: true, createdAt: true });

// Types pour les opérations d'insertion
export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type InsertTicketMessage = z.infer<typeof insertTicketMessageSchema>;
export type InsertChatSession = z.infer<typeof insertChatSessionSchema>;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;

// Types pour les opérations de sélection
export type SupportTicket = typeof supportTickets.$inferSelect;
export type TicketMessage = typeof ticketMessages.$inferSelect;
export type ChatSession = typeof chatSessions.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;