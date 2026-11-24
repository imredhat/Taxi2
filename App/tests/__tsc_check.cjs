const {execFileSync} = require('child_process');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
let out = '', code = 0;
try {
  out = execFileSync(process.execPath, [path.join(root, 'node_modules/typescript/bin/tsc'), '--noEmit'], {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024});
} catch (e) {
  code = e.status == null ? -1 : e.status;
  out = (e.stdout || '') + (e.stderr || '');
}
fs.writeFileSync(path.join(root, 'tests', '__tsc_check_result.txt'), 'EXIT=' + code + '\n' + out);
