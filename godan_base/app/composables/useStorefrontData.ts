import type { Product, ProductCategory } from '#types/gql';

type ProductImageRow = {
  id: string;
  storage_path: string;
  alt_text: string | null;
  sort_order: number;
};

type ProductRow = {
  id: string;
  seller_id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  status: string;
  created_at: string;
  product_images?: ProductImageRow[];
};

type CategoryRow = { id: string; name: string; slug: string; parent_id: string | null; short_description: string | null; image_url: string | null };

const formatMoney = (value: number | null): string | null =>
  value === null
    ? null
    : new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency: 'KES',
        maximumFractionDigits: 2,
      }).format(value);

export const useStorefrontData = () => {
  const supabase = useSupabase();

  const mapImage = (image?: ProductImageRow) => {
    if (!image) return null;
    const { data } = supabase.storage.from('product-images').getPublicUrl(image.storage_path);
    return {
      id: image.id,
      databaseId: image.id,
      sourceUrl: data.publicUrl,
      cartSourceUrl: data.publicUrl,
      productCardSourceUrl: data.publicUrl,
      altText: image.alt_text,
      title: image.alt_text,
    };
  };

  const mapProduct = (row: ProductRow): Product => {
    const sortedImages = [...(row.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
    const images = sortedImages.map(mapImage).filter((image): image is NonNullable<typeof image> => image !== null);
    const regularPrice = formatMoney(row.compare_at_price !== null && row.compare_at_price > row.price ? row.compare_at_price : row.price);
    const salePrice = row.compare_at_price !== null && row.compare_at_price > row.price ? formatMoney(row.price) : null;

    return {
      id: row.id,
      databaseId: row.id,
      sellerId: row.seller_id,
      categoryId: row.category_id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      shortDescription: row.description,
      date: row.created_at,
      price: formatMoney(row.price),
      rawPrice: String(row.price),
      regularPrice,
      rawRegularPrice: String(row.compare_at_price !== null && row.compare_at_price > row.price ? row.compare_at_price : row.price),
      salePrice,
      rawSalePrice: salePrice ? String(row.price) : null,
      onSale: salePrice !== null,
      stockQuantity: row.stock,
      stockStatus: row.stock > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
      type: 'SIMPLE',
      status: row.status,
      image: images[0] ?? null,
      galleryImages: { nodes: images },
      productCategories: { nodes: [] },
    };
  };

  const attachReviewStats = async (products: Product[]): Promise<void> => {
    const ids = products.map((product) => product.id);
    if (!ids.length) return;
    const { data, error } = await supabase.from('product_reviews').select('product_id,rating').in('product_id', ids).eq('status', 'approved');
    if (error) throw new Error(`Could not load product reviews: ${error.message}`);

    const reviewsByProduct = new Map<string, number[]>();
    for (const review of (data ?? []) as Array<{ product_id: string; rating: number }>) {
      const ratings = reviewsByProduct.get(review.product_id) ?? [];
      ratings.push(review.rating);
      reviewsByProduct.set(review.product_id, ratings);
    }
    for (const product of products) {
      const ratings = reviewsByProduct.get(product.id) ?? [];
      product.reviewCount = ratings.length;
      product.averageRating = ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : 0;
      product.reviews = {
        averageRating: product.averageRating,
        edges: ratings.map((rating) => ({ rating })),
      };
    }
  };

  const attachCategories = async (products: Product[]): Promise<void> => {
    const categoryIds = [...new Set(products.map((product) => product.categoryId).filter((id): id is string => !!id))];
    if (!categoryIds.length) return;

    const { data, error } = await supabase.from('categories').select('id,name,slug').in('id', categoryIds);
    if (error) throw new Error(`Could not load product categories: ${error.message}`);
    const byId = new Map(((data ?? []) as Array<{ id: string; name: string; slug: string }>).map((category) => [category.id, category]));
    for (const product of products) {
      const category = product.categoryId ? byId.get(product.categoryId) : undefined;
      if (category) product.productCategories = { nodes: [{ id: category.id, databaseId: category.id, name: category.name, slug: category.slug }] };
    }
  };

  const getCategories = async (): Promise<ProductCategory[]> => {
    const { data, error } = await supabase.from('categories').select('id,name,slug,parent_id,short_description,image_url').order('name');
    if (error) throw new Error(`Could not load product categories: ${error.message}`);
    return ((data ?? []) as CategoryRow[]).map((category) => ({
      id: category.id,
      databaseId: category.id,
      name: category.name,
      slug: category.slug,
      description: category.short_description,
      image: category.image_url ? {
        sourceUrl: category.image_url,
        productCardSourceUrl: category.image_url,
        altText: category.name,
        title: category.name,
      } : null,
    }));
  };

  const getProducts = async (categorySlug?: string): Promise<Product[]> => {
    let query = supabase
      .from('products')
      .select('id,seller_id,category_id,name,slug,description,price,compare_at_price,stock,status,created_at,product_images(id,storage_path,alt_text,sort_order)')
      .eq('status', 'active')
      .order('created_at', { ascending: false });

    if (categorySlug) {
      const { data: categories, error: categoryError } = await supabase.from('categories').select('id').eq('slug', categorySlug).limit(1);
      if (categoryError) throw new Error(`Could not load category: ${categoryError.message}`);
      const categoryId = (categories?.[0] as { id: string } | undefined)?.id;
      if (!categoryId) return [];
      query = query.eq('category_id', categoryId);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Could not load products: ${error.message}`);

    const products = ((data ?? []) as ProductRow[]).map(mapProduct);
    await attachReviewStats(products);
    await attachCategories(products);
    return products;
  };

  const getProduct = async (slug: string): Promise<Product | null> => {
    const { data, error } = await supabase
      .from('products')
      .select('id,seller_id,category_id,name,slug,description,price,compare_at_price,stock,status,created_at,product_images(id,storage_path,alt_text,sort_order)')
      .eq('slug', slug)
      .eq('status', 'active')
      .maybeSingle();
    if (error) throw new Error(`Could not load product: ${error.message}`);
    if (!data) return null;
    const product = mapProduct(data as ProductRow);
    await attachReviewStats([product]);
    await attachCategories([product]);
    return product;
  };

  const getProductsByIds = async (ids: string[]): Promise<Product[]> => {
    if (!ids.length) return [];
    const { data, error } = await supabase
      .from('products')
      .select('id,seller_id,category_id,name,slug,description,price,compare_at_price,stock,status,created_at,product_images(id,storage_path,alt_text,sort_order)')
      .in('id', ids);
    if (error) throw new Error(`Could not load cart products: ${error.message}`);
    const products = ((data ?? []) as ProductRow[]).map(mapProduct);
    await attachReviewStats(products);
    return products;
  };

  return { getCategories, getProducts, getProduct, getProductsByIds };
};
