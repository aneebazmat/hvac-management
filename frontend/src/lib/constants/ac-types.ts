export const AC_TYPES = [
  'Split',
  'Window',
  'Central',
  'Cassette (Ceiling-Mounted)',
  'Ducted Split',
  'Portable',
  'VRF / VRV',
  'Floor Standing',
] as const;

export type ACType = (typeof AC_TYPES)[number];

export const REFRIGERANT_TYPES = ['R32', 'R410A', 'R22'] as const;
export type RefrigerantType = (typeof REFRIGERANT_TYPES)[number];

export const AC_TYPE_IMAGE_EXT = 'svg' as const;

export const AC_TYPE_SLUG_MAP: Record<ACType, string> = {
  Split: 'split',
  Window: 'window',
  Central: 'central',
  'Cassette (Ceiling-Mounted)': 'cassette',
  'Ducted Split': 'ducted-split',
  Portable: 'portable',
  'VRF / VRV': 'vrf-vrv',
  'Floor Standing': 'floor-standing',
};

export function getACTypeImagePath(acType: ACType): string {
  const slug = AC_TYPE_SLUG_MAP[acType];
  return `/ac-types/${slug}.${AC_TYPE_IMAGE_EXT}`;
}

export const TON_PRESETS_BY_AC_TYPE: Record<ACType, readonly number[]> = {
  Split: [1, 1.5, 2, 2.5],
  'Floor Standing': [1, 1.5, 2, 2.5],
  Window: [1, 1.5, 2],
  Portable: [1, 1.5, 2],
  Central: [],
  'Cassette (Ceiling-Mounted)': [],
  'Ducted Split': [],
  'VRF / VRV': [],
};
