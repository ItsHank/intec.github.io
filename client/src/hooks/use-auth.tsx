import { createContext, ReactNode, useContext } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { insertUserSchema, type LoginRequest, type SystemUserResponse, type AuthResponse } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type AuthContextType = {
  user: SystemUserResponse | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: any;
  logoutMutation: any;
};

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();

  const {
    data: user,
    error,
    isLoading,
  } = useQuery<SystemUserResponse | null>({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/auth/me");
      if (res.status === 401) return null;
      return await res.json();
    },
    retry: false,
    staleTime: Infinity
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginRequest) => {
      const res = await apiRequest("POST", "/api/auth/login", credentials);
      if (!res.ok) throw new Error("Login failed");
      return (await res.json()) as AuthResponse;
    },
    onSuccess: (data: AuthResponse) => {
      queryClient.setQueryData(["/api/auth/me"], data.user);
      toast({
        title: "Welcome back",
        description: `Logged in as ${data.user.email}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Login failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      // In a JWT setup, we just clear client state, but if we had a logout endpoint we'd call it
      // For now, we'll simulate an api call or just clear the query cache
      return Promise.resolve();
    },
    onSuccess: () => {
      queryClient.setQueryData(["/api/auth/me"], null);
      // Also clear token from localStorage if you handle it manually, 
      // but queryClient.ts handles the storage logic usually.
      // We will assume apiRequest handles the header or storage.
      localStorage.removeItem('auth_token');
      toast({
        title: "Logged out",
        description: "See you next time",
      });
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        error,
        loginMutation,
        logoutMutation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
