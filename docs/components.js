const text = { type: 'string' };
const integer = { type: 'integer', minimum: 1 };
const id = { type: 'string', example: '64b000000000000000000001' };
const ref = name => ({ $ref: '#/components/schemas/' + name });
const array = items => ({ type: 'array', items });
const object = (properties, required = []) => ({
  type: 'object', properties, ...(required.length ? { required } : {})
});
const login = { username: { ...text, example: 'ana_demo' }, password: { ...text, format: 'password' } };
const email = { ...text, format: 'email' };
const controller = {
  nome: { ...text, example: 'Edifício A' }, local: { ...text, example: 'Porto' },
  domain: { ...text, example: 'Norte' }, controllerId: { ...id, nullable: true }
};
const location = { ...controller, userId: id, controllerId: id };
const counter = { tipo: { ...text, example: 'Água fria' }, id_local: id, id_controlo: id };
const reading = { leitura: { type: 'number', example: 123.5 }, id_contador: id };
const association = [{ required: ['id_local'] }, { required: ['id_controlo'] }];
const result = { success: { type: 'boolean', example: true }, msg: text };
const schemas = {
  Login: object(login, ['username', 'password']),
  Register: object({ ...login, password: { ...login.password, minLength: 10 }, name: text, email },
    ['username', 'password', 'name', 'email']),
  UpdateUser: object({ ...login, email, active: { type: 'boolean' }, accessAdmin: text }),
  User: object({ _id: id, username: text, name: text, email, active: { type: 'boolean' },
    accessAdmin: { ...text, nullable: true }, profile_image: { ...text, nullable: true } }),
  Location: object(location),
  CreateLocation: object(location, Object.keys(location)),
  Controller: object(controller),
  CreateController: object(controller, ['nome', 'local', 'domain']),
  CreateCounter: { ...object(counter, ['tipo']), oneOf: association, example: { tipo: 'Água fria', id_local: id.example } },
  EditCounter: { ...object(counter), not: { required: ['id_local', 'id_controlo'] }, example: { tipo: 'Água quente' } },
  CreateReading: object(reading, Object.keys(reading)),
  Reading: object({ _id: id, ...reading, Anomalo: { type: 'boolean' }, Relatorio: { ...text, nullable: true } }),
  Counter: object({ _id: id, ...counter, id_local: { ...id, nullable: true }, id_controlo: { ...id, nullable: true },
    leituras: array(ref('Reading')) }),
  LocationData: object({ _id: id, ...location, contadores: array(ref('Counter')) }),
  ControllerData: object({ _id: id, ...controller, contadores: array(ref('Counter')), locais: array(ref('LocationData')) }),
  Session: object({ accessToken: text, refreshToken: text, userId: id }, ['accessToken', 'refreshToken', 'userId']),
  Error: object({ success: { type: 'boolean', example: false }, msg: { oneOf: [text, array(text)] }, message: text })
};

const requestBodies = {};
for (const name of ['Login', 'Register', 'UpdateUser', 'Location', 'CreateLocation', 'Controller',
  'CreateController', 'CreateCounter', 'EditCounter', 'CreateReading']) {
  const content = { 'application/json': { schema: ref(name) } };
  if (['Register', 'UpdateUser'].includes(name)) {
    content['multipart/form-data'] = { schema: { allOf: [ref(name),
      object({ image: { type: 'string', format: 'binary', description: 'Imagem até 2 MB' } })] } };
  }
  requestBodies[name] = { required: true, content };
}

const json = (description, schema) => ({ description, content: { 'application/json': { schema } } });
const data = (description, schema) => json(description, object({ ...result, data: schema }));
const responses = {
  Session: { ...json('Sessão iniciada', ref('Session')), headers: {
    'Set-Cookie': { description: 'Cookie jwt (HttpOnly, Secure, SameSite=None)', schema: text }
  } },
  Access: json('Novo token de acesso', object({ accessToken: text })),
  Message: json('Estado da sessão', object({ message: text })),
  Result: json('Operação concluída', object(result)),
  Users: json('Utilizadores por página', object({ success: result.success, data: array(ref('User')),
    page: integer, total: { type: 'integer' }, totalPages: { type: 'integer' } })),
  UserResult: data('Perfil', ref('User')),
  Locations: data('Locais', array(ref('LocationData'))),
  CreatedLocation: json('Local criado', object({ ...result, creat: ref('LocationData') })),
  LocationResult: data('Local', ref('LocationData')),
  Controllers: data('Controladores', array(ref('ControllerData'))),
  ControllerResult: data('Controlador', ref('ControllerData')),
  CounterResult: data('Contador', ref('Counter')),
  ReadingResult: data('Leitura', ref('Reading')),
  Error400: json('Dados inválidos ou erro de processamento', ref('Error')),
  Error401: json('Credenciais ou token em falta, inválidos ou expirados', ref('Error')),
  Error403: json('Sem autorização, operação impedida ou sessão revogada', ref('Error')),
  Error404: json('Recurso inexistente', ref('Error')),
  Error409: json('Email ou nome de utilizador já registado', ref('Error')),
  Error429: { description: 'Limite de pedidos excedido', content: { 'text/plain': { schema: text } } },
  Error500: json('Erro interno', ref('Error')),
  Error503: json('Serviço interno indisponível', ref('Error'))
};

export default {
  schemas, requestBodies, responses,
  securitySchemes: {
    bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Cola apenas o accessToken do login.' },
    jwtCookie: { type: 'apiKey', in: 'cookie', name: 'jwt', description: 'Gerido pelo navegador após o login.' }
  },
  parameters: {
    Id: { in: 'path', name: 'id', required: true, schema: id, description: 'Identificador MongoDB do recurso' },
    Page: { in: 'query', name: 'page', schema: { ...integer, default: 1 }, description: '50 registos por página' },
    Maintenance: { in: 'query', name: 'manuntencao', schema: { type: 'boolean' }, description: 'Vista de manutenção' },
    Month: { in: 'query', name: 'month', schema: { ...integer, maximum: 12 } },
    Year: { in: 'query', name: 'year', schema: { ...integer, minimum: 1000, maximum: 9999 } }
  }
};
