import { start } from './server.js';
const { app } = await import('../' + process.env.DOMAIN + '/app.js');
await start(app);
