const fs = require('fs');
let content = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

content = content.replace(/import \{ \n  ArrowLeft,/, "import { \n  ArrowLeft, Brain,");
fs.writeFileSync('src/components/AdminDashboard.tsx', content);
