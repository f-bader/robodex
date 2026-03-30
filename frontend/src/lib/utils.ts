import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Convert a photo_path from the API (e.g. "/photos/file.jpg") to a full URL
 * that routes through the API proxy (e.g. "/api/photos/file.jpg").
 *
 * The backend stores photo_path as "/photos/..." but serves photos at
 * "/api/photos/...", so the frontend must prepend the /api prefix.
 *
 * Returns null if the path doesn't match the expected format, preventing
 * injection of external URLs or unexpected paths.
 */
export function getPhotoUrl(photoPath: string): string | null {
  if (!/^\/photos\/[\w.\-]+$/.test(photoPath)) {
    return null;
  }
  const base = import.meta.env.VITE_API_URL || '/api';
  return `${base}${photoPath}`;
}
