'use strict';

const mongoose = require('mongoose');
const config = require('./config');
const { createApp } = require('./app');

async function main() {
  config.requireEnv('JWT_SECRET', 'MONGODB_URI');
  await mongoose.connect(config.mongoUri);
  const app = createApp({ db: mongoose.connection });
  // Unique indexes are part of the contract, so finish building them before serving.
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.init()));
  const server = app.listen(config.port, () => {
    console.log(`stayfund-api listening on port ${config.port}`);
  });
  server.on('error', fail);
}

function fail(error) {
  console.error(error.message);
  process.exit(1);
}

main().catch(fail);
