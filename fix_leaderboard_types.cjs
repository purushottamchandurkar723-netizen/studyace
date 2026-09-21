const fs = require('fs');
let content = fs.readFileSync('src/components/TeacherEngagementPanel.tsx', 'utf8');

content = content.replace(
  "const data = docSnap.data();",
  "const data = docSnap.data() as any;"
);

fs.writeFileSync('src/components/TeacherEngagementPanel.tsx', content);
