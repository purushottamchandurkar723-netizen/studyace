const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

// Revert PORT logic at the top
content = content.replace(
  /\/\/ Fallback to auto-detecting the PORT injected by Vercel\/Cloud Run\nconst PORT = process.env\.PORT \|\| 3000;\n/,
  ''
);

// Add PORT inside the local listen block
content = content.replace(
  /app\.listen\(PORT, "0\.0\.0\.0", \(\) => \{/,
  `const PORT = 3000;\n    app.listen(PORT, "0.0.0.0", () => {`
);

// Also remove process.env.PORT from APP_URL fallback
content = content.replace(
  /process\.env\.APP_URL = \`http:\/\/localhost:\$\{PORT\}\`;/,
  `process.env.APP_URL = \`http://localhost:3000\`;`
);

fs.writeFileSync('server.ts', content);
