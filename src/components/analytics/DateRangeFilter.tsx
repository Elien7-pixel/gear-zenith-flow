import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar } from 'lucide-react';
import { subDays, startOfDay, endOfDay } from 'date-fns';

export type DateRangePreset = 'last7' | 'last30' | 'last90' | 'allTime';

interface DateRangeFilterProps {
  value: DateRangePreset;
  onChange: (preset: DateRangePreset, range: { start: Date; end: Date } | undefined) => void;
}

export function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  const handleChange = (preset: DateRangePreset) => {
    const now = new Date();
    let range: { start: Date; end: Date } | undefined;

    switch (preset) {
      case 'last7':
        range = { start: startOfDay(subDays(now, 7)), end: endOfDay(now) };
        break;
      case 'last30':
        range = { start: startOfDay(subDays(now, 30)), end: endOfDay(now) };
        break;
      case 'last90':
        range = { start: startOfDay(subDays(now, 90)), end: endOfDay(now) };
        break;
      case 'allTime':
        range = undefined;
        break;
    }

    onChange(preset, range);
  };

  return (
    <div className="flex items-center gap-2">
      <Calendar className="h-4 w-4 text-muted-foreground" />
      <Select value={value} onValueChange={(v) => handleChange(v as DateRangePreset)}>
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="Select range" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="last7">Last 7 Days</SelectItem>
          <SelectItem value="last30">Last 30 Days</SelectItem>
          <SelectItem value="last90">Last 90 Days</SelectItem>
          <SelectItem value="allTime">All Time</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
