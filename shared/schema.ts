import { pgTable, text, varchar, integer, numeric, timestamp, uuid, pgEnum } from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const roleEnum = pgEnum('role', ['admin', 'user']);
export const unitTypeEnum = pgEnum('unit_type', ['unidad', 'metro']);
export const loanStatusEnum = pgEnum('loan_status', ['active', 'partial', 'returned', 'paz_y_salvo']);
export const loanItemStatusEnum = pgEnum('loan_item_status', ['active', 'partial', 'returned', 'used_in_project']);
export const workerPositionEnum = pgEnum('position', ['Tecnico', 'Operario']);

export const systemUsers = pgTable('system_users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email').notNull().unique(),
  passwordHash: varchar('password_hash').notNull(),
  role: roleEnum('role').default('user').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const workers = pgTable('workers', {
  id: varchar('id').primaryKey(), // e.g. '01'
  name: varchar('name').notNull(),
  position: workerPositionEnum('position').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const categories = pgTable('categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name').notNull(),
});

export const equipment = pgTable('equipment', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name').notNull(),
  categoryId: uuid('category_id').references(() => categories.id).notNull(),
  unitType: unitTypeEnum('unit_type').notNull(),
  totalStock: integer('total_stock').notNull(),
  availableStock: integer('available_stock').notNull(),
  lowStockThreshold: integer('low_stock_threshold').default(2).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const loans = pgTable('loans', {
  id: uuid('id').defaultRandom().primaryKey(),
  workerId: varchar('worker_id').references(() => workers.id).notNull(),
  createdBy: uuid('created_by').references(() => systemUsers.id).notNull(),
  status: loanStatusEnum('status').default('active').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  closedAt: timestamp('closed_at'),
});

export const loanItems = pgTable('loan_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  loanId: uuid('loan_id').references(() => loans.id).notNull(),
  equipmentId: uuid('equipment_id').references(() => equipment.id).notNull(),
  quantityRequested: numeric('quantity_requested').notNull(),
  quantityReturned: numeric('quantity_returned').default('0').notNull(),
  observationOut: text('observation_out'),
  observationIn: text('observation_in'),
  status: loanItemStatusEnum('status').default('active').notNull(),
});

export const equipmentRelations = relations(equipment, ({ one }) => ({
  category: one(categories, {
    fields: [equipment.categoryId],
    references: [categories.id],
  }),
}));

export const loansRelations = relations(loans, ({ one, many }) => ({
  worker: one(workers, {
    fields: [loans.workerId],
    references: [workers.id],
  }),
  createdByUser: one(systemUsers, {
    fields: [loans.createdBy],
    references: [systemUsers.id],
  }),
  items: many(loanItems),
}));

export const loanItemsRelations = relations(loanItems, ({ one }) => ({
  loan: one(loans, {
    fields: [loanItems.loanId],
    references: [loans.id],
  }),
  equipment: one(equipment, {
    fields: [loanItems.equipmentId],
    references: [equipment.id],
  }),
}));


// ==== SCHEMAS & TYPES ====

// Auth
export const loginSchema = z.object({
  username: z.string().min(1, "Usuario es requerido"),
  password: z.string().min(1, "Contraseña es requerida"),
});

export type LoginRequest = z.infer<typeof loginSchema>;
export type SystemUserResponse = Omit<typeof systemUsers.$inferSelect, 'passwordHash'>;

export type AuthResponse = {
  token: string;
  user: SystemUserResponse;
};

// Workers
export const insertWorkerSchema = createInsertSchema(workers);
export type InsertWorker = z.infer<typeof insertWorkerSchema>;
export type WorkerResponse = typeof workers.$inferSelect;

// Categories
export const insertCategorySchema = createInsertSchema(categories).omit({ id: true });
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type CategoryResponse = typeof categories.$inferSelect;

// Equipment
export const insertEquipmentSchema = createInsertSchema(equipment).omit({ id: true, createdAt: true });
export type InsertEquipment = z.infer<typeof insertEquipmentSchema>;
export type UpdateEquipment = Partial<InsertEquipment>;
export type EquipmentResponse = typeof equipment.$inferSelect & { category?: CategoryResponse };

// Loans
export const createLoanItemSchema = z.object({
  equipmentId: z.string().uuid(),
  quantityRequested: z.number().positive(),
  observationOut: z.string().optional(),
});

export const createLoanSchema = z.object({
  workerId: z.string(),
  items: z.array(createLoanItemSchema).min(1),
});

export type CreateLoanRequest = z.infer<typeof createLoanSchema>;

export const returnLoanItemSchema = z.object({
  loanItemId: z.string().uuid(),
  quantityReturned: z.number().positive(),
  observationIn: z.string().optional(),
  markUsedInProject: z.boolean().optional(), // For admin use
});

export const returnLoanSchema = z.object({
  items: z.array(returnLoanItemSchema).min(1),
});

export type ReturnLoanRequest = z.infer<typeof returnLoanSchema>;

export type LoanItemResponse = typeof loanItems.$inferSelect & { equipment?: EquipmentResponse };
export type LoanResponse = typeof loans.$inferSelect & { 
  items?: LoanItemResponse[],
  worker?: WorkerResponse,
  createdByUser?: SystemUserResponse
};

// Dashboard
export type DashboardStatsResponse = {
  totalEquipment: number;
  availableEquipment: number;
  activeLoans: number;
  partialItems: number;
  lowStockAlerts: EquipmentResponse[];
};

// Reports
export type MostRequestedEquipmentReport = {
  equipmentId: string;
  equipmentName: string;
  totalRequested: number;
};
