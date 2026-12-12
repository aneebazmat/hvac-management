import type { ACType, RefrigerantType } from '@/lib/constants/ac-types';

export type ProductKind = 'AC' | 'Refrigerator' | 'WashingMachine' | 'Microwave' | 'None';

export interface BrandRecord {
  brandId: number;
  brandName: string;
  isActive: boolean;
}

export interface CategoryRecord {
  categoryId: number;
  categoryName: string;
  description: string | null;
  isActive: boolean;
}

export interface ProductRecord {
  productId: number;
  categoryId: number;
  categoryName: string;
  brandId: number;
  brandName: string;
  productName: string;
  model: string;
  unitOfMeasure: string;
  retailPrice: number;
  wholeSalePrice: number;
  isSerialTracked: boolean;
  isActive: boolean;
  imageUrl?: string | null;
  kind: ProductKind;
  ac?: {
    acType: ACType;
    coolingCapacity: number;
    refrigerantType: RefrigerantType | null;
    isInverter: boolean;
  };
  refrigerator?: {
    storageCapacity: number;
    isInverter: boolean;
  };
  washingMachine?: {
    loadCapacity: number;
    isInverter: boolean;
  };
  microwave?: {
    volumeCapacity: number;
    powerOutputWatts: number;
  };
}
