import { APIGatewayProxyEventHeaders, APIGatewayProxyResult } from "aws-lambda";

export const successResponse = (
  body: any,
  header = {},
  params = {}
): APIGatewayProxyResult => ({
  statusCode: 200,
  headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Credentials": true,
    "Content-Type": "application/json",
    "Access-Control-Allow-Headers": "xv-caro-clave",
    ...header,
  },
  body: JSON.stringify(body),
  ...params,
});

export const errorResponse = (errorMessage: string, statusCode = 500) => ({
  statusCode,
  headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Credentials": true,
    "Access-Control-Allow-Headers": "xv-caro-clave",
    "Content-Type": "text/plain",
  },
  body: errorMessage,
});
