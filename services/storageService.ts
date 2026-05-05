import { uploadData, getUrl } from 'aws-amplify/storage';

const identityPoolPattern = /^[\w-]+:[0-9a-f-]+$/;

const normalizeIdentityPoolId = (value?: string) => {
  if (!value) return '';
  const trimmed = value.trim().replace(/^['"]|['"]$/g, '');
  const [region, uuid] = trimmed.split(':');
  if (!region || !uuid) return trimmed;
  return `${region}:${uuid.toLowerCase()}`;
};

const missingAmplifyEnvVars = () => {
  const required = [
    'VITE_AWS_REGION',
    'VITE_AWS_S3_BUCKET',
    'VITE_AWS_IDENTITY_POOL_ID',
  ];
  const missing = required.filter((k) => !import.meta.env[k]);
  const normalizedIdentityPoolId = normalizeIdentityPoolId(import.meta.env.VITE_AWS_IDENTITY_POOL_ID);
  if (normalizedIdentityPoolId && !identityPoolPattern.test(normalizedIdentityPoolId)) {
    missing.push('VITE_AWS_IDENTITY_POOL_ID(invalid format)');
  }
  return missing;
};

const sanitizeName = (name: string) =>
  name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');

const fileExtension = (name: string) => {
  const parts = name.split('.');
  return parts.length > 1 ? `.${parts.pop()}` : '';
};

const randomKey = () => Math.random().toString(36).slice(2, 10);
const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

let hasLoggedFallback = false;

export const storageService = {
  isConfigured() {
    return missingAmplifyEnvVars().length === 0;
  },

  async uploadFile(file: File, folder: 'applications' | 'properties', ownerId = 'anonymous') {
    const now = Date.now();
    const cleanName = sanitizeName(file.name || `upload-${now}${fileExtension(file.name || '')}`);
    const path = `${folder}/${ownerId}/${now}-${randomKey()}-${cleanName}`;
    const missing = missingAmplifyEnvVars();

    if (missing.length > 0) {
      if (!hasLoggedFallback) {
        console.warn(`[storageService] Amplify not fully configured (${missing.join(', ')}). Falling back to inline data URLs until AWS setup is completed.`);
        hasLoggedFallback = true;
      }
      return {
        key: `inline/${path}`,
        url: await fileToDataUrl(file),
        name: file.name,
        size: file.size,
        type: file.type,
      };
    }

    await uploadData({
      path,
      data: file,
      options: {
        contentType: file.type || 'application/octet-stream',
      },
    }).result;

    const url = await getUrl({
      path,
      options: { validateObjectExistence: true },
    });

    return {
      key: path,
      url: url.url.toString(),
      name: file.name,
      size: file.size,
      type: file.type,
    };
  },
};
