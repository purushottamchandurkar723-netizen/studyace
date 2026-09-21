const fs = require('fs');
const content = fs.readFileSync('src/components/LiveStudioModal.tsx', 'utf8');

// We will add the activePanel state and Doubts/Polls logic
let patched = content.replace(
  "const [isWhiteboardActive, setIsWhiteboardActive] = useState(false);",
  `const [isWhiteboardActive, setIsWhiteboardActive] = useState(false);
  const [activePanel, setActivePanel] = useState<'polls' | 'doubts' | null>(null);
  const [doubts, setDoubts] = useState<any[]>([]);
  const [doubtFilter, setDoubtFilter] = useState<'all' | 'pending' | 'academic'>('pending');
`
);

// We need to fetch doubts
patched = patched.replace(
  "setActivePoll(data.activePoll || null);",
  `setActivePoll(data.activePoll || null);`
);

fs.writeFileSync('src/components/LiveStudioModal.tsx', patched);
