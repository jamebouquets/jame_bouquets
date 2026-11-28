export interface BlogFields {
  title: string;
  description: string;
  body: string;
  coverUrl: string;
  coverAlt: string;
  productPath: string;
}

export interface BlogPost extends BlogFields {
  slug: string;
  publishedAt: string | null;
  updatedAt: string;
}

export const emptyBlogFields: BlogFields = {
  title: '', description: '', body: '', coverUrl: '', coverAlt: '', productPath: '',
};

export const blogSlug = (title: string) => title.toLowerCase().normalize('NFKD')
  .replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-+|-+$/g, '');

export const validBlogSlug = (slug: string) => slug.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

export function readBlogFields(input: Record<string, unknown>, publish: boolean): BlogFields {
  const limits = { title: 100, description: 160, body: 25000, coverUrl: 2048, coverAlt: 180, productPath: 240 };
  const fields = { ...emptyBlogFields };
  for (const field of Object.keys(limits) as (keyof BlogFields)[]) {
    const value = input[field];
    if (typeof value !== 'string' || value.trim().length > limits[field]) {
      throw new Error(`Check the ${field} field. Maximum length is ${limits[field]} characters.`);
    }
    fields[field] = value.trim();
  }
  if (!fields.title || (publish && (!fields.description || !fields.body))) {
    throw new Error('Enter a title. Published posts also need an article and a search description.');
  }
  if (fields.coverUrl) {
    try {
      if (new URL(fields.coverUrl).protocol !== 'https:') throw new Error();
    } catch {
      throw new Error('Enter a valid HTTPS cover image URL.');
    }
    if (publish && !fields.coverAlt) throw new Error('Describe the cover image for readers using screen readers.');
  }
  if (fields.productPath && !/^\/products\/[a-zA-Z0-9_-]+(?:\?size=(?:S|M|L|XL))?$/.test(fields.productPath)) {
    throw new Error('Use the path from a product page, such as /products/bouq-123.');
  }
  return fields;
}

export interface BlogBanner {
  imageUrl: string;
  alt: string;
}

export function readBlogBanner(input: unknown): BlogBanner {
  const { imageUrl, alt } = (input ?? {}) as Partial<BlogBanner>;
  if (typeof imageUrl !== 'string' || imageUrl.length > 2048 || typeof alt !== 'string' || alt.length > 180) {
    throw new Error('Enter a valid banner and an image description of up to 180 characters.');
  }
  if (!imageUrl) return { imageUrl: '', alt: '' };
  if (!/^https:\/\//i.test(imageUrl) || !alt.trim()) {
    throw new Error('The banner needs an HTTPS image and an image description.');
  }
  try { new URL(imageUrl); } catch { throw new Error('The banner image URL is invalid.'); }
  return { imageUrl, alt: alt.trim() };
}
