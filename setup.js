const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

function runCommand(command, dirDescription, cwd) {
  console.log(`========================================`);
  console.log(`Running: ${command}`);
  console.log(`========================================`);
  
  try {
    execSync(command, {
      cwd: path.resolve(__dirname, cwd),
      shell: true,
      stdio: 'inherit'
    });
  } catch (error) {
    console.error(`Error executing command in ${dirDescription}`);
    process.exit(1);
  }
}

console.log("Starting first-time configuration...");

const pythonServerDir = 'python_server';
const pythonServerPath = path.resolve(__dirname, pythonServerDir);

if (fs.existsSync(path.join(pythonServerPath, 'package.json'))) {
  runCommand('npm install', 'Client node dependencies', pythonServerDir);
}

const venvPath = path.join(pythonServerPath, '.venv');
if (!fs.existsSync(venvPath)) {
  console.log("\nCreating Python virtual environment (.venv)...");
  runCommand('python -m venv .venv', 'Creating .venv', pythonServerDir);
} else {
  console.log("\nVirtual environment (.venv) already exists.");
}

const isWindows = os.platform() === 'win32';
const pipExecutable = isWindows 
  ? path.join('.venv', 'Scripts', 'pip') 
  : path.join('.venv', 'bin', 'pip');

if (fs.existsSync(path.join(pythonServerPath, 'requirements.txt'))) {
  runCommand(`${pipExecutable} install -r requirements.txt`, 'Python .venv pip dependencies', pythonServerDir);
} else {
  console.log(`No requirements.txt found in ${pythonServerDir}, skipping pip install.`);
}

console.log("\nSetup complete! Everything is configured inside the environment.");