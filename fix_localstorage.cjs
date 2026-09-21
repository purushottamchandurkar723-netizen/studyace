const fs = require('fs');
let content = fs.readFileSync('src/components/StudyPlanner.tsx', 'utf8');

// Update imports
content = content.replace(
  "import { cn, loadItem } from '../lib/utils';",
  "import { cn, loadItem, saveItem } from '../lib/utils';"
);

// Fix setItems
content = content.replace(
  /localStorage\.setItem\('vidyaguru_weekly_plan',\s*JSON\.stringify\(data\.weeklyPlan\)\);/g,
  "saveItem('vidyaguru_weekly_plan', data.weeklyPlan);"
);

content = content.replace(
  /localStorage\.setItem\('vidyaguru_agent_feedback',\s*data\.agentFeedback \|\| ''\);/g,
  "saveItem('vidyaguru_agent_feedback', data.agentFeedback || '');"
);

content = content.replace(
  /localStorage\.setItem\('vidyaguru_weekly_plan',\s*JSON\.stringify\(newPlan\)\);/g,
  "saveItem('vidyaguru_weekly_plan', newPlan);"
);

fs.writeFileSync('src/components/StudyPlanner.tsx', content);
