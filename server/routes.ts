import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { authenticate, requireAdmin, verifyPassword, generateToken, hashPassword } from "./auth";
import { db } from "./db";
import { systemUsers, workers, categories, equipment, loans, loanItems } from "@shared/schema";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Auth
  app.post(api.auth.login.path, async (req, res) => {
    try {
      const { username, password } = api.auth.login.input.parse(req.body);
      console.log("Login attempt for:", username);
      const user = await storage.getUserByEmail(username);
      
      if (!user) {
        console.log("User not found:", username);
        return res.status(401).json({ message: "Usuario o contraseña incorrectos" });
      }

      const isValid = await verifyPassword(password, user.passwordHash);
      if (!isValid) {
        console.log("Invalid password for:", username);
        return res.status(401).json({ message: "Usuario o contraseña incorrectos" });
      }

      const token = generateToken(user.id, user.role);
      const { passwordHash, ...userWithoutPassword } = user;
      res.json({ token, user: userWithoutPassword });
    } catch (e: any) {
      console.error("Detailed Login Error:", e);
      if (e instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Error de validación", 
          errors: e.errors.map(err => ({ field: err.path.join('.'), message: err.message })) 
        });
      }
      res.status(500).json({ 
        message: "Error interno del servidor", 
        detail: e.message,
        code: e.code 
      });
    }
  });

  app.get(api.auth.me.path, authenticate, async (req, res) => {
    const userId = (req as any).user.userId;
    const user = await db.query.systemUsers.findFirst({ where: (u, { eq }) => eq(u.id, userId) });
    if (!user) return res.status(401).json({ message: "Not found" });
    const { passwordHash, ...userWithoutPassword } = user;
    res.json(userWithoutPassword);
  });

  // Workers
  app.get(api.workers.list.path, authenticate, async (req, res) => {
    res.json(await storage.getWorkers());
  });
  app.post(api.workers.create.path, requireAdmin, async (req, res) => {
    try {
      const input = api.workers.create.input.parse(req.body);
      const worker = await storage.createWorker(input);
      res.status(201).json(worker);
    } catch (e) {
      res.status(400).json({ message: "Invalid input" });
    }
  });
  app.get(api.workers.get.path, authenticate, async (req, res) => {
    const worker = await storage.getWorker(req.params.id);
    if (!worker) return res.status(404).json({ message: "Not found" });
    res.json(worker);
  });

  // Categories
  app.get(api.categories.list.path, authenticate, async (req, res) => {
    res.json(await storage.getCategories());
  });
  app.post(api.categories.create.path, requireAdmin, async (req, res) => {
    try {
      const input = api.categories.create.input.parse(req.body);
      const category = await storage.createCategory(input);
      res.status(201).json(category);
    } catch (e) {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  // Equipment
  app.get(api.equipment.list.path, authenticate, async (req, res) => {
    res.json(await storage.getEquipment());
  });
  app.post(api.equipment.create.path, requireAdmin, async (req, res) => {
    try {
      const input = api.equipment.create.input.parse(req.body);
      const eq = await storage.createEquipment(input);
      res.status(201).json(eq);
    } catch (e) {
      res.status(400).json({ message: "Invalid input" });
    }
  });
  app.put(api.equipment.update.path, requireAdmin, async (req, res) => {
    try {
      const input = api.equipment.update.input.parse(req.body);
      const eq = await storage.updateEquipment(req.params.id, input);
      res.json(eq);
    } catch (e) {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  // Loans
  app.get(api.loans.list.path, authenticate, async (req, res) => {
    const status = req.query.status as string | undefined;
    res.json(await storage.getLoans(status));
  });
  app.get(api.loans.get.path, authenticate, async (req, res) => {
    const loan = await storage.getLoan(req.params.id);
    if (!loan) return res.status(404).json({ message: "Not found" });
    res.json(loan);
  });
  app.post(api.loans.create.path, authenticate, async (req, res) => {
    try {
      const input = api.loans.create.input.parse(req.body);
      const loan = await storage.createLoan(input, (req as any).user.userId);
      res.status(201).json(loan);
    } catch (e: any) {
      res.status(400).json({ message: e.message || "Invalid input" });
    }
  });
  app.post(api.loans.returnItems.path, authenticate, async (req, res) => {
    try {
      const input = api.loans.returnItems.input.parse(req.body);
      const loan = await storage.returnLoanItems(req.params.id, input);
      res.json(loan);
    } catch (e: any) {
      res.status(400).json({ message: e.message || "Invalid input" });
    }
  });
  app.patch(api.loans.markPazYSalvo.path, requireAdmin, async (req, res) => {
    try {
      const loan = await storage.markPazYSalvo(req.params.id);
      res.json(loan);
    } catch (e) {
      res.status(400).json({ message: "Invalid request" });
    }
  });

  // Dashboard
  app.get(api.dashboard.stats.path, authenticate, async (req, res) => {
    res.json(await storage.getDashboardStats());
  });

  // Reports
  app.get(api.reports.mostRequested.path, requireAdmin, async (req, res) => {
    res.json(await storage.getMostRequested());
  });

  // Seed DB with admin and user if not exists
  const seedDatabase = async () => {
    try {
      console.log("Attempting to connect to DB for seeding...");
      // Check if tables exist by doing a simple query
      const existingUsers = await db.select().from(systemUsers).limit(1).catch(e => {
        console.error("DB Connection Error during seeding:", e.message);
        return null;
      });

      if (existingUsers === null) return; // DB unreachable

      if (existingUsers.length === 0) {
        console.log("Seeding database...");
        const adminHash = await hashPassword('admin1234');
        const userHash = await hashPassword('seltectit1234');
        
        await db.insert(systemUsers).values([
          { email: 'admin@system.com', passwordHash: adminHash, role: 'admin' },
          { email: 'seltecit', passwordHash: userHash, role: 'user' }
        ]);
        
        const [cat] = await db.insert(categories).values({ name: 'Herramientas' }).returning();
        const [cat2] = await db.insert(categories).values({ name: 'Cables' }).returning();

        await db.insert(equipment).values([
          { name: 'Taladro', categoryId: cat.id, unitType: 'unidad', totalStock: 5, availableStock: 5, lowStockThreshold: 2 },
          { name: 'Cable UTP', categoryId: cat2.id, unitType: 'metro', totalStock: 1000, availableStock: 1000, lowStockThreshold: 100 }
        ]);

        await db.insert(workers).values({ id: '01', name: 'Juan Perez', position: 'Tecnico' });
        console.log("Seeding completed successfully.");
      } else {
        console.log("Database already seeded.");
      }
    } catch (err: any) {
      console.error("Failed to seed db:", err.message);
    }
  };

  // Run seeding
  seedDatabase();

  return httpServer;
}
