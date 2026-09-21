const fs = require('fs');
let content = fs.readFileSync('src/components/PlannerChat.tsx', 'utf8');

content = content.replace(
  "import { cn } from '../lib/utils';",
  "import { cn, loadItem, saveItem } from '../lib/utils';"
);

content = content.replace(
  "const saved = localStorage.getItem('vidypath_planner_chat');",
  "const saved = loadItem<Message[]>('vidypath_planner_chat', null as any);"
);

content = content.replace(
  /if \(saved\) \{\n\s*try \{ return JSON\.parse\(saved\); \} catch \(e\) \{\}\n\s*\}/,
  "if (saved && Array.isArray(saved)) {\n      return saved;\n    }"
);

content = content.replace(
  "localStorage.setItem('vidypath_planner_chat', JSON.stringify(messages));",
  "saveItem('vidypath_planner_chat', messages);"
);

fs.writeFileSync('src/components/PlannerChat.tsx', content);
