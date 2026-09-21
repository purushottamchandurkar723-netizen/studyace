const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

const targetFallback = `    if (params.model === "gemini-2.5-flash") {
      modelsToTry = [
        "gemini-2.5-flash", 
        "gemini-1.5-flash", 
        "gemini-1.5-flash-8b", 
        "gemini-1.5-pro"
      ];
    }`;

const replFallback = `    // Update fallback models for @google/genai SDK
    if (params.model === "gemini-2.5-flash" || params.model === "gemini-2.0-flash") {
      modelsToTry = [
        "gemini-2.0-flash",
        "gemini-2.5-flash",
        "gemini-1.5-flash"
      ];
    }`;

content = content.replace(targetFallback, replFallback);

// Also change the default model hardcodes
content = content.replace(/model: "gemini-2\.5-flash",/g, 'model: "gemini-2.0-flash",');
content = content.replace(/const modelName = "gemini-2\.5-flash";/g, 'const modelName = "gemini-2.0-flash";');

fs.writeFileSync('server.ts', content);
