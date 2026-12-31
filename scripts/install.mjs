import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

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

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function main() {
  const argv = process.argv.slice(2);
  const shouldBuild =
    argv.includes('--build') ||
    !fs.existsSync(path.join(rootDir, 'dist', 'mcp-server.mjs')) ||
    !fs.existsSync(path.join(rootDir, 'dist', 'app.html'));

  if (shouldBuild) {
    console.log('[install] Building agy-todo...');
    execFileSync(process.execPath, [path.join(rootDir, 'scripts', 'build.mjs')], {
      cwd: rootDir,
      stdio: 'inherit',
    });
  }

  const targetDir = parseTargetDir(argv);
  fs.mkdirSync(targetDir, { recursive: true });

  // Copy static plugin bundle files.
  const filesToCopy = ['plugin.json', 'LICENSE', 'README.md', 'README.zh-CN.md', 'CHANGELOG.md'];
  for (const name of filesToCopy) {
    const src = path.join(rootDir, name);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(targetDir, name));
    }
  }

  const dirsToCopy = ['dist', 'assets', 'rules', 'skills', 'docs'];
  for (const name of dirsToCopy) {
    const src = path.join(rootDir, name);
    const dst = path.join(targetDir, name);
    if (fs.existsSync(src)) {
      fs.rmSync(dst, { recursive: true, force: true });
      copyDir(src, dst);
    }
  }

  // Generate portable mcp_config.json using the current Node binary.
  const nodeCmd = process.execPath.replace(/\\/g, '/');
  const mcpConfig = {
    mcpServers: {
      todo: {
        command: nodeCmd,
        args: ['${PLUGIN_ROOT}/dist/mcp-server.mjs', '--data-dir=${PLUGIN_DATA}'],
        tools: {
          todo_open: { eager: true },
          todo_list: { eager: true },
          todo_add: { eager: true },
        },
      },
    },
  };
  fs.writeFileSync(
    path.join(targetDir, 'mcp_config.json'),
    JSON.stringify(mcpConfig, null, 2) + '\n',
    'utf8',
  );

  console.log(`[install] Installed agy-todo to: ${targetDir}`);
  console.log(`[install] Node command: ${nodeCmd}`);
  console.log('[install] User data in ${PLUGIN_DATA} is preserved across upgrades.');
  console.log('[install] Restart Antigravity or refresh MCP Servers if the sidebar entry does not appear immediately.');
}

main();
