'use strict';

const fs = require('node:fs');
const path = require('node:path');

process.env.NODE_ENV = 'production';

const compiledServerPath = path.join(__dirname, 'dist-server', 'server.cjs');

if (fs.existsSync(compiledServerPath)) {
  require(compiledServerPath);
} else {
  const { register } = require('tsx/cjs/api');
  register();
  require('./server.ts');
}
