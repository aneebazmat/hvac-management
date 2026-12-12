'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  useBrands,
  useCategories,
  useCreateBrand,
  useCreateCategory,
  useDeleteBrand,
  useDeleteCategory,
  useUpdateBrand,
  useUpdateCategory,
} from '@/hooks/use-catalog';
import {
  brandFormSchema,
  categoryFormSchema,
  type BrandFormValues,
  type CategoryFormValues,
} from '@/lib/validations/catalog';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import type { BrandRecord, CategoryRecord } from '@/types/catalog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/common/page-header';
import { DataTable, type DataTableColumn } from '@/components/common/data-table';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { FormDialog } from '@/components/common/form-dialog';

export default function BrandsCategoriesPage() {
  const { user } = useAuth();
  const canWrite = rbac.canWriteCatalog(user?.roleName);
  const [activeTab, setActiveTab] = React.useState<'brands' | 'categories'>('brands');

  // Brands state
  const [brandPage, setBrandPage] = React.useState(1);
  const [brandSearch, setBrandSearch] = React.useState('');
  const [brandSort, setBrandSort] = React.useState('brandName:asc');
  const [brandDialogOpen, setBrandDialogOpen] = React.useState(false);
  const [editingBrand, setEditingBrand] = React.useState<BrandRecord | null>(null);
  const [deleteBrandTarget, setDeleteBrandTarget] = React.useState<BrandRecord | null>(null);

  // Categories state
  const [catPage, setCatPage] = React.useState(1);
  const [catSearch, setCatSearch] = React.useState('');
  const [catSort, setCatSort] = React.useState('categoryName:asc');
  const [catDialogOpen, setCatDialogOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<CategoryRecord | null>(null);
  const [deleteCategoryTarget, setDeleteCategoryTarget] = React.useState<CategoryRecord | null>(null);

  const brandsQuery = useBrands({
    page: brandPage,
    pageSize: 20,
    search: brandSearch || undefined,
    sort: brandSort || undefined,
  });
  const categoriesQuery = useCategories({
    page: catPage,
    pageSize: 20,
    search: catSearch || undefined,
    sort: catSort || undefined,
  });

  const createBrand = useCreateBrand();
  const updateBrand = useUpdateBrand();
  const deleteBrand = useDeleteBrand();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const brandForm = useForm<BrandFormValues>({
    resolver: zodResolver(brandFormSchema),
    defaultValues: { brandName: '', isActive: true },
  });

  const catForm = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { categoryName: '', description: '', isActive: true },
  });

  const openBrandDialog = (brand: BrandRecord | null) => {
    setEditingBrand(brand);
    brandForm.reset({
      brandName: brand?.brandName ?? '',
      isActive: brand?.isActive ?? true,
    });
    setBrandDialogOpen(true);
  };

  const openCategoryDialog = (category: CategoryRecord | null) => {
    setEditingCategory(category);
    catForm.reset({
      categoryName: category?.categoryName ?? '',
      description: category?.description ?? '',
      isActive: category?.isActive ?? true,
    });
    setCatDialogOpen(true);
  };

  const onSaveBrand = async (values: BrandFormValues) => {
    try {
      if (editingBrand) {
        await updateBrand.mutateAsync({ id: editingBrand.brandId, payload: values });
        toast.success('Brand updated');
      } else {
        await createBrand.mutateAsync(values);
        toast.success('Brand created');
      }
      setBrandDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save brand');
    }
  };

  const onSaveCategory = async (values: CategoryFormValues) => {
    try {
      const payload = {
        categoryName: values.categoryName,
        description: values.description?.trim() ? values.description.trim() : null,
        isActive: values.isActive,
      };
      if (editingCategory) {
        await updateCategory.mutateAsync({ id: editingCategory.categoryId, payload });
        toast.success('Category updated');
      } else {
        await createCategory.mutateAsync(payload);
        toast.success('Category created');
      }
      setCatDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save category');
    }
  };

  const handleDeleteBrand = async () => {
    if (!deleteBrandTarget) return;
    try {
      await deleteBrand.mutateAsync(deleteBrandTarget.brandId);
      toast.success(`${deleteBrandTarget.brandName} deleted`);
      setDeleteBrandTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete brand');
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteCategoryTarget) return;
    try {
      await deleteCategory.mutateAsync(deleteCategoryTarget.categoryId);
      toast.success(`${deleteCategoryTarget.categoryName} deleted`);
      setDeleteCategoryTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete category');
    }
  };

  const brandColumns: DataTableColumn<BrandRecord>[] = [
    {
      key: 'brandName',
      header: 'Brand Name',
      sortable: true,
      render: (row) => <span className="font-medium">{row.brandName}</span>,
    },
    {
      key: 'isActive',
      header: 'Status',
      sortable: true,
      render: (row) => <StatusBadge status={row.isActive ? 'Active' : 'Inactive'} />,
    },
  ];

  const categoryColumns: DataTableColumn<CategoryRecord>[] = [
    {
      key: 'categoryName',
      header: 'Category Name',
      sortable: true,
      render: (row) => <span className="font-medium">{row.categoryName}</span>,
    },
    {
      key: 'description',
      header: 'Description',
      render: (row) => (
        <span className="text-sm text-muted-foreground">{row.description ?? '—'}</span>
      ),
    },
    {
      key: 'isActive',
      header: 'Status',
      sortable: true,
      render: (row) => <StatusBadge status={row.isActive ? 'Active' : 'Inactive'} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brands & Categories"
        description="Manage appliance brands and broad product categories (AC types are set per AC product)."
        actions={
          <>
            <Button variant="outline" size="sm" asChild className="gap-1.5">
              <Link href="/catalog">
                <ArrowLeft className="h-4 w-4" />
                Back to Products
              </Link>
            </Button>
            {canWrite && (
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() =>
                  activeTab === 'brands' ? openBrandDialog(null) : openCategoryDialog(null)
                }
              >
                <Plus className="h-4 w-4" />
                {activeTab === 'brands' ? 'New Brand' : 'New Category'}
              </Button>
            )}
          </>
        }
      />

      <div role="tablist" aria-label="Catalog lookup tabs" className="inline-flex rounded-lg border bg-card p-1">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'brands'}
          onClick={() => setActiveTab('brands')}
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'brands'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Brands
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'categories'}
          onClick={() => setActiveTab('categories')}
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
            activeTab === 'categories'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Categories
        </button>
      </div>

      {activeTab === 'brands' ? (
        <DataTable
          columns={brandColumns}
          data={brandsQuery.data?.items ?? []}
          rowKey={(r) => r.brandId}
          loading={brandsQuery.isLoading}
          error={brandsQuery.error?.message ?? null}
          onRetry={() => void brandsQuery.refetch()}
          search={brandSearch}
          onSearchChange={(val) => {
            setBrandSearch(val);
            setBrandPage(1);
          }}
          searchPlaceholder="Search brands..."
          sort={brandSort}
          onSortChange={setBrandSort}
          page={brandPage}
          pageSize={20}
          total={brandsQuery.data?.pagination.total ?? 0}
          onPageChange={setBrandPage}
          rowActions={
            canWrite
              ? (row) => (
                  <div className="inline-flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${row.brandName}`}
                      onClick={() => openBrandDialog(row)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${row.isActive ? 'Deactivate' : 'Activate'} ${row.brandName}`}
                      onClick={() =>
                        void updateBrand
                          .mutateAsync({
                            id: row.brandId,
                            payload: { isActive: !row.isActive },
                          })
                          .then(() =>
                            toast.success(
                              `${row.brandName} ${row.isActive ? 'deactivated' : 'activated'}`,
                            ),
                          )
                          .catch((err) =>
                            toast.error(err instanceof Error ? err.message : 'Update failed'),
                          )
                      }
                    >
                      <Power className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title={`Delete ${row.brandName}`}
                      aria-label={`Delete ${row.brandName}`}
                      onClick={() => setDeleteBrandTarget(row)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )
              : undefined
          }
        />
      ) : (
        <DataTable
          columns={categoryColumns}
          data={categoriesQuery.data?.items ?? []}
          rowKey={(r) => r.categoryId}
          loading={categoriesQuery.isLoading}
          error={categoriesQuery.error?.message ?? null}
          onRetry={() => void categoriesQuery.refetch()}
          search={catSearch}
          onSearchChange={(val) => {
            setCatSearch(val);
            setCatPage(1);
          }}
          searchPlaceholder="Search categories..."
          sort={catSort}
          onSortChange={setCatSort}
          page={catPage}
          pageSize={20}
          total={categoriesQuery.data?.pagination.total ?? 0}
          onPageChange={setCatPage}
          rowActions={
            canWrite
              ? (row) => (
                  <div className="inline-flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${row.categoryName}`}
                      onClick={() => openCategoryDialog(row)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${row.isActive ? 'Deactivate' : 'Activate'} ${row.categoryName}`}
                      onClick={() =>
                        void updateCategory
                          .mutateAsync({
                            id: row.categoryId,
                            payload: { isActive: !row.isActive },
                          })
                          .then(() =>
                            toast.success(
                              `${row.categoryName} ${row.isActive ? 'deactivated' : 'activated'}`,
                            ),
                          )
                          .catch((err) =>
                            toast.error(err instanceof Error ? err.message : 'Update failed'),
                          )
                      }
                    >
                      <Power className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title={`Delete ${row.categoryName}`}
                      aria-label={`Delete ${row.categoryName}`}
                      onClick={() => setDeleteCategoryTarget(row)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )
              : undefined
          }
        />
      )}

      <FormDialog
        open={brandDialogOpen}
        onOpenChange={setBrandDialogOpen}
        title={editingBrand ? 'Edit Brand' : 'New Brand'}
      >
        <form onSubmit={brandForm.handleSubmit(onSaveBrand)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="brandName">Brand Name</Label>
            <Input id="brandName" {...brandForm.register('brandName')} />
            {brandForm.formState.errors.brandName && (
              <p className="text-xs text-destructive">
                {brandForm.formState.errors.brandName.message}
              </p>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              {...brandForm.register('isActive')}
            />
            Active
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBrandDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createBrand.isPending || updateBrand.isPending}>
              Save
            </Button>
          </div>
        </form>
      </FormDialog>

      <FormDialog
        open={catDialogOpen}
        onOpenChange={setCatDialogOpen}
        title={editingCategory ? 'Edit Category' : 'New Category'}
      >
        <form onSubmit={catForm.handleSubmit(onSaveCategory)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="categoryName">Category Name</Label>
            <Input id="categoryName" {...catForm.register('categoryName')} />
            {catForm.formState.errors.categoryName && (
              <p className="text-xs text-destructive">
                {catForm.formState.errors.categoryName.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Description (Optional)</Label>
            <Input id="description" {...catForm.register('description')} />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              {...catForm.register('isActive')}
            />
            Active
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCatDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createCategory.isPending || updateCategory.isPending}>
              Save
            </Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmDialog
        open={deleteBrandTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteBrandTarget(null);
        }}
        title="Delete Brand"
        description={
          deleteBrandTarget
            ? `Permanently delete brand "${deleteBrandTarget.brandName}"? This only succeeds if no products use it.`
            : ''
        }
        confirmLabel="Delete Permanently"
        loading={deleteBrand.isPending}
        onConfirm={handleDeleteBrand}
      />

      <ConfirmDialog
        open={deleteCategoryTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteCategoryTarget(null);
        }}
        title="Delete Category"
        description={
          deleteCategoryTarget
            ? `Permanently delete category "${deleteCategoryTarget.categoryName}"? This only succeeds if no products use it.`
            : ''
        }
        confirmLabel="Delete Permanently"
        loading={deleteCategory.isPending}
        onConfirm={handleDeleteCategory}
      />
    </div>
  );
}
