export type PriceType = 'fixed' | 'range' | 'starting_from';

export interface Variation {
  id: number;
  product_id: number;
  variation_name: string;
  variation_price: number;
}

export interface Addon {
  id: number;
  product_id: number;
  addon_name: string;
  addon_price: number;
}

export interface Category {
  id: number;
  category_name: string;
  description: string | null;
  created_at?: string;
}

export interface Product {
  id: number;
  category_id: number;
  category_name: string;
  product_name: string;
  description: string | null;
  image: string | null;
  price: number | null;
  price_type: PriceType;
  is_active: boolean;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
  variations: Variation[];
  addons: Addon[];
  images: ProductImage[]; // gallery (extra photos)
  sort_order: number;
}

export interface ProductImage {
  id: number;
  image: string;
  sort_order: number;
}

export type OrderStatus = 'new' | 'confirmed' | 'completed' | 'cancelled';

export type Settings = Record<string, string>;

/** Product info sent to the cart page (always fresh from the database). */
export interface CartProduct {
  id: number;
  name: string;
  image: string;
  active: boolean;
  price: number | null;
  url: string;
  variations: { id: number; name: string; price: number }[];
  addons: { id: number; name: string; price: number }[];
}
