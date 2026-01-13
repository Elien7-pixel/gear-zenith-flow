import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { LogOut, Mountain, Menu } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Badge } from '@/components/ui/badge';
import { useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from '@/components/ui/sheet';

interface NavItem {
  label: string;
  href: string;
}

interface TopNavProps {
  items: NavItem[];
}

const getRoleBadgeVariant = (role: string | null) => {
  switch (role) {
    case 'admin': return 'confirmed';
    case 'account_manager': return 'approved';
    case 'content_creator': return 'pending';
    default: return 'secondary';
  }
};

const getRoleLabel = (role: string | null) => {
  switch (role) {
    case 'admin': return 'Admin';
    case 'account_manager': return 'AM';
    case 'content_creator': return 'CC';
    default: return 'User';
  }
};

export function TopNav({ items }: TopNavProps) {
  const location = useLocation();
  const { signOut, user, role } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3 group">
          <div className="p-2 rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors">
            <Mountain className="h-5 w-5 text-primary" />
          </div>
          <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
            Valhalla
          </span>
        </Link>
        
        {/* Desktop Navigation - Center */}
        <nav className="hidden lg:flex items-center gap-1 absolute left-1/2 -translate-x-1/2">
          {items.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  'relative px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200',
                  isActive
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                )}
              >
                {item.label}
                {isActive && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Section */}
        <div className="flex items-center gap-3">
          <NotificationBell />
          
          <div className="hidden sm:flex items-center gap-2">
            <Badge variant={getRoleBadgeVariant(role)} className="text-xs">
              {getRoleLabel(role)}
            </Badge>
            <span className="text-sm text-muted-foreground max-w-[150px] truncate">
              {user?.email}
            </span>
          </div>
          
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={signOut}
            className="hidden sm:flex text-muted-foreground hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
          </Button>

          {/* Mobile Menu */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild className="lg:hidden">
              <Button variant="ghost" size="icon">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 bg-card border-border">
              <div className="flex flex-col gap-6 mt-8">
                {/* User info */}
                <div className="flex items-center gap-3 pb-4 border-b border-border">
                  <div className="flex-1">
                    <p className="text-sm font-medium truncate">{user?.email}</p>
                    <Badge variant={getRoleBadgeVariant(role)} className="text-xs mt-1">
                      {getRoleLabel(role)}
                    </Badge>
                  </div>
                </div>

                {/* Navigation links */}
                <nav className="flex flex-col gap-2">
                  {items.map((item) => {
                    const isActive = location.pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          'px-4 py-3 text-sm font-medium rounded-lg transition-all',
                          isActive
                            ? 'bg-primary/10 text-primary'
                            : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                        )}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>

                {/* Sign out */}
                <Button 
                  variant="outline" 
                  onClick={() => { signOut(); setMobileOpen(false); }}
                  className="mt-auto"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
