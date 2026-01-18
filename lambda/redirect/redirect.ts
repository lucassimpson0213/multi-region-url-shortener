import { APIGatewayEvent } from "aws-lambda"
import { DynamoDBClient, GetItemCommand } from "@aws-sdk/client-dynamodb"


export const handler = async (event: APIGatewayEvent) => {
    const client = new DynamoDBClient({region:"us-east-1"})
    const urlID = event.pathParameters ?? ""
    


    let params = {
        TableName: "url",
        Key: {hashId: urlID}
    }
    client.send(new GetItemCommand(params))

    return {
        statusCode: 301,
        message: "you have been redirected",
        headers: {
            "Location": url, 
            "Access-Control-Allow-Origin": "*"
        },
    }
}