const fs = require('fs');

let content = fs.readFileSync('server.ts', 'utf8');

// We need to move `const app = express();` and middlewares outside `startServer()`.
// Since the file might be complex, the easiest way is to wrap the Vite server part
// in a conditional and export the app.

// Remove the `async function startServer() {` wrapping
content = content.replace(/async function startServer\(\) \{/, '');

// Remove the duplicate PORT
content = content.replace(/  const PORT = 3000;\n/, '');

// Find the vite integration block at the end
const viteBlockRegex = /\/\/ Vite integration[\s\S]*\}\nstartServer\(\);\n?$/m;
const match = content.match(viteBlockRegex);

if (match) {
  const newEnding = `
if (process.env.VERCEL) {
  // Export for Vercel Serverless environment
  export default app;
} else {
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
}
`;
  content = content.replace(viteBlockRegex, newEnding);
}

fs.writeFileSync('server.ts', content);
