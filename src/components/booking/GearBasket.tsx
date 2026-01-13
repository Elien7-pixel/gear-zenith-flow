import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GearSelection } from '@/types/database';
import { ShoppingCart, X, Package } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface GearBasketProps {
  selections: GearSelection[];
  onRemove: (gearId: string) => void;
  onSubmit: () => void;
  isSubmitting?: boolean;
  submitLabel?: string;
  hidePricing?: boolean;
}

export function GearBasket({ selections, onRemove, onSubmit, isSubmitting, submitLabel = 'Book Gear', hidePricing }: GearBasketProps) {
  const itemCount = selections.length;

  return (
    <Card className="sticky top-24">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <ShoppingCart className="h-5 w-5" />
          Gear Basket
          {itemCount > 0 && (
            <Badge variant="secondary">{itemCount}</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {selections.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No gear selected yet
          </p>
        ) : (
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {selections.map(selection => (
              <div
                key={selection.gear.id}
                className="flex items-center justify-between p-2 rounded-md bg-secondary/50"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-medium truncate">{selection.gear.name}</span>
                    {selection.gear.is_bundle && (
                      <Package className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {selection.duration === 'full_day' ? 'Full Day' : 'Half Day'}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 flex-shrink-0"
                  onClick={() => onRemove(selection.gear.id)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}

        <Button
          className="w-full mt-4"
          onClick={onSubmit}
          disabled={selections.length === 0 || isSubmitting}
        >
          {isSubmitting ? 'Saving...' : submitLabel}
        </Button>
      </CardContent>
    </Card>
  );
}
