import { useState } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useGear } from '@/hooks/useGear';
import { Gear, GearCategory, GearSelection, DurationType, GEAR_CATEGORIES } from '@/types/database';
import { Skeleton } from '@/components/ui/skeleton';
import { Package } from 'lucide-react';

interface GearSelectorProps {
  defaultDuration: DurationType;
  selections: GearSelection[];
  onSelectionsChange: (selections: GearSelection[]) => void;
  showPrices?: boolean;
}

export function GearSelector({ 
  defaultDuration, 
  selections, 
  onSelectionsChange,
  showPrices = false 
}: GearSelectorProps) {
  const [activeCategory, setActiveCategory] = useState<GearCategory | 'all'>('all');
  const { data: gear = [], isLoading } = useGear(activeCategory);

  const isSelected = (gearItem: Gear) => {
    return selections.some(s => s.gear.id === gearItem.id);
  };

  const getSelection = (gearItem: Gear) => {
    return selections.find(s => s.gear.id === gearItem.id);
  };

  const toggleGear = (gearItem: Gear) => {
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
          
          return (
            <Card
              key={item.id}
              className={`transition-all cursor-pointer ${
                selected ? 'ring-2 ring-primary bg-secondary/30' : 'hover:bg-secondary/20'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={selected}
                    onCheckedChange={() => toggleGear(item)}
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
                    
                    <div className="text-xs text-muted-foreground mt-1">
                      {getCategoryLabel(item.category)}
                    </div>

                    {selected && (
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
