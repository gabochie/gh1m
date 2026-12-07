import { isPlaceholder, type ProductRow } from './db';

// Local, optimized product covers generated from source artwork into public/products/.
// DB cover_url wins when it points at a real (non-placeholder) asset.
const LOCAL_COVERS: Record<string, string> = {
  guide: '/products/guide.jpg',
  toolkit: '/products/toolkit.jpg',
  vault: '/products/vault.jpg',
  method: '/products/method.jpg',
  inner_circle: '/products/inner_circle.jpg',
};

export function productCover(product: Pick<ProductRow, 'key' | 'cover_url'>): string | null {
  if (product.cover_url && !isPlaceholder(product.cover_url)) return product.cover_url;
  return LOCAL_COVERS[product.key] ?? null;
}
