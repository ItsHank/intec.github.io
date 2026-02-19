import { db } from "./db";
import { eq, desc, sql } from "drizzle-orm";
import {
  systemUsers, workers, categories, equipment, loans, loanItems,
  type InsertWorker, type InsertCategory, type InsertEquipment, 
  type CreateLoanRequest, type ReturnLoanRequest
} from "@shared/schema";

export class DatabaseStorage {
  // auth
  async getUserByEmail(email: string) {
    const [user] = await db.select().from(systemUsers).where(eq(systemUsers.email, email));
    return user;
  }
  async createUser(user: typeof systemUsers.$inferInsert) {
    const [created] = await db.insert(systemUsers).values(user).returning();
    return created;
  }
  // workers
  async getWorkers() {
    return await db.select().from(workers).orderBy(workers.id);
  }
  async getWorker(id: string) {
    const [worker] = await db.select().from(workers).where(eq(workers.id, id));
    return worker;
  }
  async createWorker(worker: InsertWorker) {
    const [created] = await db.insert(workers).values(worker).returning();
    return created;
  }
  // categories
  async getCategories() {
    return await db.select().from(categories).orderBy(categories.name);
  }
  async createCategory(category: InsertCategory) {
    const [created] = await db.insert(categories).values(category).returning();
    return created;
  }
  // equipment
  async getEquipment() {
    return await db.query.equipment.findMany({
      with: {
        category: true
      },
      orderBy: (eq, { asc }) => [asc(eq.name)]
    });
  }
  async createEquipment(equip: InsertEquipment) {
    const [created] = await db.insert(equipment).values(equip).returning();
    return created;
  }
  async updateEquipment(id: string, updates: Partial<InsertEquipment>) {
    const [updated] = await db.update(equipment).set(updates).where(eq(equipment.id, id)).returning();
    return updated;
  }
  // loans
  async getLoans(status?: string) {
    let result = await db.query.loans.findMany({
      with: {
        worker: true,
        items: true,
      },
      orderBy: (loans, { desc }) => [desc(loans.createdAt)]
    });
    if (status) {
      result = result.filter(l => l.status === status);
    }
    return result;
  }
  async getLoan(id: string) {
    return await db.query.loans.findFirst({
      where: eq(loans.id, id),
      with: {
        worker: true,
        items: {
          with: { equipment: true }
        }
      }
    });
  }
  async createLoan(loanReq: CreateLoanRequest, createdBy: string) {
    // transaction
    return await db.transaction(async (tx) => {
      const [loan] = await tx.insert(loans).values({
        workerId: loanReq.workerId,
        createdBy,
        status: 'active'
      }).returning();

      for (const item of loanReq.items) {
        // Check stock
        const [equip] = await tx.select().from(equipment).where(eq(equipment.id, item.equipmentId));
        if (!equip || equip.availableStock < item.quantityRequested) {
          throw new Error(`Not enough stock for equipment ${item.equipmentId}`);
        }
        
        await tx.insert(loanItems).values({
          loanId: loan.id,
          equipmentId: item.equipmentId,
          quantityRequested: item.quantityRequested.toString(),
          observationOut: item.observationOut,
          status: 'active'
        });

        await tx.update(equipment)
          .set({ availableStock: equip.availableStock - item.quantityRequested })
          .where(eq(equipment.id, item.equipmentId));
      }
      return loan;
    });
  }
  
  async returnLoanItems(loanId: string, returnReq: ReturnLoanRequest) {
    return await db.transaction(async (tx) => {
      for (const reqItem of returnReq.items) {
        const [item] = await tx.select().from(loanItems).where(eq(loanItems.id, reqItem.loanItemId));
        if (!item || item.loanId !== loanId) continue;

        const newReturned = Number(item.quantityReturned) + reqItem.quantityReturned;
        if (newReturned > Number(item.quantityRequested)) {
          throw new Error('Cannot return more than requested');
        }

        let newStatus = item.status;
        if (reqItem.markUsedInProject) {
          newStatus = 'used_in_project';
        } else if (newReturned === Number(item.quantityRequested)) {
          newStatus = 'returned';
        } else if (newReturned > 0) {
          newStatus = 'partial';
        }

        await tx.update(loanItems).set({
          quantityReturned: newReturned.toString(),
          observationIn: reqItem.observationIn,
          status: newStatus as any
        }).where(eq(loanItems.id, item.id));

        // Update equipment stock
        const [equip] = await tx.select().from(equipment).where(eq(equipment.id, item.equipmentId));
        await tx.update(equipment)
          .set({ availableStock: equip.availableStock + reqItem.quantityReturned })
          .where(eq(equipment.id, equip.id));
      }

      // Check if all items are returned
      const allItems = await tx.select().from(loanItems).where(eq(loanItems.loanId, loanId));
      const allClosed = allItems.every(i => i.status === 'returned' || i.status === 'used_in_project');
      const anyPartial = allItems.some(i => i.status === 'partial');
      
      let loanStatus = 'active';
      if (allClosed) loanStatus = 'paz_y_salvo';
      else if (anyPartial) loanStatus = 'partial';

      const [updatedLoan] = await tx.update(loans).set({
        status: loanStatus as any,
        closedAt: allClosed ? new Date() : null
      }).where(eq(loans.id, loanId)).returning();

      return updatedLoan;
    });
  }

  async markPazYSalvo(loanId: string) {
    const [updatedLoan] = await db.update(loans).set({
      status: 'paz_y_salvo',
      closedAt: new Date()
    }).where(eq(loans.id, loanId)).returning();
    return updatedLoan;
  }

  async getDashboardStats() {
    const equip = await db.select().from(equipment);
    const totalEquipment = equip.length;
    const availableEquipment = equip.reduce((acc, e) => acc + e.availableStock, 0);
    const lowStockAlerts = equip.filter(e => e.availableStock <= e.lowStockThreshold);

    const activeL = await db.select().from(loans).where(eq(loans.status, 'active'));
    const partialL = await db.select().from(loans).where(eq(loans.status, 'partial'));
    const activeLoans = activeL.length + partialL.length;

    const items = await db.select().from(loanItems).where(eq(loanItems.status, 'partial'));
    const partialItems = items.length;

    return { totalEquipment, availableEquipment, activeLoans, partialItems, lowStockAlerts };
  }

  async getMostRequested() {
    // raw query to sum requested by equipment
    const result = await db.execute(sql`
      SELECT e.id as "equipmentId", e.name as "equipmentName", SUM(li.quantity_requested) as "totalRequested"
      FROM loan_items li
      JOIN equipment e ON e.id = li.equipment_id
      GROUP BY e.id, e.name
      ORDER BY "totalRequested" DESC
    `);
    return result.rows.map(r => ({
      equipmentId: String(r.equipmentId),
      equipmentName: String(r.equipmentName),
      totalRequested: Number(r.totalRequested)
    }));
  }
}
export const storage = new DatabaseStorage();
