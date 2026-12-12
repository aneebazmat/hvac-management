import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AC_TYPES, getACTypeImagePath } from '@/lib/constants/ac-types';
import { canWriteCatalog } from '@/lib/permissions';
import { productFormSchema } from '@/lib/validations/catalog';
import { ACTypeIllustration } from '@/components/modules/catalog/ac-type-illustration';
import { ProductFormSheet } from '@/components/modules/catalog/product-form-sheet';

describe('M2 AC Type Illustrations & Constants', () => {
  it('maps all 8 AC types to existing SVG files in public/ac-types', () => {
    expect(AC_TYPES).toHaveLength(8);
    for (const acType of AC_TYPES) {
      const publicPath = getACTypeImagePath(acType);
      const diskPath = path.resolve(__dirname, '../public', publicPath.replace(/^\//, ''));
      expect(fs.existsSync(diskPath)).toBe(true);
    }
  });

  it('renders ACTypeIllustration with alt text and falls back cleanly on error', () => {
    render(<ACTypeIllustration acType="Split" />);
    const img = screen.getByAltText('Split air conditioner illustration');
    expect(img).toBeInTheDocument();

    fireEvent.error(img);
    expect(screen.getByTitle('Split')).toBeInTheDocument();
  });
});

describe('M2 RBAC & Product Validation', () => {
  it('enforces catalog write permissions per PRD matrix', () => {
    expect(canWriteCatalog('Administrator')).toBe(true);
    expect(canWriteCatalog('Manager')).toBe(true);
    expect(canWriteCatalog('InventoryStaff')).toBe(true);
    expect(canWriteCatalog('Sales Staff')).toBe(false);
    expect(canWriteCatalog('Technician')).toBe(false);
  });

  it('validates Microwave positive volume and power fields', () => {
    const invalid = productFormSchema.safeParse({
      kind: 'Microwave',
      categoryId: 4,
      brandId: 10,
      productName: 'Samsung Solo Microwave',
      model: 'MS23K',
      unitOfMeasure: 'Unit',
      retailPrice: 32000,
      wholeSalePrice: 29000,
      isSerialTracked: true,
      isActive: true,
      volumeCapacity: 0,
      powerOutputWatts: 800,
    });
    expect(invalid.success).toBe(false);
  });

  it('opens ProductFormSheet cleanly without a Maximum update depth reset loop', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ProductFormSheet
          open={true}
          onOpenChange={() => {}}
          productId={null}
          brands={[{ brandId: 1, brandName: 'Gree', isActive: true }]}
          categories={[
            {
              categoryId: 1,
              categoryName: 'Air Conditioner',
              description: null,
              isActive: true,
            },
          ]}
        />
      </QueryClientProvider>,
    );
    expect(screen.getByText('New Product')).toBeInTheDocument();
  });
});
