const fs = require('fs');
let content = fs.readFileSync('src/context/SettingsContext.tsx', 'utf8');

if (!content.includes('liveClassesEnabled: boolean')) {
    content = content.replace('notesEnabled: boolean;', 'liveClassesEnabled: boolean;\n  lecturesEnabled: boolean;\n  notesEnabled: boolean;');
    content = content.replace('notesEnabled: true,', 'liveClassesEnabled: true,\n  lecturesEnabled: true,\n  notesEnabled: true,');
}

fs.writeFileSync('src/context/SettingsContext.tsx', content);
