import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { LogOut, Mountain, Menu, MoreHorizontal, ChevronDown } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Badge } from '@/components/ui/badge';
import { useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface NavItem {
  label: string;
  href: string;
}

interface TopNavProps {
  items: NavItem[];
}

// Primary nav items (always visible in desktop)
const PRIMARY_NAV_LABELS = ['Home', 'All Bookings', 'Book Gear', 'Pending Approvals', 'Needs Date', 'Approved Bookings', 'Calendar'];
const MAX_VISIBLE_ITEMS = 6;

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

  // Split items into primary (visible) and overflow (in "More" dropdown)
  const primaryItems: NavItem[] = [];
  const overflowItems: NavItem[] = [];

  items.forEach((item) => {
    if (PRIMARY_NAV_LABELS.includes(item.label) && primaryItems.length < MAX_VISIBLE_ITEMS) {
      primaryItems.push(item);
    } else {
      overflowItems.push(item);
    }
  });

  const isActiveRoute = (href: string) => {
    if (href === '/') return location.pathname === '/' || location.pathname.startsWith('/dashboard');
    return location.pathname === href;
  };

  const NavLink = ({ item, onClick }: { item: NavItem; onClick?: () => void }) => {
    const isActive = isActiveRoute(item.href);
    return (
      <Link
        to={item.href}
        onClick={onClick}
        className={cn(
          'relative px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 whitespace-nowrap',
          isActive
            ? 'text-primary'
            : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
        )}
      >
        {item.label}
        {isActive && (
          <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-primary rounded-full" />
        )}
      </Link>
    );
  };

  // Check if any overflow item is currently active
  const isOverflowActive = overflowItems.some(item => isActiveRoute(item.href));

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center gap-4">
        {/* Logo - Left */}
        <Link to="/" className="flex items-center gap-3 group shrink-0">
          <div className="p-2 rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors">
            <Mountain className="h-5 w-5 text-primary" />
          </div>
          <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text hidden sm:inline">
            Valhalla
          </span>
        </Link>
        
        {/* Desktop Navigation - Center with flex-grow */}
        <nav className="hidden lg:flex items-center gap-1 flex-1 justify-center min-w-0">
          <div className="flex items-center gap-1 flex-nowrap">
            {primaryItems.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}
            
            {/* "More" dropdown for overflow items */}
            {overflowItems.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className={cn(
                      "px-3 py-2 h-auto text-sm font-medium gap-1",
                      isOverflowActive 
                        ? "text-primary" 
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    More
                    <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent 
                  align="center" 
                  className="w-48 bg-popover border-border z-50"
                >
                  {overflowItems.map((item) => {
                    const isActive = isActiveRoute(item.href);
                    return (
                      <DropdownMenuItem key={item.href} asChild>
                        <Link
                          to={item.href}
                          className={cn(
                            "w-full cursor-pointer",
                            isActive && "text-primary font-medium"
                          )}
                        >
                          {item.label}
                        </Link>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </nav>

        {/* Right Section */}
        <div className="flex items-center gap-3 shrink-0 ml-auto">
          <NotificationBell />
          
          <div className="hidden md:flex items-center gap-2">
            <Badge variant={getRoleBadgeVariant(role)} className="text-xs">
              {getRoleLabel(role)}
            </Badge>
            <span className="text-sm text-muted-foreground max-w-[120px] truncate">
              {user?.email}
            </span>
          </div>
          
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={signOut}
            className="hidden md:flex text-muted-foreground hover:text-foreground"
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
                    const isActive = isActiveRoute(item.href);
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
