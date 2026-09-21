const fs = require('fs');
let content = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

content = content.replace(/subject: newClassSubject,/g, 'subject: newClassSubj,');

fs.writeFileSync('src/components/AdminDashboard.tsx', content);
