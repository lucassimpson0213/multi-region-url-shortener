import {handler } from '../lambda/shorten/shorten'


test('run url shortener test', async () => {
    const response = await handler({} as any)

    console.log(response)

})  