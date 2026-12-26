import bcrypt from 'bcryptjs';

export default {
  registered: () => 'Register completed :)',
  updated: () => 'Profile changes completed :)',
  deleted: () => 'Good By :(',
  hash: ({ password }) => bcrypt.hash(password, 10),
  compare: ({ password, hash }) => bcrypt.compare(password, hash)
};
