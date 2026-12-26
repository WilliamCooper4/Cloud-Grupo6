import { fileURLToPath } from 'node:url';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { addNotifications } from './notifications.js';
import components from './components.js';

export const domains = {
  users: ['Utilizadores'],
  readings: ['Leituras'],
  equipment: ['Locais', 'Controladores', 'Contadores'],
  notifications: ['Avisos', 'Tickets']
};

export const spec = swaggerJsdoc({
  failOnErrors: true,
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'SmartWater', version: '1.0.0',
      description: 'API pública do gateway. Para testar, executa POST /users/login e cola o accessToken em Authorize. Os pedidos alteram dados reais.'
    },
    servers: [{ url: '/' }],
    tags: Object.values(domains).flat().map(name => ({ name })),
    components
  },
  apis: [fileURLToPath(new URL('../*-*/routes/*.js', import.meta.url)).replaceAll('\\', '/')]
});

addNotifications(spec);

export function mountDocs(app) {
  function publish(path, document) {
    const url = path + '/openapi.json';
    app.get(url, (req, res) => res.json(document));
    const options = {
      customSiteTitle: document.info.title,
      swaggerOptions: { url, validatorUrl: null, filter: true, deepLinking: true, docExpansion: 'list' }
    };
    app.use(path, swaggerUi.serveFiles(null, options), swaggerUi.setup(null, options));
  }

  for (const [domain, names] of Object.entries(domains)) {
    const tags = spec.tags.filter(tag => names.includes(tag.name));
    const paths = Object.fromEntries(Object.entries(spec.paths).filter(([, operations]) =>
      Object.values(operations).some(operation => operation.tags.some(tag => names.includes(tag)))));
    publish('/docs/' + domain, {
      ...spec, tags, paths, info: { ...spec.info, title: 'SmartWater · ' + names.join(', ') }
    });
  }
  publish('/docs', spec);
}
