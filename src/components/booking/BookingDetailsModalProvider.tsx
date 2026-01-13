import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { BookingDetailsDialog } from '@/components/booking/BookingDetailsDialog';

export type BookingDetailsContextMode = 'default' | 'calendar';

interface BookingDetailsModalState {
  bookingId: string | null;
  open: boolean;
  mode: BookingDetailsContextMode;
}

interface BookingDetailsModalContextValue {
  state: BookingDetailsModalState;
  openBookingDetails: (bookingId: string, opts?: { mode?: BookingDetailsContextMode }) => void;
  closeBookingDetails: () => void;
}

const BookingDetailsModalContext = createContext<BookingDetailsModalContextValue | null>(null);

export function BookingDetailsModalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BookingDetailsModalState>({
    bookingId: null,
    open: false,
    mode: 'default',
  });

  const openBookingDetails = useCallback(
    (bookingId: string, opts?: { mode?: BookingDetailsContextMode }) => {
      setState({
        bookingId,
        open: true,
        mode: opts?.mode ?? 'default',
      });
    },
    []
  );

  const closeBookingDetails = useCallback(() => {
    setState((s) => ({ ...s, open: false, bookingId: null }));
  }, []);

  const value = useMemo(
    () => ({ state, openBookingDetails, closeBookingDetails }),
    [state, openBookingDetails, closeBookingDetails]
  );

  return (
    <BookingDetailsModalContext.Provider value={value}>
      {children}
      <BookingDetailsDialog
        bookingId={state.bookingId}
        open={state.open}
        onOpenChange={(open) => {
          if (!open) closeBookingDetails();
        }}
        context={state.mode}
      />
    </BookingDetailsModalContext.Provider>
  );
}

export function useBookingDetailsModal(): BookingDetailsModalContextValue {
  const ctx = useContext(BookingDetailsModalContext);
  if (!ctx) {
    throw new Error('useBookingDetailsModal must be used within BookingDetailsModalProvider');
  }
  return ctx;
}
