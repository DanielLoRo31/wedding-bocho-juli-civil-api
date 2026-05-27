import { APIGatewayProxyHandler } from "aws-lambda";
import { DynamoDB } from "aws-sdk";
import {
  errorResponse,
  successResponse
} from "../utils/response";

import {
  codeInvitation,
  orderArray,
  sanitizeParams,
} from "../utils/sanitize";

import { IInvite } from "../models/invite.model";

const TableName: string = process.env.DYNAMODB_TABLE!;
const region = process.env.AWS_REGION || "us-east-2";

export const dynamoConstruct = () => {
  return new DynamoDB.DocumentClient({ region });
};

export const get: APIGatewayProxyHandler = async (event, context) => {
  try {
    //   if (!middleware(event.headers))
    //     throw "Middleware incorrecto";

    const dynamodb = dynamoConstruct();
    const result = await dynamodb.scan({ TableName }).promise();
    return successResponse(orderArray(result.Items as IInvite[], "nameInvite"));
  } catch (error) {
    return errorResponse("Could not fetch any Invitation.", error.statusCode);
  }
};

export const getById: APIGatewayProxyHandler = async (event) => {
  try {
    //   if (!middleware(event.headers))
    //     throw "Middleware incorrecto";

    const dynamodb = dynamoConstruct();
    const result = await dynamodb
      .get({
        TableName,
        Key: {
          id: event.pathParameters!.id,
        },
      })
      .promise();
    return successResponse(result.Item);
  } catch (error) {
    return errorResponse("Could not fetch any Invitation.", error.statusCode);
  }
};

export const create: APIGatewayProxyHandler = async (event) => {
  try {
    //   if (!middleware(event.headers))
    //     throw "Middleware incorrecto";

    const result: IInvite = JSON.parse(event.body!);
    const dynamodb = dynamoConstruct();

    const actualParams: IInvite = {
      ...result,
      // id: v4(),
      id: codeInvitation(result.nameInvite),
      persons: result.persons.map((p) => ({
        ...p,
        id: codeInvitation(p.namePerson),
      })),
      totalPersons: result.persons.length,
    };

    const sanitizedParams = sanitizeParams(actualParams, [
      "id",
      "nameInvite",
      "totalPersons",
      "persons",
      "contact"
    ]);

    await dynamodb.put({ TableName, Item: sanitizedParams }).promise();
    return successResponse(sanitizedParams);
  } catch (error) {
    console.log(error);
    return errorResponse("Could not create new Invitation.", error.statusCode);
  }
};

export const update: APIGatewayProxyHandler = async (event) => {
  try {
    //   if (!middleware(event.headers))
    //     throw "Middleware incorrecto";

    const { id } = event.pathParameters!;
    const result: IInvite = JSON.parse(event.body!);
    const dynamodb = dynamoConstruct();

    const actualParams: IInvite = {
      ...result,
      persons: result.persons.map((p) => ({
        ...p,
        id: p.id ? p.id : codeInvitation(p.namePerson),
      })),
      totalPersons: result.persons.length,
    };

    const updateParams: any = {
      TableName,
      Key: { id },
      UpdateExpression: "set",
      ExpressionAttributeValues: {},
    };

    const fieldsToUpdate = [
      "nameInvite",
      "totalPersons",
      "persons",
      "confirm",
      "sent",
      "contact"
    ];
    fieldsToUpdate.forEach((field) => {
      if (actualParams[field] !== undefined) {
        updateParams.UpdateExpression += ` ${field} = :${field},`;
        updateParams.ExpressionAttributeValues[`:${field}`] =
          actualParams[field];
      }
    });

    updateParams.UpdateExpression = updateParams.UpdateExpression.slice(0, -1); // Remove last comma

    await dynamodb.update(updateParams).promise();
    return successResponse({ message: "Invite updated successfully" });
  } catch (error) {
    console.log(error);
    return errorResponse("Could not update guest.", error.statusCode);
  }
};

export const deleteInvite: APIGatewayProxyHandler = async (event) => {
  try {
    //   if (!middleware(event.headers))
    //     throw "Middleware incorrecto";

    const dynamodb = dynamoConstruct();
    const { id } = event.pathParameters!;
    await dynamodb.delete({ TableName, Key: { id } }).promise();
    return successResponse({ message: "Invite deleted successfully" });
  } catch (error) {
    return errorResponse("Could not delete any Invite.", error.statusCode);
  }
};
