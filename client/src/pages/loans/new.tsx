import { useState } from "react";
import { useLocation } from "wouter";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createLoanSchema, type CreateLoanRequest } from "@shared/schema";
import { useCreateLoan, useWorkers, useEquipment } from "@/hooks/use-inventory";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Trash2, Plus, ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";

export default function NewLoanPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createLoan = useCreateLoan();
  const { data: workers } = useWorkers();
  const { data: equipment } = useEquipment();

  const form = useForm<CreateLoanRequest>({
    resolver: zodResolver(createLoanSchema),
    defaultValues: {
      workerId: "",
      items: [{ equipmentId: "", quantityRequested: 1, observationOut: "" }]
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items"
  });

  function onSubmit(data: CreateLoanRequest) {
    createLoan.mutate(data, {
      onSuccess: () => {
        setLocation("/loans");
      }
    });
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/loans">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h2 className="text-3xl font-bold font-display text-primary">New Loan</h2>
          <p className="text-muted-foreground">Assign equipment to a worker.</p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <Card className="shadow-lg border-t-4 border-t-accent">
            <CardHeader>
              <CardTitle>Loan Details</CardTitle>
              <CardDescription>Select the worker receiving the equipment.</CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="workerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Worker</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-11">
                          <SelectValue placeholder="Select a worker" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {workers?.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            {w.id} - {w.name} ({w.position})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card className="shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Equipment Items</CardTitle>
                <CardDescription>Add items to this loan.</CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ equipmentId: "", quantityRequested: 1, observationOut: "" })}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Item
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              {fields.map((field, index) => (
                <div key={field.id} className="p-4 bg-muted/30 rounded-lg border relative">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute top-2 right-2 text-muted-foreground hover:text-destructive"
                    onClick={() => remove(index)}
                    disabled={fields.length === 1}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  
                  <div className="grid md:grid-cols-2 gap-4 mb-4 pr-8">
                    <FormField
                      control={form.control}
                      name={`items.${index}.equipmentId`}
                      render={({ field }) => {
                        const selectedItem = equipment?.find(e => e.id === field.value);
                        return (
                          <FormItem>
                            <FormLabel>Equipment</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select item" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {equipment?.map((e) => (
                                  <SelectItem key={e.id} value={e.id} disabled={e.availableStock <= 0}>
                                    {e.name} ({e.availableStock} available)
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {selectedItem && selectedItem.availableStock < 5 && (
                              <p className="text-xs text-amber-600 mt-1 font-medium">
                                Low stock warning: Only {selectedItem.availableStock} left!
                              </p>
                            )}
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />
                    
                    <FormField
                      control={form.control}
                      name={`items.${index}.quantityRequested`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Quantity</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              min={1} 
                              {...field} 
                              onChange={e => field.onChange(parseFloat(e.target.value))} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name={`items.${index}.observationOut`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Observations (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="Condition of item, serial number, etc." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4">
            <Link href="/loans">
              <Button type="button" variant="outline">Cancel</Button>
            </Link>
            <Button type="submit" size="lg" className="px-8 shadow-lg" disabled={createLoan.isPending}>
              {createLoan.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Loan
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
