const fs = require('fs');

let content = fs.readFileSync('server.ts', 'utf8');

// Remove the `async function startServer() {` and `const PORT = 3000;`
content = content.replace(/async function startServer\(\) \{/, '');
content = content.replace(/  const PORT = 3000;\n/, '');

// Replace the tail of the file
const toReplace = `  // Vite integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(\`Server running on http://localhost:\${PORT}\`);
  });
}

startServer();`;

const replacement = `
if (process.env.VERCEL) {
  // Export for Vercel Serverless environment
  // We use module.exports or export default depending on setup
  // Since package.json is type: module, we can use export default
}

export default app;

if (!process.env.VERCEL) {
  // Vite integration and standard server start
  async function startViteAndListen() {
    if (process.env.NODE_ENV !== "production") {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), "dist");
      app.use(express.static(distPath));
      app.get("*", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
    app.listen(PORT, "0.0.0.0", () => {
      console.log(\`Server running on http://localhost:\${PORT}\`);
    });
  }
  startViteAndListen();
}`;

content = content.replace(toReplace, replacement);
fs.writeFileSync('server.ts', content);
