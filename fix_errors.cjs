const fs = require('fs');

// Fix LiveStudioModal
let liveStudio = fs.readFileSync('src/components/LiveStudioModal.tsx', 'utf8');
liveStudio = liveStudio.replace(
  "const [activePanel, setActivePanel] = useState<'polls' | 'doubts' | null>(null);",
  "const [activePanel, setActivePanel] = useState<'engagement' | null>(null);"
);
fs.writeFileSync('src/components/LiveStudioModal.tsx', liveStudio);

// Fix StudentDoubtsPanel
let stdDoubts = fs.readFileSync('src/components/StudentDoubtsPanel.tsx', 'utf8');
stdDoubts = stdDoubts.replace(
  "...doc.data()",
  "...(doc.data() as any)"
);
fs.writeFileSync('src/components/StudentDoubtsPanel.tsx', stdDoubts);

// Fix TeacherEngagementPanel
let tchrEngage = fs.readFileSync('src/components/TeacherEngagementPanel.tsx', 'utf8');
tchrEngage = tchrEngage.replace(
  "...docSnap.data()",
  "...(docSnap.data() as any)"
);
fs.writeFileSync('src/components/TeacherEngagementPanel.tsx', tchrEngage);
