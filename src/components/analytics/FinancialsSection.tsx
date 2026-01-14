import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DollarSign, TrendingUp, Calendar } from 'lucide-react';
import { MonthlyFinancials, OverallFinancials } from '@/hooks/useFinancialAnalytics';

interface FinancialsSectionProps {
  monthly: MonthlyFinancials[] | undefined;
  overall: OverallFinancials | undefined;
  isLoading?: boolean;
}

const formatCurrency = (value: number | null) => {
  if (value === null) return '—';
  return `R ${value.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}`;
};

export function FinancialsSection({ monthly, overall, isLoading }: FinancialsSectionProps) {
  const [selectedMonth, setSelectedMonth] = useState<MonthlyFinancials | null>(null);

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-primary" />
            Financial Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="p-4 rounded-lg bg-secondary/30">
                <div className="h-4 w-24 skeleton-shimmer rounded mb-2" />
                <div className="h-7 w-32 skeleton-shimmer rounded" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const displayData = selectedMonth || (overall ? {
    booking_count: overall.totalBookings,
    revenue_ex_vat: overall.totalRevenueExVat,
    revenue_inc_vat: overall.totalRevenueIncVat,
    avg_booking_value: overall.avgBookingValue,
    monthLabel: 'All Time',
  } : null);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <DollarSign className="h-5 w-5 text-primary" />
          Financial Overview
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="overall">
          <TabsList className="mb-4">
            <TabsTrigger value="overall">Overall</TabsTrigger>
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
          </TabsList>

          <TabsContent value="overall" className="space-y-4">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-secondary/30">
                <p className="text-sm text-muted-foreground">Total Revenue (ex VAT)</p>
                <p className="text-2xl font-bold text-foreground">
                  {formatCurrency(overall?.totalRevenueExVat ?? null)}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/30">
                <p className="text-sm text-muted-foreground">Total Revenue (inc VAT)</p>
                <p className="text-2xl font-bold text-foreground">
                  {formatCurrency(overall?.totalRevenueIncVat ?? null)}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/30">
                <p className="text-sm text-muted-foreground">Avg Booking Value</p>
                <p className="text-2xl font-bold text-foreground">
                  {formatCurrency(overall?.avgBookingValue ?? null)}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/30">
                <p className="text-sm text-muted-foreground">Approved Bookings</p>
                <p className="text-2xl font-bold text-foreground">
                  {overall?.totalBookings ?? '—'}
                </p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="monthly" className="space-y-4">
            {/* Selected Month Stats */}
            {selectedMonth && (
              <div className="p-4 rounded-lg bg-primary/10 border border-primary/30 mb-4">
                <div className="flex items-center gap-2 mb-3">
                  <Calendar className="h-4 w-4 text-primary" />
                  <span className="font-medium">{selectedMonth.monthLabel}</span>
                  <button
                    onClick={() => setSelectedMonth(null)}
                    className="text-xs text-muted-foreground hover:text-foreground ml-auto"
                  >
                    Clear
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Revenue (ex VAT)</p>
                    <p className="font-semibold">{formatCurrency(selectedMonth.revenue_ex_vat)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Revenue (inc VAT)</p>
                    <p className="font-semibold">{formatCurrency(selectedMonth.revenue_inc_vat)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Avg Value</p>
                    <p className="font-semibold">{formatCurrency(selectedMonth.avg_booking_value)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Bookings</p>
                    <p className="font-semibold">{selectedMonth.booking_count}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Monthly Table */}
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/30">
                    <TableHead>Month</TableHead>
                    <TableHead className="text-right">Bookings</TableHead>
                    <TableHead className="text-right">Revenue (ex VAT)</TableHead>
                    <TableHead className="text-right hidden sm:table-cell">Revenue (inc VAT)</TableHead>
                    <TableHead className="text-right hidden md:table-cell">Avg Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {monthly?.slice(0, 12).map((m) => (
                    <TableRow 
                      key={m.month}
                      className={`cursor-pointer hover:bg-secondary/30 ${selectedMonth?.month === m.month ? 'bg-primary/10' : ''}`}
                      onClick={() => setSelectedMonth(m)}
                    >
                      <TableCell className="font-medium">{m.monthLabel}</TableCell>
                      <TableCell className="text-right">{m.booking_count}</TableCell>
                      <TableCell className="text-right">{formatCurrency(m.revenue_ex_vat)}</TableCell>
                      <TableCell className="text-right hidden sm:table-cell">{formatCurrency(m.revenue_inc_vat)}</TableCell>
                      <TableCell className="text-right hidden md:table-cell">{formatCurrency(m.avg_booking_value)}</TableCell>
                    </TableRow>
                  ))}
                  {(!monthly || monthly.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        No financial data available
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
