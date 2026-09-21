const fs = require('fs');
let content = fs.readFileSync('src/components/Home.tsx', 'utf8');

// Add settings to Home
if (!content.includes('const { settings } = useSettings();')) {
    content = content.replace('const { profile, user } = useAuth();', 'const { profile, user } = useAuth();\n  const { settings } = useSettings();');
    
    // Add import
    content = content.replace('import { useAuth } from \'../context/AuthContext\';', 'import { useAuth } from \'../context/AuthContext\';\nimport { useSettings } from \'../context/SettingsContext\';');
}

// Wrap live classes
content = content.replace(
  `{/* Live Classes Banner */}
      {liveClasses.filter(c => c.isStreaming).length > 0 && (`,
  `{/* Live Classes Banner */}
      {settings.liveClassesEnabled && liveClasses.filter(c => c.isStreaming).length > 0 && (`
);

content = content.replace(
  `{/* Scheduled Live Classes Section */}
      {liveClasses.filter(c => !c.isStreaming).length > 0 && (`,
  `{/* Scheduled Live Classes Section */}
      {settings.liveClassesEnabled && liveClasses.filter(c => !c.isStreaming).length > 0 && (`
);

fs.writeFileSync('src/components/Home.tsx', content);
