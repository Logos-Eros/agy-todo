import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function parseTargetDir(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--target=')) {
      const value = arg.slice('--target='.length).trim();
      if (value) return path.resolve(value);
    } else if (arg === '--target' && argv[i + 1]) {
      return path.resolve(argv[i + 1].trim());
    }
  }
  return path.join(os.homedir(), '.gemini', 'config', 'plugins', 'agy-todo');
}

function main() {
  const targetDir = parseTargetDir(process.argv.slice(2));
  if (!fs.existsSync(targetDir)) {
    console.log(`[uninstall] Nothing to remove at: ${targetDir}`);
    return;
  }
  fs.rmSync(targetDir, { recursive: true, force: true });
  console.log(`[uninstall] Removed plugin directory: ${targetDir}`);
  console.log('[uninstall] Your personal data directory (${PLUGIN_DATA}) was kept untouched.');
}

main();
