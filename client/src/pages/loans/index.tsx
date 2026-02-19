import { useState } from "react";
import { useLoans } from "@/hooks/use-inventory";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Plus, Eye, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

export default function LoansListPage() {
  const [activeTab, setActiveTab] = useState<string>("active");
  const { data: loans, isLoading } = useLoans(
    activeTab === 'all' ? undefined : activeTab
  );

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'active': return <Badge variant="default" className="bg-blue-600">Active</Badge>;
      case 'partial': return <Badge variant="warning" className="bg-amber-500 text-white hover:bg-amber-600">Partial Return</Badge>;
      case 'returned': return <Badge variant="secondary" className="bg-green-100 text-green-800 hover:bg-green-200">Returned</Badge>;
      case 'paz_y_salvo': return <Badge variant="outline" className="border-green-600 text-green-600 font-bold">Paz y Salvo</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-primary font-display">Loans</h2>
          <p className="text-muted-foreground mt-1">Track active loans and returns.</p>
        </div>
        <Link href="/loans/new">
          <Button className="shadow-md">
            <Plus className="h-4 w-4 mr-2" />
            New Loan
          </Button>
        </Link>
      </div>

      <Tabs defaultValue="active" onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-white/50 border shadow-sm mb-6">
          <TabsTrigger value="active" className="data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700">Active</TabsTrigger>
          <TabsTrigger value="partial" className="data-[state=active]:bg-amber-50 data-[state=active]:text-amber-700">Partial</TabsTrigger>
          <TabsTrigger value="returned">Returned</TabsTrigger>
          <TabsTrigger value="paz_y_salvo">Paz y Salvo</TabsTrigger>
          <TabsTrigger value="all">All Loans</TabsTrigger>
        </TabsList>

        <Card className="border-none shadow-lg">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 text-center text-muted-foreground">Loading loans...</div>
            ) : loans?.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground flex flex-col items-center">
                <Clock className="h-12 w-12 mb-4 opacity-20" />
                <p>No loans found with this status.</p>
              </div>
            ) : (
              <div className="rounded-md overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 text-muted-foreground font-medium uppercase text-xs tracking-wider">
                    <tr>
                      <th className="px-6 py-4">Loan ID</th>
                      <th className="px-6 py-4">Worker</th>
                      <th className="px-6 py-4">Created Date</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Items Count</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-white">
                    {loans?.map((loan) => (
                      <tr key={loan.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-6 py-4 font-mono text-xs text-muted-foreground">
                          {loan.id.substring(0, 8)}...
                        </td>
                        <td className="px-6 py-4 font-medium text-primary">
                          {loan.worker?.name} <span className="text-muted-foreground text-xs font-normal">({loan.workerId})</span>
                        </td>
                        <td className="px-6 py-4 text-muted-foreground">
                          {loan.createdAt ? format(new Date(loan.createdAt), "MMM d, yyyy") : '-'}
                        </td>
                        <td className="px-6 py-4">
                          {getStatusBadge(loan.status)}
                        </td>
                        <td className="px-6 py-4">
                          {loan.items?.length || 0} items
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Link href={`/loans/${loan.id}`}>
                            <Button variant="ghost" size="sm" className="hover:bg-primary/5 text-primary">
                              <Eye className="h-4 w-4 mr-1" />
                              Details
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </Tabs>
    </div>
  );
}
