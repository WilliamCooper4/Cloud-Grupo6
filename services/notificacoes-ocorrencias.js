export default {
  registered: () => 'Register completed :)',
  updated: () => 'Profile changes completed :)',
  deleted: () => 'Good By :(',
  // Preserve the existing placeholder responses until persistence is implemented.
  warnings: ({ method }) => method === 'GET' ? 200 : 201,
  tickets: ({ method, id }) => method === 'GET' && !id ? 200 : 501
};
