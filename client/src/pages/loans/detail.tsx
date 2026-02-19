import { useRoute, Link } from "wouter";
import { useLoan, useReturnLoanItems, useMarkPazYSalvo } from "@/hooks/use-inventory";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Save, CheckCircle2, AlertTriangle, Printer } from "lucide-react";
import { format } from "date-fns";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export default function LoanDetailPage() {
  const [, params] = useRoute("/loans/:id");
  const { data: loan, isLoading } = useLoan(params!.id);
  const returnItems = useReturnLoanItems();
  const markPazYSalvo = useMarkPazYSalvo();
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'admin';

  // State for returns form
  const [returns, setReturns] = useState<Record<string, { quantity: number, obs: string, used: boolean }>>({});

  if (isLoading) return <div>Loading...</div>;
  if (!loan) return <div>Loan not found</div>;

  const activeItems = loan.items?.filter(i => i.status !== 'returned' && i.status !== 'used_in_project') || [];
  const isLoanClosed = loan.status === 'returned' || loan.status === 'paz_y_salvo';

  const handleReturnSubmit = () => {
    const itemsToReturn = Object.entries(returns)
      .filter(([_, val]) => val.quantity > 0)
      .map(([id, val]) => ({
        loanItemId: id,
        quantityReturned: val.quantity,
        observationIn: val.obs,
        markUsedInProject: val.used
      }));

    if (itemsToReturn.length === 0) {
      toast({ title: "No items to return", variant: "destructive" });
      return;
    }

    returnItems.mutate({ id: loan.id, data: { items: itemsToReturn } }, {
      onSuccess: () => setReturns({})
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/loans">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-3xl font-bold font-display text-primary">Loan #{loan.id.substring(0, 8)}</h2>
              <Badge variant={loan.status === 'active' ? 'default' : 'outline'}>{loan.status}</Badge>
            </div>
            <p className="text-muted-foreground">
              Borrower: <span className="font-medium text-primary">{loan.worker?.name}</span> ({loan.workerId})
            </p>
          </div>
        </div>
        
        <div className="flex gap-2">
          {isAdmin && loan.status === 'returned' && (
            <Button 
              variant="default" 
              className="bg-green-600 hover:bg-green-700"
              onClick={() => markPazYSalvo.mutate(loan.id)}
              disabled={markPazYSalvo.isPending}
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Mark Paz y Salvo
            </Button>
          )}
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-2" />
            Print Receipt
          </Button>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 shadow-lg border-none">
          <CardHeader>
            <CardTitle>Loan Items</CardTitle>
            <CardDescription>
              {isLoanClosed ? "All items have been processed." : "Enter return quantities below."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {loan.items?.map((item) => {
                const isReturned = item.status === 'returned' || item.status === 'used_in_project';
                const remaining = Number(item.quantityRequested) - Number(item.quantityReturned);
                
                return (
                  <div key={item.id} className={`p-4 rounded-lg border ${isReturned ? 'bg-muted/40 opacity-75' : 'bg-white shadow-sm border-l-4 border-l-primary'}`}>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h4 className="font-bold text-lg">{item.equipment?.name}</h4>
                        <p className="text-sm text-muted-foreground">
                          Requested: {item.quantityRequested} {item.equipment?.unitType}
                        </p>
                        {item.observationOut && (
                          <p className="text-xs text-amber-600 mt-1 italic">Note: {item.observationOut}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <Badge variant={isReturned ? 'secondary' : 'default'}>
                          {item.status.replace('_', ' ')}
                        </Badge>
                        {!isReturned && (
                          <p className="text-sm font-bold text-primary mt-1">
                            Pending: {remaining}
                          </p>
                        )}
                      </div>
                    </div>

                    {!isReturned && !isLoanClosed && (
                      <div className="bg-muted/30 p-4 rounded-md space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label className="text-xs uppercase text-muted-foreground font-semibold">Return Qty</Label>
                            <Input 
                              type="number" 
                              max={remaining}
                              min={0}
                              placeholder="0"
                              className="bg-white"
                              value={returns[item.id]?.quantity || ''}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                if (val > remaining) return;
                                setReturns(prev => ({
                                  ...prev,
                                  [item.id]: { ...prev[item.id], quantity: val }
                                }));
                              }}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-xs uppercase text-muted-foreground font-semibold">Condition Note</Label>
                            <Input 
                              placeholder="Good, Damaged, etc." 
                              className="bg-white"
                              value={returns[item.id]?.obs || ''}
                              onChange={(e) => setReturns(prev => ({
                                ...prev,
                                [item.id]: { ...prev[item.id], obs: e.target.value }
                              }))}
                            />
                          </div>
                        </div>
                        
                        {isAdmin && (
                          <div className="flex items-center space-x-2 pt-2">
                            <Checkbox 
                              id={`used-${item.id}`} 
                              checked={returns[item.id]?.used || false}
                              onCheckedChange={(checked) => setReturns(prev => ({
                                ...prev,
                                [item.id]: { ...prev[item.id], used: checked as boolean }
                              }))}
                            />
                            <Label htmlFor={`used-${item.id}`} className="text-sm cursor-pointer select-none">
                              Mark returned quantity as "Used in Project" (Consumed)
                            </Label>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!isLoanClosed && (
              <div className="mt-8 flex justify-end">
                <Button onClick={handleReturnSubmit} size="lg" disabled={returnItems.isPending} className="shadow-lg">
                  {returnItems.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Save className="mr-2 h-4 w-4" />
                  Register Returns
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>History</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-4">
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Created</span>
                <span className="font-medium">
                  {loan.createdAt ? format(new Date(loan.createdAt), "MMM d, yyyy HH:mm") : '-'}
                </span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Created By</span>
                <span className="font-medium">{loan.createdByUser?.email}</span>
              </div>
              {loan.closedAt && (
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Closed</span>
                  <span className="font-medium text-green-600">
                    {format(new Date(loan.closedAt), "MMM d, yyyy HH:mm")}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
