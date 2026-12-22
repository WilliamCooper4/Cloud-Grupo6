import mongoose from "mongoose";

try {
  const { DB_USER, DB_PASSWORD, DB_HOST, DB_NAME } = process.env;
  const uri = `mongodb://${DB_USER}:${DB_PASSWORD}@cluster0-shard-00-00.5nskp.mongodb.net:27017,cluster0-shard-00-01.5nskp.mongodb.net:27017,cluster0-shard-00-02.5nskp.mongodb.net:27017/${DB_NAME}?ssl=true&replicaSet=atlas-k6956v-shard-0&authSource=admin&appName=Cluster0`

  //const uri = `mongodb+srv://${DB_USER}:${DB_PASSWORD}@${DB_HOST}/${DB_NAME}?appName=cluster0`;
  await mongoose.connect(uri);
  console.log('connected to mongoDB');
} catch (error) {
  console.error('Error connecting to mongoDB', error.message);
  process.exit(1);
}

import { usersSchema } from './Users.models.js';
const User = mongoose.model('utilizadores', usersSchema);

import { avisoSchema } from "./avisos.models.js";
const Aviso = mongoose.model('avisos', avisoSchema);

import { localSchema } from './local.models.js';
const Local = mongoose.model('locals', localSchema)

import { controloSchema } from "./controlo.models.js";
const Controlo = mongoose.model('controlls', controloSchema)

import { counterSchema } from "./counters.models.js";
const Counter = mongoose.model('contadores', counterSchema)

import { leituraSchma } from "./leitura.models.js";
const Leitura = mongoose.model('leituras', leituraSchma)

export { User, Local, Controlo, Aviso, Counter, Leitura };
