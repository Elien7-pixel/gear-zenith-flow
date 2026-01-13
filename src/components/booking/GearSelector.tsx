import { useState, useEffect, useRef } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useGear } from '@/hooks/useGear';
import { useBlockedGear } from '@/hooks/useBlockedGear';
import { Gear, GearCategory, GearSelection, DurationType, GEAR_CATEGORIES } from '@/types/database';
import { Skeleton } from '@/components/ui/skeleton';
import { Package, AlertTriangle, Calendar } from 'lucide-react';
import { toast } from 'sonner';

interface GearSelectorProps {
  defaultDuration: DurationType;
  selections: GearSelection[];
  onSelectionsChange: (selections: GearSelection[]) => void;
  showPrices?: boolean;
  shootDate?: Date | null;
}

export function GearSelector({ 
  defaultDuration, 
  selections, 
  onSelectionsChange,
  showPrices = false,
  shootDate = null
}: GearSelectorProps) {
  const [activeCategory, setActiveCategory] = useState<GearCategory | 'all'>('all');
  const { data: gear = [], isLoading } = useGear(activeCategory);
  const { data: blockedGearIds = new Set<string>(), isLoading: isLoadingBlocked } = useBlockedGear(shootDate);
  const prevDateRef = useRef<Date | null>(null);

  const isSelected = (gearItem: Gear) => {
    return selections.some(s => s.gear.id === gearItem.id);
  };

  const getSelection = (gearItem: Gear) => {
    return selections.find(s => s.gear.id === gearItem.id);
  };

  const isBlocked = (gearItem: Gear) => {
    return blockedGearIds.has(gearItem.id);
  };

  // Auto-remove blocked items when date changes
  useEffect(() => {
    if (!shootDate || blockedGearIds.size === 0) return;
    
    // Only run if date actually changed
    const prevDate = prevDateRef.current;
    if (prevDate && prevDate.getTime() === shootDate.getTime()) return;
    prevDateRef.current = shootDate;

    const conflictingSelections = selections.filter(s => blockedGearIds.has(s.gear.id));
    if (conflictingSelections.length > 0) {
      const removedNames = conflictingSelections.map(s => s.gear.name).join(', ');
      const newSelections = selections.filter(s => !blockedGearIds.has(s.gear.id));
      onSelectionsChange(newSelections);
      toast.warning(`Removed unavailable gear: ${removedNames}`, {
        description: 'Already booked on this date',
      });
    }
  }, [shootDate, blockedGearIds, selections, onSelectionsChange]);

  const toggleGear = (gearItem: Gear) => {
    // Don't allow toggling blocked gear
    if (isBlocked(gearItem)) return;
    
    if (isSelected(gearItem)) {
      onSelectionsChange(selections.filter(s => s.gear.id !== gearItem.id));
    } else {
      onSelectionsChange([...selections, { gear: gearItem, duration: defaultDuration }]);
    }
  };

  const updateDuration = (gearItem: Gear, duration: DurationType) => {
    onSelectionsChange(
      selections.map(s => 
        s.gear.id === gearItem.id ? { ...s, duration } : s
      )
    );
  };

  const getCategoryLabel = (category: string) => {
    return GEAR_CATEGORIES.find(c => c.value === category)?.label || category;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Show banner when no date is selected */}
      {!shootDate && (
        <Alert>
          <Calendar className="h-4 w-4" />
          <AlertDescription>
            Select a shoot date to check gear availability.
          </AlertDescription>
        </Alert>
      )}

      {/* Show loading state for blocked gear check */}
      {shootDate && isLoadingBlocked && (
        <Alert>
          <AlertDescription className="flex items-center gap-2">
            <Skeleton className="h-4 w-4 rounded-full" />
            Checking gear availability...
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={activeCategory} onValueChange={(v) => setActiveCategory(v as GearCategory | 'all')}>
        <TabsList className="w-full flex-wrap h-auto gap-1 p-1">
          {GEAR_CATEGORIES.map(cat => (
            <TabsTrigger key={cat.value} value={cat.value} className="text-xs">
              {cat.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {gear.map(item => {
          const selected = isSelected(item);
          const selection = getSelection(item);
          const blocked = shootDate ? isBlocked(item) : false;
          
          return (
            <Card
              key={item.id}
              className={`transition-all ${
                blocked 
                  ? 'opacity-50 cursor-not-allowed bg-muted' 
                  : selected 
                    ? 'ring-2 ring-primary bg-secondary/30 cursor-pointer' 
                    : 'hover:bg-secondary/20 cursor-pointer'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={selected}
                    onCheckedChange={() => toggleGear(item)}
                    disabled={blocked}
                    className="mt-1"
                  />
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">{item.name}</span>
                      {item.is_bundle && (
                        <Badge variant="secondary" className="text-xs">
                          <Package className="h-3 w-3 mr-1" />
                          Bundle
                        </Badge>
                      )}
                    </div>
                    
                    {item.bundle_contents && (
                      <p className="text-xs text-muted-foreground mt-1">{item.bundle_contents}</p>
                    )}
                    
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-muted-foreground">
                        {getCategoryLabel(item.category)}
                      </span>
                      {blocked && (
                        <Badge variant="destructive" className="text-xs">
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Unavailable
                        </Badge>
                      )}
                    </div>

                    {blocked && (
                      <p className="text-xs text-destructive mt-1">
                        Already booked on this date
                      </p>
                    )}

                    {selected && !blocked && (
                      <div className="mt-3">
                        <RadioGroup
                          value={selection?.duration || defaultDuration}
                          onValueChange={(v) => updateDuration(item, v as DurationType)}
                          className="flex gap-4"
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="half_day" id={`${item.id}-half`} />
                            <Label htmlFor={`${item.id}-half`} className="text-xs cursor-pointer">
                              Half Day {showPrices && `(R${item.half_day_price.toFixed(2)})`}
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="full_day" id={`${item.id}-full`} />
                            <Label htmlFor={`${item.id}-full`} className="text-xs cursor-pointer">
                              Full Day {showPrices && `(R${item.full_day_price.toFixed(2)})`}
                            </Label>
                          </div>
                        </RadioGroup>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {gear.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No gear available in this category.
        </div>
      )}
    </div>
  );
}
