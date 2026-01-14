import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Package, Search, X, Calendar, TrendingUp } from 'lucide-react';
import { GearUsageStats, useGearSearch } from '@/hooks/useGearAnalytics';
import { format } from 'date-fns';

interface GearUtilizationProps {
  data: GearUsageStats[];
  isLoading?: boolean;
}

export function GearUtilization({ data, isLoading }: GearUtilizationProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGear, setSelectedGear] = useState<GearUsageStats | null>(null);
  const { data: searchResults } = useGearSearch(searchTerm);

  const top5 = data.slice(0, 5);

  const handleSelectGear = (gearId: string) => {
    const gear = data.find(g => g.gear_id === gearId);
    if (gear) {
      setSelectedGear(gear);
      setSearchTerm('');
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            Gear Utilization
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30">
                <div className="w-10 h-10 rounded-lg skeleton-shimmer" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-32 skeleton-shimmer rounded" />
                  <div className="h-3 w-20 skeleton-shimmer rounded" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Package className="h-5 w-5 text-primary" />
          Gear Utilization
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search gear..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
          {searchTerm && searchResults && searchResults.length > 0 && (
            <div className="absolute z-10 w-full mt-1 bg-popover border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
              {searchResults.map((gear) => (
                <button
                  key={gear.id}
                  onClick={() => handleSelectGear(gear.id)}
                  className="w-full px-4 py-2 text-left hover:bg-secondary/50 flex items-center gap-2"
                >
                  <span className="truncate">{gear.name}</span>
                  {gear.is_bundle && (
                    <Badge variant="secondary" className="text-xs">Bundle</Badge>
                  )}
                </button>
              ))}
            </div>
          )}
          {searchTerm && searchResults?.length === 0 && (
            <div className="absolute z-10 w-full mt-1 bg-popover border border-border rounded-lg shadow-lg p-4 text-center text-muted-foreground">
              No gear found
            </div>
          )}
        </div>

        {/* Selected Gear Detail */}
        {selectedGear && (
          <Card className="bg-secondary/30 border-primary/30">
            <CardContent className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h4 className="font-semibold text-foreground flex items-center gap-2">
                    {selectedGear.gear_name}
                    {selectedGear.is_bundle && (
                      <Badge variant="secondary" className="text-xs">Bundle</Badge>
                    )}
                  </h4>
                </div>
                <button
                  onClick={() => setSelectedGear(null)}
                  className="p-1 hover:bg-secondary rounded"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span className="text-muted-foreground">Total Uses:</span>
                  <span className="font-medium">{selectedGear.usage_count}</span>
                </div>
                {selectedGear.last_used_date && (
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Last Used:</span>
                    <span className="font-medium">
                      {format(new Date(selectedGear.last_used_date), 'dd MMM yyyy')}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex gap-2 mt-3 flex-wrap">
                <Badge variant="approved">{selectedGear.approved_usage} approved</Badge>
                <Badge variant="pending">{selectedGear.pending_usage} pending</Badge>
                <Badge variant="needsDate">{selectedGear.needs_date_usage} needs date</Badge>
                <Badge variant="destructive">{selectedGear.declined_usage} declined</Badge>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Top 5 */}
        <div>
          <h4 className="text-sm font-medium text-muted-foreground mb-3">Top 5 Most Used</h4>
          {top5.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No gear usage data</p>
            </div>
          ) : (
            <div className="space-y-2">
              {top5.map((gear, index) => (
                <button
                  key={gear.gear_id}
                  onClick={() => setSelectedGear(gear)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center text-sm font-semibold text-primary">
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate flex items-center gap-2">
                      {gear.gear_name}
                      {gear.is_bundle && (
                        <Badge variant="secondary" className="text-xs">Bundle</Badge>
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {gear.usage_count} uses
                      {gear.last_used_date && (
                        <span> · Last: {format(new Date(gear.last_used_date), 'dd MMM')}</span>
                      )}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
