import serverlessExpress from '@vendia/serverless-express';
import { createApp } from '../../../server.ts';

let cachedServer: ReturnType<typeof serverlessExpress> | null = null;

export const handler = async (event: any, context: any, callback: any) => {
  if (!cachedServer) {
    const app = await createApp();
    cachedServer = serverlessExpress({ app });
  }
  return cachedServer(event, context, callback);
};
