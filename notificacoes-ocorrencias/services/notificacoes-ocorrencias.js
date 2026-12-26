export default {
  // Preserve the existing placeholder responses until persistence is implemented.
  warnings: ({ method }) => method === 'GET' ? 200 : 201,
  tickets: ({ method, id }) => method === 'GET' && !id ? 200 : 501
};
