import * as cdk from 'aws-cdk-lib';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { Construct } from 'constructs';
import { Runtime } from 'aws-cdk-lib/aws-lambda'
import { LambdaIntegration } from 'aws-cdk-lib/aws-apigateway';
import * as apigw from "aws-cdk-lib/aws-apigateway";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs'
import * as path from 'node:path';
import { LogGroupLogDestination } from 'aws-cdk-lib/aws-apigateway';
import { Lambda } from 'aws-cdk-lib/aws-ses-actions';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { dirname } from 'node:path';

// import * as sqs from 'aws-cdk-lib/aws-sqs';



export class MultiRegionUrlShortenerStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);


    /*
      If you use entry you have to point to the relative path from the bin folder not from the lib/yourstack.ts folder
    */
   
   
      const table = new dynamodb.Table(this, 'urlTable', {
        tableName: "url",
        partitionKey: {name: "hashID", type: dynamodb.AttributeType.STRING},
        billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
        timeToLiveAttribute: 'expirationTime',
        removalPolicy: cdk.RemovalPolicy.DESTROY
    })


    const bundling = { minify: true, sourceMap: true, target: 'node20', externalModules: ['aws-sdk'] };

    const fnDefaults = {
      runtime: Runtime.NODEJS_20_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: cdk.Duration.seconds(10),
      bundling,
      logRetention: RetentionDays.ONE_WEEK,
    } as const;


    const shorten = new NodejsFunction(this, 'shorten', {
      ...fnDefaults,
      entry: path.join(__dirname, '..','lambda', 'shorten', 'shorten.ts'),
      environment: {URL_TABLE: table.tableName}
    })

    const redirect = new NodejsFunction(this, 'redirect', {
      ...fnDefaults, 
      entry: path.join(__dirname, '..', 'lambda', 'redirect', 'redirect.ts'),
      handler: 'handler',
      environment: {URL_TABLE: table.tableName}
    })
    const metrics = new NodejsFunction(this, 'metrics', {
      ...fnDefaults, 
      entry: path.join(__dirname, '..', 'lambda', 'metrics', 'metrics.ts'),
      handler: 'handler',
      environment: {URL_TABLE: table.tableName}
    })

    const apiLogGroup = new LogGroup(this, 'url-shortener-log-group', {
      retention: RetentionDays.ONE_WEEK
    })
    const api = new apigw.RestApi(this, 'url-shortener-apigw', {
      //configures cors for all origins, and all methods
      defaultCorsPreflightOptions: {
        allowOrigins: apigw.Cors.ALL_ORIGINS,
        allowMethods: apigw.Cors.ALL_METHODS,
        //allow x-api-key as a header when authentication is required from frontend requests
        allowHeaders: ['Content-Type', 'x-api-key']
      },
      //creates cloudwatch role for api
      cloudWatchRole: true,
      //deploys based on changes
      deploy: true,
      //rolls back if deployment fails
      failOnWarnings: true,
      restApiName: 'url-shortener-apigateway',
      deployOptions: {
        stageName: 'v1', 
        metricsEnabled: true,
        dataTraceEnabled: true,
        accessLogDestination: new LogGroupLogDestination(apiLogGroup),
        accessLogFormat: apigw.AccessLogFormat.jsonWithStandardFields(),
        loggingLevel: apigw.MethodLoggingLevel.INFO

      }


    })

    const shortenResource = api.root.addResource('shorten')

    const redirectResouce = api.root.addResource('redirect')

    const metricsResource = api.root.addResource('metrics')

    /*
     these lambdas need to return the proper cors headers per request or else the request will fail.
     for example 
        return {
            statusCode: 200,
            headers: {
            
              'Access-Control-Allow-Origin': '*'
            }

        }
    */
    redirectResouce.addMethod('GET', new LambdaIntegration(redirect))

    shortenResource.addMethod('POST', new LambdaIntegration(shorten), {apiKeyRequired: true})

    metricsResource.addMethod('GET', new LambdaIntegration(metrics), {apiKeyRequired: true})


   



    //add api key for frontend to use

    const apiKey = new apigw.ApiKey(this, 'MyApiKey', {
      apiKeyName: 'starter-key'
    })

    const usagePlan = new apigw.UsagePlan(this, 'BasicPlan', {
      name: 'basic',
      throttle: {
        rateLimit: 50,
        burstLimit: 100
      },
      quota: {
        limit: 100000,
        period: apigw.Period.MONTH
      }
    })

    usagePlan.addApiKey(apiKey)
    usagePlan.addApiStage({api, stage: api.deploymentStage})



    

    table.grantReadWriteData(redirect)
    table.grantReadWriteData(shorten)
    table.grantReadData(metrics)
    




    




















  }
}
