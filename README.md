
The `cdk.json` file tells the CDK Toolkit how to execute your app.

## How to Run

* `npm run build`   compile typescript to js
* `npm run watch`   watch for changes and compile
* `npm run test`    perform the jest unit tests
* `npx cdk deploy`  deploy this stack to your default AWS account/region
* `npx cdk diff`    compare deployed stack with current state
* `npx cdk synth`   emits the synthesized CloudFormation template


## Design


## Goals
- create unguessable short links quickly and cheaply
- O(1) lookup and serverless friendly for scaling
- make sure links expire after a time
- be able to store a large amount of url's

## Out of Scope
- dedupe for short links -> Long link
- analytics history, there will be deletion of records


## Naive Approach -- Determinstic Id Generation 
- we will be taking long urls and shortening them to a base 62 conversion
- we will be using base 62 encoding this converts an integer to a character within these parameters -- [a-z][A-Z][0-9] for 62 combinations
- we assume that the integer that we're converting is greater than 0
- postgres id can be used to convert to base62, you can store the long id and the short id (converted from postgres id) and use that to redirect by fetching by id
- collision is not possible which is good contrasting to a hash based approach
- security concern is that it may be easy to figure out the next base 62 encoded value
- collision probability is guaranteed based on unique id ,  short url is not guaranteed to be the same length. 


## Optimized Approach - Safe Id Generation 
- converting to base62 using random bytes
- harder to guess and less chance of incrementing id to guess
- indexing using dynamo db partition by generated random id, when id is generated url will be return base url of server plus generated id, fetch by path params
- low chance of collision up to a million records
- conditional writes in dynamodb using CondtionExpression: attribute_not_exists(short_id)
- one long url may have multiple short url's, no deduplication is done
- each url has a time to live of 8 hours, each record in dynamodb will be automatically deleted in 8 hours, eventual consistency in deletion
- with random tokens hot partitons are very unlikely and can shard well compared to the other approach

## Api Spec
- creation of short url's will go to POST api/v1/data/shorten using a post request, long url will be in the body of the request. returns 200 on success and 404 on error
- redirects for short url's will go to GET api/v1/data/{id} and redirect with a 301 status code 


## timeline
- add api gateway and lambdas allow redirects from links and creation of short url's
- add metrics and dashboard using aws amplify
- add security and cognito






