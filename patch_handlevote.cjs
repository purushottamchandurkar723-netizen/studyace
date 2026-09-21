const fs = require('fs');
let content = fs.readFileSync('src/components/LiveClassPlayer.tsx', 'utf8');

content = content.replace(
  "userId: user.uid,",
  "userId: user.uid,\n        userName: profile.name || 'Student',"
);

fs.writeFileSync('src/components/LiveClassPlayer.tsx', content);
