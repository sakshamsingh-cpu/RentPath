import { defineFunction } from '@aws-amplify/backend';

export const apiFunction = defineFunction({
  name: 'rentpath-api',
  entry: './handler.ts',
  timeoutSeconds: 30,
  memoryMB: 1024,
});
