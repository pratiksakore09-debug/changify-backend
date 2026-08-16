const fs = require('fs');
const path = require('path');

const serverFile = path.join(__dirname, 'server.js');
let code = fs.readFileSync(serverFile, 'utf8');

// 1. Make all route handlers async
code = code.replace(/app\.(post|get|put|delete)\(([^,]+),\s*(?:([^,]+),\s*)?(?:([^,]+),\s*)?\(req, res\)\s*=>\s*\{/g, (match, method, path, m1, m2) => {
    let out = `app.${method}(${path}, `;
    if (m1) out += `${m1}, `;
    if (m2) out += `${m2}, `;
    out += `async (req, res) => {`;
    return out;
});

// 2. Add await to db.prepare().get/all/run()
code = code.replace(/db\.prepare\(([^)]+)\)\.(get|all|run)\(([^)]*)\)/g, 'await db.prepare($1).$2($3)');

// 3. Handle chained property accesses
code = code.replace(/await db\.prepare\(([^)]+)\)\.get\(([^)]*)\)\.([a-zA-Z0-9_]+)/g, '(await db.prepare($1).get($2)).$3');

fs.writeFileSync(serverFile, code);
console.log('Conversion script finished.');
