import { z } from 'zod';
import { 
  loginSchema, 
  insertWorkerSchema, 
  insertCategorySchema, 
  insertEquipmentSchema, 
  createLoanSchema, 
  returnLoanSchema,
  systemUsers, workers, categories, equipment, loans, loanItems
} from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
  forbidden: z.object({
    message: z.string(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  auth: {
    login: {
      method: 'POST' as const,
      path: '/api/auth/login' as const,
      input: loginSchema,
      responses: {
        200: z.object({
          token: z.string(),
          user: z.custom<Omit<typeof systemUsers.$inferSelect, 'passwordHash'>>(),
        }),
        401: errorSchemas.unauthorized,
      },
    },
    me: {
      method: 'GET' as const,
      path: '/api/auth/me' as const,
      responses: {
        200: z.custom<Omit<typeof systemUsers.$inferSelect, 'passwordHash'>>(),
        401: errorSchemas.unauthorized,
      }
    }
  },
  workers: {
    list: {
      method: 'GET' as const,
      path: '/api/workers' as const,
      responses: {
        200: z.array(z.custom<typeof workers.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/workers' as const,
      input: insertWorkerSchema,
      responses: {
        201: z.custom<typeof workers.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/workers/:id' as const,
      responses: {
        200: z.custom<typeof workers.$inferSelect>(),
        404: errorSchemas.notFound,
      }
    }
  },
  categories: {
    list: {
      method: 'GET' as const,
      path: '/api/categories' as const,
      responses: {
        200: z.array(z.custom<typeof categories.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/categories' as const,
      input: insertCategorySchema,
      responses: {
        201: z.custom<typeof categories.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
  },
  equipment: {
    list: {
      method: 'GET' as const,
      path: '/api/equipment' as const,
      responses: {
        200: z.array(z.custom<typeof equipment.$inferSelect & { category?: typeof categories.$inferSelect }>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/equipment' as const,
      input: insertEquipmentSchema,
      responses: {
        201: z.custom<typeof equipment.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/equipment/:id' as const,
      input: insertEquipmentSchema.partial(),
      responses: {
        200: z.custom<typeof equipment.$inferSelect>(),
        404: errorSchemas.notFound,
      }
    }
  },
  loans: {
    list: {
      method: 'GET' as const,
      path: '/api/loans' as const,
      input: z.object({
        status: z.enum(['active', 'partial', 'returned', 'paz_y_salvo']).optional(),
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof loans.$inferSelect & { items?: typeof loanItems.$inferSelect[], worker?: typeof workers.$inferSelect }>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/loans/:id' as const,
      responses: {
        200: z.custom<typeof loans.$inferSelect & { items?: (typeof loanItems.$inferSelect & { equipment?: typeof equipment.$inferSelect })[], worker?: typeof workers.$inferSelect }>(),
        404: errorSchemas.notFound,
      }
    },
    create: {
      method: 'POST' as const,
      path: '/api/loans' as const,
      input: createLoanSchema,
      responses: {
        201: z.custom<typeof loans.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    returnItems: {
      method: 'POST' as const,
      path: '/api/loans/:id/return' as const,
      input: returnLoanSchema,
      responses: {
        200: z.custom<typeof loans.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    markPazYSalvo: {
      method: 'PATCH' as const,
      path: '/api/loans/:id/paz-y-salvo' as const,
      responses: {
        200: z.custom<typeof loans.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      }
    }
  },
  dashboard: {
    stats: {
      method: 'GET' as const,
      path: '/api/dashboard/stats' as const,
      responses: {
        200: z.object({
          totalEquipment: z.number(),
          availableEquipment: z.number(),
          activeLoans: z.number(),
          partialItems: z.number(),
          lowStockAlerts: z.array(z.custom<typeof equipment.$inferSelect>()),
        })
      }
    }
  },
  reports: {
    mostRequested: {
      method: 'GET' as const,
      path: '/api/reports/most-requested' as const,
      responses: {
        200: z.array(z.object({
          equipmentId: z.string(),
          equipmentName: z.string(),
          totalRequested: z.number(),
        })),
      }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
