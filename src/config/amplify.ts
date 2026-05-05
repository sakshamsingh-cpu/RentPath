import { Amplify } from 'aws-amplify';

let configured = false;
const identityPoolPattern = /^[\w-]+:[0-9a-f-]+$/;

const normalizeIdentityPoolId = (value: string | undefined) => {
  if (!value) return '';
  const trimmed = value.trim().replace(/^['"]|['"]$/g, '');
  const [region, uuid] = trimmed.split(':');
  if (!region || !uuid) return trimmed;
  return `${region}:${uuid.toLowerCase()}`;
};

export const configureAmplify = () => {
  if (configured) return;

  const region = import.meta.env.VITE_AWS_REGION;
  const bucket = import.meta.env.VITE_AWS_S3_BUCKET;
  const identityPoolId = normalizeIdentityPoolId(import.meta.env.VITE_AWS_IDENTITY_POOL_ID);

  if (!region || !bucket || !identityPoolId) {
    console.warn('[Amplify] Missing required env vars for S3 uploads.');
    return;
  }

  if (!identityPoolPattern.test(identityPoolId)) {
    console.warn('[Amplify] Invalid VITE_AWS_IDENTITY_POOL_ID format. Expected "region:uuid".');
    return;
  }

  Amplify.configure({
    Auth: {
      Cognito: {
        identityPoolId,
        allowGuestAccess: true,
      },
    },
    Storage: {
      S3: {
        region,
        bucket,
      },
    },
  });

  configured = true;
};
