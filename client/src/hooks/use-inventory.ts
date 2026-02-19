import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import { 
  InsertCategory, InsertEquipment, InsertWorker, 
  CreateLoanRequest, ReturnLoanRequest 
} from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

// WORKERS
export function useWorkers() {
  return useQuery({
    queryKey: [api.workers.list.path],
    queryFn: async () => {
      const res = await apiRequest("GET", api.workers.list.path);
      return await res.json();
    },
  });
}

export function useCreateWorker() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: InsertWorker) => {
      const res = await apiRequest("POST", api.workers.create.path, data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.workers.list.path] });
      toast({ title: "Success", description: "Worker created successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

// CATEGORIES
export function useCategories() {
  return useQuery({
    queryKey: [api.categories.list.path],
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: InsertCategory) => {
      const res = await apiRequest("POST", api.categories.create.path, data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.categories.list.path] });
      toast({ title: "Success", description: "Category created" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

// EQUIPMENT
export function useEquipment() {
  return useQuery({
    queryKey: [api.equipment.list.path],
  });
}

export function useCreateEquipment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: InsertEquipment) => {
      const res = await apiRequest("POST", api.equipment.create.path, data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.equipment.list.path] });
      toast({ title: "Success", description: "Equipment added to inventory" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

// LOANS
export function useLoans(status?: string) {
  return useQuery({
    queryKey: [api.loans.list.path, status],
    queryFn: async () => {
      // Need to handle query params manually since our simple apiRequest doesn't do it automatically for GET params in the wrapper usually
      const url = status ? `${api.loans.list.path}?status=${status}` : api.loans.list.path;
      const res = await apiRequest("GET", url);
      return await res.json();
    }
  });
}

export function useLoan(id: string) {
  return useQuery({
    queryKey: [api.loans.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.loans.get.path, { id });
      const res = await apiRequest("GET", url);
      return await res.json();
    },
    enabled: !!id,
  });
}

export function useCreateLoan() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (data: CreateLoanRequest) => {
      const res = await apiRequest("POST", api.loans.create.path, data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.loans.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.equipment.list.path] }); // update stock
      toast({ title: "Success", description: "Loan created successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

export function useReturnLoanItems() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string, data: ReturnLoanRequest }) => {
      const url = buildUrl(api.loans.returnItems.path, { id });
      const res = await apiRequest("POST", url, data);
      return await res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.loans.get.path, variables.id] });
      queryClient.invalidateQueries({ queryKey: [api.loans.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.equipment.list.path] });
      toast({ title: "Success", description: "Items returned successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

export function useMarkPazYSalvo() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (id: string) => {
      const url = buildUrl(api.loans.markPazYSalvo.path, { id });
      const res = await apiRequest("PATCH", url);
      return await res.json();
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: [api.loans.get.path, id] });
      queryClient.invalidateQueries({ queryKey: [api.loans.list.path] });
      toast({ title: "Success", description: "Loan marked as Paz y Salvo" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

// DASHBOARD & REPORTS
export function useDashboardStats() {
  return useQuery({
    queryKey: [api.dashboard.stats.path],
  });
}

export function useMostRequestedReport() {
  return useQuery({
    queryKey: [api.reports.mostRequested.path],
  });
}
