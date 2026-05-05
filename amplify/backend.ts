import { defineBackend } from '@aws-amplify/backend';
import { HttpApi, CorsHttpMethod, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { apiFunction } from './functions/api/resource';

const backend = defineBackend({
  apiFunction,
});

const apiStack = backend.createStack('rentpath-api-stack');

const httpApi = new HttpApi(apiStack, 'RentPathHttpApi', {
  corsPreflight: {
    allowOrigins: ['*'],
    allowHeaders: ['*'],
    allowMethods: [CorsHttpMethod.ANY],
  },
});

const lambdaIntegration = new HttpLambdaIntegration(
  'RentPathLambdaIntegration',
  backend.apiFunction.resources.lambda
);

httpApi.addRoutes({
  path: '/api/{proxy+}',
  methods: [HttpMethod.ANY],
  integration: lambdaIntegration,
});

httpApi.addRoutes({
  path: '/api',
  methods: [HttpMethod.ANY],
  integration: lambdaIntegration,
});

backend.addOutput({
  custom: {
    apiEndpoint: httpApi.apiEndpoint,
  },
});
