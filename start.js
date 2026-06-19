const { spawn } = require('child_process');
const path = require('path');

function runService(name, command, args, dir) {
  console.log(`[${name}] Starting...`);
  
  const processItem = spawn(command, args, {
    cwd: path.resolve(__dirname, dir),
    shell: true,
    stdio: 'inherit'
  });

  processItem.on('error', (err) => {
    console.error(`[${name}] Failed to start:`, err);
  });

  processItem.on('close', (code) => {
    console.log(`[${name}] Process exited with code ${code}`);
    globalProcessCleanup();
  });

  return processItem;
}

const rustProcess = runService('rust-hardware', 'cargo', ['run', '--release'], 'rust_hardware');

const isWindows = process.platform === 'win32';
const pythonCmd = isWindows
  ? '.venv\\Scripts\\activate && uvicorn main:app --reload' 
  : 'source .venv/bin/activate && uvicorn main:app --reload';
const pythonProcess = runService('python-server', pythonCmd, [], 'python_server');

function globalProcessCleanup() {
  process.stdout.write('\n');
  console.log('\nShutting down all services gracefully...');
  try { rustProcess.kill('SIGINT'); } catch(e) {}
  try { pythonProcess.kill('SIGINT'); } catch(e) {}
  console.log('');
  process.exit();
}

process.on('SIGINT', globalProcessCleanup);
process.on('SIGTERM', globalProcessCleanup);