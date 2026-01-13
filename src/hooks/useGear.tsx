import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Gear, GearCategory } from '@/types/database';

export function useGear(category?: GearCategory | 'all') {
  return useQuery({
    queryKey: ['gear', category],
    queryFn: async () => {
      let query = supabase
        .from('gear')
        .select('*')
        .eq('is_active', true)
        .order('category')
        .order('name');

      if (category && category !== 'all') {
        query = query.eq('category', category);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as Gear[];
    },
  });
}

export function useAllGear() {
  return useQuery({
    queryKey: ['gear', 'all-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('gear')
        .select('*')
        .order('category')
        .order('name');
      if (error) throw error;
      return data as Gear[];
    },
  });
}

export function useCreateGear() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (gear: Omit<Gear, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase
        .from('gear')
        .insert(gear)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gear'] });
    },
  });
}

export function useUpdateGear() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...gear }: Partial<Gear> & { id: string }) => {
      const { data, error } = await supabase
        .from('gear')
        .update(gear)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gear'] });
    },
  });
}
