import { APIGatewayEvent } from "aws-lambda";
import * as crypto from 'node:crypto'
import path from 'node:path'
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";


function encode(num: number, alphabet: string) {
    if (num === 0) {
        return '0'
    }

    let s = ''

    while (num > 0) {
        s = alphabet[num % 62] + s
        num = Math.floor(num / 62)
    }

    return s;


}
export const handler = async (event: APIGatewayEvent) => {
    var DEFAULT_B62_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
    const bodyString = event.body


    if (!bodyString) {
        return {
            statusCode: 400,
            message: "There was an error with your input"
        }
    }

    const randomNumber = crypto.randomBytes(4).readUInt32LE()

    const encodedNumber = encode(randomNumber, DEFAULT_B62_ALPHABET)

    const dynamoClient = new DynamoDBClient({ region: "us-east-1" })


    const body = JSON.parse(bodyString);
    const longUrl = body.longUrl;


    const shortLink = `https://${event.requestContext.domainName}/${encodedNumber}`;


    // 4. Store mapping in DynamoDB
    const params = {
        TableName: "url",
        Item: {
            hashID: { S:  encodedNumber},
            longUrl: { S: longUrl },
            shortLink: { S: shortLink },
            createdAt: { S: new Date().toISOString() },
        },
    };

    await dynamoClient.send(new PutCommand(params));




    return {
        statusCode: 200,
        headers: {
            'Access-Control-Allow-Origin': '*'
        },
        body: JSON.stringify({ shortLink })
    }


}
