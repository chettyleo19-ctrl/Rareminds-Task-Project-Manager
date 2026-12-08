const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');
const mongoose = require('mongoose');

let mongodProc = null;
let tempDir = null;

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });

const startTestDatabase = async () => {
  if (process.env.TEST_MONGO_URI) {
    await mongoose.connect(process.env.TEST_MONGO_URI);
    return process.env.TEST_MONGO_URI;
  }

  const port = await getFreePort();
  const baseTmp = path.join(__dirname, '..', '.tmp-test-db');
  fs.mkdirSync(baseTmp, { recursive: true });
  tempDir = fs.mkdtempSync(path.join(baseTmp, 'run-'));

  let logs = '';
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for mongod on port ${port}. Logs:\n${logs.slice(-1500)}`));
    }, 20000);

    mongodProc = spawn(
      'mongod',
      ['--dbpath', tempDir, '--port', String(port), '--bind_ip', '127.0.0.1']
    );

    const onData = (chunk) => {
      logs += chunk.toString();
      if (logs.includes('Waiting for connections')) {
        clearTimeout(timer);
        resolve();
      }
    };

    mongodProc.stdout.on('data', onData);
    mongodProc.stderr.on('data', onData);
    mongodProc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    mongodProc.on('exit', (code) => {
      if (code !== null && !logs.includes('Waiting for connections')) {
        clearTimeout(timer);
        reject(new Error(`mongod exited early with code ${code}. Logs:\n${logs.slice(-1500)}`));
      }
    });
  });

  const uri = `mongodb://127.0.0.1:${port}/ctm_test`;
  await mongoose.connect(uri);
  return uri;
};

const clearTestDatabase = async () => {
  const { collections } = mongoose.connection;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
};

const stopTestDatabase = async () => {
  await mongoose.disconnect();
  if (mongodProc) {
    await new Promise((resolve) => {
      mongodProc.once('exit', resolve);
      mongodProc.kill();
      setTimeout(resolve, 2000);
    });
    mongodProc = null;
  }
  if (tempDir && fs.existsSync(tempDir)) {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore Windows file lock cleanup race
    }
    tempDir = null;
  }
};

module.exports = { startTestDatabase, clearTestDatabase, stopTestDatabase };
