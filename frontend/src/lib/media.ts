import { apiClient } from './api-client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:4000/api/v1';

function getBackendOrigin(): string {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return 'http://localhost:4000';
  }
}

export function resolveMediaUrl(rawUrl: string | null | undefined): string {
  const trimmed = rawUrl?.trim() ?? '';
  if (!trimmed) return '';
  if (trimmed.startsWith('/api/v1/') || trimmed.startsWith('/uploads/')) {
    return `${getBackendOrigin()}${trimmed}`;
  }
  return trimmed;
}

export async function uploadImageFile(file: File): Promise<string> {
  const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type.toLowerCase())) {
    throw new Error('Only PNG, JPG, WEBP, or GIF images are supported.');
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Image must be 4 MB or smaller.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const res = await apiClient.post<{ url: string }>('/media/upload', {
    fileName: file.name,
    dataUrl,
  });
  return res.url;
}
