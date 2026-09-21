const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

const targetEnv = `import dotenv from "dotenv";`;
const replEnv = `import dotenv from "dotenv";

// Fallback to auto-detecting the PORT injected by Vercel/Cloud Run
const PORT = process.env.PORT || 3000;
// Fallback APP_URL initialization if missing
if (!process.env.APP_URL) {
  process.env.APP_URL = \`http://localhost:\${PORT}\`;
}
`;

content = content.replace(targetEnv, replEnv);
fs.writeFileSync('server.ts', content);
