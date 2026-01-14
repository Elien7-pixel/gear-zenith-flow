import { ReactNode } from 'react';
import { TopNav } from './TopNav';
import { useAuth } from '@/hooks/useAuth';

interface DashboardLayoutProps {
  children: ReactNode;
}

const contentCreatorNav = [
  { label: 'Home', href: '/' },
  { label: 'Book Gear', href: '/book' },
  { label: 'Needs Date', href: '/needs-confirmation' },
  { label: 'Approved Bookings', href: '/past-bookings' },
  { label: 'Calendar', href: '/calendar' },
];

const accountManagerNav = [
  { label: 'Home', href: '/' },
  { label: 'Pending Approvals', href: '/approvals' },
  { label: 'Needs Date', href: '/needs-confirmation' },
  { label: 'Approved Bookings', href: '/past-bookings' },
  { label: 'Calendar', href: '/calendar' },
  { label: 'Analytics', href: '/analytics' },
];

const adminNav = [
  { label: 'Home', href: '/' },
  { label: 'All Bookings', href: '/all-bookings' },
  { label: 'Pending Approvals', href: '/approvals' },
  { label: 'Needs Date', href: '/needs-confirmation' },
  { label: 'Approved Bookings', href: '/past-bookings' },
  { label: 'Calendar', href: '/calendar' },
  // These will go into "More" dropdown
  { label: 'Analytics', href: '/analytics' },
  { label: 'Needs Invoice', href: '/needs-invoice' },
  { label: 'Gear Management', href: '/gear' },
  { label: 'Users', href: '/users' },
  { label: 'Role Debug', href: '/role-debug' },
];

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { role } = useAuth();

  const getNavItems = () => {
    switch (role) {
      case 'account_manager':
        return accountManagerNav;
      case 'admin':
        return adminNav;
      default:
        return contentCreatorNav;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <TopNav items={getNavItems()} />
      <main className="container py-8">{children}</main>
    </div>
  );
}
