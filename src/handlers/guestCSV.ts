import { DynamoDB } from "aws-sdk";
import fs from "fs";
import csv from "csv-parser";
import { IPerson } from "../models/person.model";
import { IInvite } from "../models/invite.model";
import { codeInvitation } from "../utils/sanitize";
import { errorResponse, successResponse } from "../utils/response";

const TableName: string = process.env.DYNAMODB_TABLE!;
const region = process.env.AWS_REGION || "us-east-2";
const dynamodb = new DynamoDB.DocumentClient({ region });

export const dynamoConstruct = () => {
  return new DynamoDB.DocumentClient({ region });
};

function readCSVFile(filePath) {
  return new Promise((resolve, reject) => {
    const results: any = [];

    fs.createReadStream(filePath, { encoding: "utf8" })
      .pipe(csv({
        mapHeaders: ({ header }) => header.replace(/^\uFEFF/, "").trim(),
      }))
      .on("data", (data) => {
        // results.push({ ...data, idGuest: Object.values(data)[0], confirm: data.confirm === 'true' });
        results.push(data)
      }) // Agrega cada fila al array de resultados
      .on("end", () => resolve(results)) // Resuelve la promesa con los datos al finalizar
      .on("error", (error) => reject(error)); // Rechaza la promesa en caso de error
  });
}

// Función para insertar múltiples items en DynamoDB
async function insertMultipleItems(items) {
  const RequestItems = {};

  RequestItems[TableName] = items.map((item) => ({
    PutRequest: {
      Item: item,
    },
  }));

  const params = {
    RequestItems,
  };

  return await dynamodb.batchWrite(params).promise();
}

async function deleteMultipleItems(keys: DynamoDB.DocumentClient.Key[]) {
  const RequestItems = {};

  RequestItems[TableName] = keys.map((key) => ({
    DeleteRequest: {
      Key: key,
    },
  }));

  const params = {
    RequestItems,
  };

  let response = await dynamodb.batchWrite(params).promise();

  while (
    response.UnprocessedItems &&
    response.UnprocessedItems[TableName] &&
    response.UnprocessedItems[TableName].length
  ) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    response = await dynamodb.batchWrite({
      RequestItems: response.UnprocessedItems,
    }).promise();
  }

  return response;
}

export async function deleteAllGuest() {
  try {
    let lastEvaluatedKey: DynamoDB.DocumentClient.Key | undefined;
    const keys: DynamoDB.DocumentClient.Key[] = [];

    do {
      const result = await dynamodb.scan({
        TableName,
        ProjectionExpression: "id",
        ExclusiveStartKey: lastEvaluatedKey,
      }).promise();

      keys.push(...(result.Items || []).map((item) => ({ id: item.id })));
      lastEvaluatedKey = result.LastEvaluatedKey;
    } while (lastEvaluatedKey);

    let counter = 0;

    while (counter < keys.length) {
      const keysToDelete = keys.slice(counter, counter + 25);
      await deleteMultipleItems(keysToDelete);
      counter += 25;
    }

    const result = {
      message: "Guests deleted successfully",
      deleted: keys.length,
    };

    console.log(result);
    return result;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

if (require.main === module && process.argv.includes("--delete-all-guest")) {
  deleteAllGuest()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
//#region Peticiones
export async function uploadAll() {
  try {
    const results = await readCSVFile("src/assets/csv/listaNames.csv") as {
      nameInvite: string;
      namePerson: string;
      child: string;
      contact: string;
    }[];

    const reduceRes: Record<string, {
      contact?: string;
      persons: IPerson[];
      confirm: boolean;
      sent: boolean;
    }> = results.reduce((r, a) => {
      const nameInvite = a.nameInvite.trim();
      const namePerson = a.namePerson.trim();

      if (!nameInvite || !namePerson) return r;

      r[nameInvite] = r[nameInvite] || {
        contact: a.contact,
        persons: [],
        confirm: false,
        sent: false,
      };

      r[nameInvite].contact = r[nameInvite].contact || a.contact;
      r[nameInvite].persons.push({
        id: codeInvitation(namePerson),
        namePerson,
        table: "SIN ASIGNAR",
        confirm: false,
        isChild: a.child?.toLowerCase().trim() === "true",
      });

      return r;
    }, Object.create(null));
    

    const guestList: IInvite[] = Object.keys(reduceRes).map((key) => {
      return {
        id: codeInvitation(key),
        nameInvite: key,
        confirm: reduceRes[key].confirm,
        totalPersons: reduceRes[key].persons.length,
        persons: reduceRes[key].persons,
        sent: reduceRes[key].sent,
        contact: reduceRes[key].contact,
      };
    });

    let counter = 0;

    do {
      let arrayAux: IInvite[] = [];
      let auxCounter =
        counter + 20 <= guestList.length ? counter + 20 : guestList.length;
      for (let i = counter; i < auxCounter; i++) {
        // console.log(i)
        arrayAux.push(guestList[i]);
      }

      await insertMultipleItems(arrayAux);

      counter = auxCounter;
    } while (counter < guestList.length);

    return JSON.stringify(guestList);
  } catch (error) {
    console.log(error);
    return errorResponse("Could not fetch any Guest.", error.statusCode);
  }
}

export async function uploadAllResources() {
  try {
    const results = await readCSVFile("src/assets/csv/lista.csv") as {name: string, adult: string, child: string, contact: string}[];

    const list: IInvite[] = results.map((item) => {
      const adultCount = Math.max(Number(item.adult) || 0, 0);
      const childCount = Math.max(Number(item.child) || 0, 0);
      const persons: IPerson[] = [
        ...Array.from({ length: adultCount }, (_, index) => {
          const namePerson = `ADULTO ${index + 1}`;
          return {
            id: codeInvitation(namePerson),
            namePerson,
            confirm: false,
            isChild: false,
            table: "SIN ASIGNAR",
          };
        }),
        ...Array.from({ length: childCount }, (_, index) => {
          const namePerson = `Niño ${index + 1}`;
          return {
            id: codeInvitation(namePerson),
            namePerson,
            confirm: false,
            isChild: true,
            table: "SIN ASIGNAR",
          };
        }),
      ];

      return {
        nameInvite: item.name.trim(),
        id: codeInvitation(item.name.trim()),
        confirm: false,
        totalPersons: persons.length,
        persons,
        sent: false,
        contact: item.contact
      }
    })

    const guestList: IInvite[] = list;

    let counter = 0;

    do {
      let arrayAux: IInvite[] = [];
      let auxCounter =
        counter + 20 <= guestList.length ? counter + 20 : guestList.length;
      for (let i = counter; i < auxCounter; i++) {
        // console.log(i)
        arrayAux.push(guestList[i]);
      }

      await insertMultipleItems(arrayAux);

      counter = auxCounter;
    } while (counter < guestList.length);

    return successResponse(guestList);
  } catch (error) {
    console.log(error);
    return errorResponse("Could not fetch any Guest.", error.statusCode);
  }
}
