const { spawn } = require('child_process');

const isWindows = process.platform === 'win32';

const backendCommand = isWindows ? 'npm.cmd' : 'npm';
const expoCommand = isWindows ? 'npx.cmd' : 'npx';

const children = [];

const startProcess = (command, args, name) => {
  const child = spawn(command, args, {
    stdio: 'inherit',
    shell: false,
  });

  child.on('exit', (code, signal) => {
    if (code === 0 || signal) {
      return;
    }

    console.error(`${name} exited with code ${code}`);
    process.exit(code ?? 1);
  });

  children.push(child);
  return child;
};

const shutdown = () => {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
};

process.on('SIGINT', () => {
  shutdown();
  process.exit(0);
});

process.on('SIGTERM', () => {
  shutdown();
  process.exit(0);
});

startProcess(backendCommand, ['--prefix', 'backend', 'run', 'dev'], 'backend');
startProcess(expoCommand, ['expo', 'start'], 'expo');