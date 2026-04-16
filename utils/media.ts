export const isRemoteUrl = (value: string) => /^https?:\/\//i.test(value || '');

export const toPropertyImageUrl = (propertyImage: string) => {
  if (!propertyImage) return '';
  if (propertyImage.startsWith('data:')) return propertyImage;
  if (isRemoteUrl(propertyImage)) return propertyImage;
  return `https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=90&sig=${propertyImage}`;
};
