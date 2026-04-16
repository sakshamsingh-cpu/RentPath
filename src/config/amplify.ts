import { Amplify } from 'aws-amplify';

let configured = false;

export const configureAmplify = () => {
  if (configured) return;

  const region = import.meta.env.VITE_AWS_REGION;
  const bucket = import.meta.env.VITE_AWS_S3_BUCKET;
  const identityPoolId = import.meta.env.VITE_AWS_IDENTITY_POOL_ID;

  if (!region || !bucket || !identityPoolId) {
    console.warn('[Amplify] Missing required env vars for S3 uploads.');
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
