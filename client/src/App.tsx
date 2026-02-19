import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { Layout } from "@/components/layout/Sidebar";
import NotFound from "@/pages/not-found";

// Pages
import AuthPage from "@/pages/auth";
import Dashboard from "@/pages/dashboard";
import InventoryPage from "@/pages/inventory";
import WorkersPage from "@/pages/workers";
import NewLoanPage from "@/pages/loans/new";
import LoansListPage from "@/pages/loans/index";
import LoanDetailPage from "@/pages/loans/detail";
import ReportsPage from "@/pages/reports";

function ProtectedRoute({ component: Component, ...rest }: any) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-muted/20">Loading...</div>;
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  return (
    <Layout>
      <Component />
    </Layout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={AuthPage} />
      
      {/* Protected Routes */}
      <Route path="/">
        <ProtectedRoute component={Dashboard} />
      </Route>
      <Route path="/inventory">
        <ProtectedRoute component={InventoryPage} />
      </Route>
      <Route path="/workers">
        <ProtectedRoute component={WorkersPage} />
      </Route>
      <Route path="/loans">
        <ProtectedRoute component={LoansListPage} />
      </Route>
      <Route path="/loans/new">
        <ProtectedRoute component={NewLoanPage} />
      </Route>
      <Route path="/loans/:id">
        <ProtectedRoute component={LoanDetailPage} />
      </Route>
      <Route path="/reports">
        <ProtectedRoute component={ReportsPage} />
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Toaster />
          <Router />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
