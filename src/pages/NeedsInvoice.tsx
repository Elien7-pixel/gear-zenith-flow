import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useNeedsInvoice, useMarkInvoiced } from '@/hooks/useNeedsInvoice';
import { useBookingDetailsModal } from '@/components/booking/BookingDetailsModalProvider';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, FileText, CheckCircle, Calendar, User, Briefcase, RefreshCw, Clock, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

export default function NeedsInvoice() {
  const { user, role, loading: authLoading } = useAuth();
  const { data: bookings, isLoading, refetch } = useNeedsInvoice();
  const markInvoiced = useMarkInvoiced();
  const { openBookingDetails } = useBookingDetailsModal();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;
  if (role !== 'admin') return <Navigate to="/dashboard" replace />;

  const formatCurrency = (value: number | null) => {
    if (value === null) return '—';
    return `R ${value.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}`;
  };

  const getStatusBadge = (status: string, invoiceEmailSent: boolean) => {
    if (status === 'needs_confirmation') {
      return <Badge variant="pending">Awaiting Date</Badge>;
    }
    if (!invoiceEmailSent) {
      return <Badge variant="destructive">Email Pending</Badge>;
    }
    return <Badge variant="pending">Needs Invoice</Badge>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Needs Invoice</h1>
            <p className="text-muted-foreground mt-1">
              Approved bookings awaiting invoicing
            </p>
          </div>
          <Button variant="outline" onClick={() => refetch()} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <div className="space-y-3">
                    <div className="h-5 w-40 skeleton-shimmer rounded" />
                    <div className="h-4 w-32 skeleton-shimmer rounded" />
                    <div className="h-4 w-24 skeleton-shimmer rounded" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : bookings && bookings.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bookings.map((booking) => (
              <Card 
                key={booking.id} 
                className="card-hover cursor-pointer"
                onClick={() => openBookingDetails(booking.id)}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-foreground">{booking.shoot_name}</h3>
                      <p className="text-sm text-muted-foreground">{booking.client}</p>
                    </div>
                    {getStatusBadge(booking.status, !!booking.invoice_email_sent_at)}
                  </div>

                  <div className="space-y-2 text-sm mb-4">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Briefcase className="h-4 w-4" />
                      <span>Job Bag: {booking.track_number}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>
                        {booking.shoot_date 
                          ? format(new Date(booking.shoot_date), 'dd MMM yyyy')
                          : 'Date: To be confirmed'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>{booking.shoot_duration === 'full_day' ? 'Full Day' : 'Half Day'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <User className="h-4 w-4" />
                      <span>AM: {booking.account_manager_name} · CC: {booking.creator_name}</span>
                    </div>
                    
                    {/* Pricing breakdown */}
                    <div className="pt-2 border-t border-border space-y-1">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Subtotal (ex VAT):</span>
                        <span>{formatCurrency(booking.total_ex_vat)}</span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>VAT (15%):</span>
                        <span>{formatCurrency(booking.vat_amount)}</span>
                      </div>
                      <div className="flex justify-between font-medium text-foreground">
                        <span className="flex items-center gap-1">
                          <FileText className="h-4 w-4" />
                          Total (inc VAT):
                        </span>
                        <span>{formatCurrency(booking.total_inc_vat)}</span>
                      </div>
                    </div>

                    {/* Email status */}
                    {booking.invoice_email_error && (
                      <div className="flex items-center gap-2 text-destructive text-xs pt-2">
                        <AlertCircle className="h-3 w-3" />
                        <span>Email failed: {booking.invoice_email_error}</span>
                      </div>
                    )}
                  </div>

                  <Button
                    size="sm"
                    className="w-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      markInvoiced.mutate(booking.id);
                    }}
                    disabled={markInvoiced.isPending}
                  >
                    {markInvoiced.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <CheckCircle className="h-4 w-4 mr-2" />
                    )}
                    Mark as Invoiced
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <CheckCircle className="h-12 w-12 text-status-approved mx-auto mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">All caught up!</h3>
              <p className="text-muted-foreground">No bookings need invoicing right now.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
