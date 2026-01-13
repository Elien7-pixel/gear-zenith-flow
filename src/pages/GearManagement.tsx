import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAllGear, useCreateGear, useUpdateGear } from '@/hooks/useGear';
import { Gear, GearCategory, GEAR_CATEGORIES } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Loader2, Plus, Pencil, Archive, Package } from 'lucide-react';
import { toast } from 'sonner';

interface GearFormData {
  name: string;
  category: GearCategory;
  half_day_price: string;
  full_day_price: string;
  is_bundle: boolean;
  bundle_contents: string;
}

const emptyForm: GearFormData = {
  name: '',
  category: 'cameras',
  half_day_price: '',
  full_day_price: '',
  is_bundle: false,
  bundle_contents: '',
};

export default function GearManagement() {
  const { user, role } = useAuth();
  const { data: gear = [], isLoading } = useAllGear();
  const createGear = useCreateGear();
  const updateGear = useUpdateGear();
  
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingGear, setEditingGear] = useState<Gear | null>(null);
  const [archiveGear, setArchiveGear] = useState<Gear | null>(null);
  const [formData, setFormData] = useState<GearFormData>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!user || role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  const categoryLabels = GEAR_CATEGORIES.reduce((acc, cat) => {
    acc[cat.value] = cat.label;
    return acc;
  }, {} as Record<string, string>);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Required';
    if (!formData.category) newErrors.category = 'Required';
    
    const halfDayPrice = parseFloat(formData.half_day_price);
    const fullDayPrice = parseFloat(formData.full_day_price);
    
    if (isNaN(halfDayPrice) || halfDayPrice < 0) {
      newErrors.half_day_price = 'Must be a valid positive number';
    }
    if (isNaN(fullDayPrice) || fullDayPrice < 0) {
      newErrors.full_day_price = 'Must be a valid positive number';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleOpenAdd = () => {
    setFormData(emptyForm);
    setErrors({});
    setShowAddDialog(true);
  };

  const handleOpenEdit = (item: Gear) => {
    setFormData({
      name: item.name,
      category: item.category,
      half_day_price: item.half_day_price.toString(),
      full_day_price: item.full_day_price.toString(),
      is_bundle: item.is_bundle,
      bundle_contents: item.bundle_contents || '',
    });
    setErrors({});
    setEditingGear(item);
  };

  const handleSave = async () => {
    if (!validate()) return;

    const data = {
      name: formData.name.trim(),
      category: formData.category,
      half_day_price: parseFloat(formData.half_day_price),
      full_day_price: parseFloat(formData.full_day_price),
      is_bundle: formData.is_bundle,
      bundle_contents: formData.is_bundle ? formData.bundle_contents.trim() : null,
      is_active: true,
    };

    try {
      if (editingGear) {
        await updateGear.mutateAsync({ id: editingGear.id, ...data });
        toast.success('Gear updated successfully!');
        setEditingGear(null);
      } else {
        await createGear.mutateAsync(data);
        toast.success('Gear added successfully!');
        setShowAddDialog(false);
      }
      setFormData(emptyForm);
    } catch (error) {
      toast.error('Failed to save gear');
    }
  };

  const handleArchive = async () => {
    if (!archiveGear) return;
    
    try {
      await updateGear.mutateAsync({ id: archiveGear.id, is_active: false });
      toast.success('Gear archived successfully! Past bookings remain intact.');
      setArchiveGear(null);
    } catch (error) {
      toast.error('Failed to archive gear');
    }
  };

  const handleRestore = async (item: Gear) => {
    try {
      await updateGear.mutateAsync({ id: item.id, is_active: true });
      toast.success('Gear restored successfully!');
    } catch (error) {
      toast.error('Failed to restore gear');
    }
  };

  const activeGear = gear.filter(g => g.is_active);
  const archivedGear = gear.filter(g => !g.is_active);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Gear Management</h1>
            <p className="text-muted-foreground">Add, edit, and manage gear inventory</p>
          </div>
          <Button onClick={handleOpenAdd}>
            <Plus className="h-4 w-4 mr-2" />
            Add New Gear
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <>
            {/* Active gear table */}
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Half-Day Price</TableHead>
                      <TableHead className="text-right">Full-Day Price</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeGear.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                          No active gear. Add some to get started.
                        </TableCell>
                      </TableRow>
                    ) : (
                      activeGear.map(item => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              {item.name}
                              {item.is_bundle && (
                                <Badge variant="outline" className="text-xs">
                                  <Package className="h-3 w-3 mr-1" />
                                  Bundle
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{categoryLabels[item.category] || item.category}</TableCell>
                          <TableCell className="text-right">R{item.half_day_price.toFixed(2)}</TableCell>
                          <TableCell className="text-right">R{item.full_day_price.toFixed(2)}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenEdit(item)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setArchiveGear(item)}
                              >
                                <Archive className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Archived gear section */}
            {archivedGear.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-muted-foreground">Archived Gear</h2>
                <Card className="border-dashed">
                  <CardContent className="p-0">
                    <Table>
                      <TableBody>
                        {archivedGear.map(item => (
                          <TableRow key={item.id} className="opacity-60">
                            <TableCell className="font-medium">{item.name}</TableCell>
                            <TableCell>{categoryLabels[item.category]}</TableCell>
                            <TableCell className="text-right">R{item.half_day_price.toFixed(2)}</TableCell>
                            <TableCell className="text-right">R{item.full_day_price.toFixed(2)}</TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleRestore(item)}
                              >
                                Restore
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </div>
            )}
          </>
        )}

        {/* Add/Edit Dialog */}
        <Dialog open={showAddDialog || !!editingGear} onOpenChange={(open) => {
          if (!open) {
            setShowAddDialog(false);
            setEditingGear(null);
            setFormData(emptyForm);
            setErrors({});
          }
        }}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>{editingGear ? 'Edit Gear' : 'Add New Gear'}</DialogTitle>
              <DialogDescription>
                {editingGear ? 'Update gear details below.' : 'Fill in the gear details below.'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Gear name"
                  className={errors.name ? 'border-destructive' : ''}
                />
                {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
              </div>

              <div className="space-y-2">
                <Label>Category *</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value) => setFormData({ ...formData, category: value as GearCategory })}
                >
                  <SelectTrigger className={errors.category ? 'border-destructive' : ''}>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {GEAR_CATEGORIES.filter(c => c.value !== 'all').map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.category && <p className="text-sm text-destructive">{errors.category}</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Half-Day Price (R) *</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.half_day_price}
                    onChange={(e) => setFormData({ ...formData, half_day_price: e.target.value })}
                    placeholder="0.00"
                    className={errors.half_day_price ? 'border-destructive' : ''}
                  />
                  {errors.half_day_price && <p className="text-sm text-destructive">{errors.half_day_price}</p>}
                </div>
                <div className="space-y-2">
                  <Label>Full-Day Price (R) *</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.full_day_price}
                    onChange={(e) => setFormData({ ...formData, full_day_price: e.target.value })}
                    placeholder="0.00"
                    className={errors.full_day_price ? 'border-destructive' : ''}
                  />
                  {errors.full_day_price && <p className="text-sm text-destructive">{errors.full_day_price}</p>}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Switch
                  id="is_bundle"
                  checked={formData.is_bundle}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_bundle: checked })}
                />
                <Label htmlFor="is_bundle" className="cursor-pointer">This is a bundle</Label>
              </div>

              {formData.is_bundle && (
                <div className="space-y-2">
                  <Label>Bundle Contents</Label>
                  <Input
                    value={formData.bundle_contents}
                    onChange={(e) => setFormData({ ...formData, bundle_contents: e.target.value })}
                    placeholder="e.g., Camera + Lens + Battery"
                  />
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setShowAddDialog(false);
                setEditingGear(null);
                setFormData(emptyForm);
                setErrors({});
              }}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={createGear.isPending || updateGear.isPending}>
                {(createGear.isPending || updateGear.isPending) && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {editingGear ? 'Save Changes' : 'Add Gear'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Archive Confirmation */}
        <AlertDialog open={!!archiveGear} onOpenChange={(open) => !open && setArchiveGear(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive Gear</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to archive "{archiveGear?.name}"? 
                It will no longer be available for new bookings, but past bookings will remain intact.
                You can restore it later if needed.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleArchive}>Archive</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}
