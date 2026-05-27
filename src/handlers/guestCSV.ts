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
//#region Peticiones
export async function uploadAll() {
  try {
    const results = await readCSVFile("src/assets/csv/lista.csv");

    // (results as any[]).unshift({})

    const reduceRes: any = (results as any[]).reduce((r, a) => {
      r[a.nameInvite] = r[a.nameInvite] || {
        persons: [],
        confirm: false
      };
      r[a.nameInvite].confirm = a.confirm ? true : false;
      r[a.nameInvite].persons.push({
        id: codeInvitation(a.namePerson),
        namePerson: a.namePerson,
        table: a.table,
      });
      return r;
    }, Object.create(null));
    

    const guestList: IInvite[] = Object.keys(reduceRes).map((key) => {
      return {
        id: codeInvitation(key),
        nameInvite: key,
        confirm: reduceRes[key].confirm,
        totalPersons: (reduceRes[key].persons as IPerson[]).length,
        persons: reduceRes[key].persons,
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
