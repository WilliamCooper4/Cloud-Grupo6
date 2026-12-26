import { log, databaseError } from '../../shared/logging.js';
import { ApolloServer } from '@apollo/server';
import { GraphQLError } from 'graphql';
import { Local } from '../models/index.js';
import equipment from '../services/locais-equipamentos.js';
import { WorkerUnavailable } from '../../shared/internal.js';

function fail(code, message) {
  throw new GraphQLError(message, { extensions: { code } });
}

const server = new ApolloServer({
  includeStacktraceInErrorResponses: false,
  formatError(error, original) {
    databaseError(original.originalError);
    const code = error.extensions?.code;
    log(['SERVICE_UNAVAILABLE', 'INTERNAL_SERVER_ERROR'].includes(code) ? 'ERROR' : 'WARN',
      'graphql.error', { code });
    if (error.extensions?.code === 'INTERNAL_SERVER_ERROR')
      return { ...error, message: 'Erro interno' };
    return error;
  },
  typeDefs: `
    type Query { location(id: ID!, month: Int, year: Int): Location }
    type Location { id: ID!, nome: String!, local: String!, domain: String!, contadores: [Counter!] }
    type Counter { id: ID!, tipo: String, leituras: [Reading!]! }
    type Reading { leitura: Float!, createdAt: String }
  `,
  resolvers: {
    Query: {
      async location(_, { id, month, year }, { user }) {
        if (!/^[a-f0-9]{24}$/i.test(id) ||
            (month != null && (month < 1 || month > 12)) ||
            (year != null && (year < 1000 || year > 9998)))
          fail('BAD_USER_INPUT', 'ID, mês ou ano inválido');
        const location = await Local.findById(id).lean();
        if (!location) fail('NOT_FOUND', 'Local inexistente');
        if (!equipment.canReadLocation(user, location)) fail('FORBIDDEN', 'Sem acesso ao local');
        return { ...location, id, month, year };
      }
    },
    Location: {
      async contadores({ id, month, year }) {
        try {
          return await equipment.withReadings({ id_local: id }, { monthly: true, month, year });
        } catch (error) {
          if (error instanceof WorkerUnavailable) fail('SERVICE_UNAVAILABLE', 'Leituras indisponíveis');
          throw error;
        }
      }
    },
    Counter: { id: counter => String(counter._id) }
  }
});
await server.start();
export default server;
