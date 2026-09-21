const fs = require('fs');
let content = fs.readFileSync('src/components/LiveClassPlayer.tsx', 'utf8');

// Add import
content = content.replace(
  "import StudentDoubtsPanel from './StudentDoubtsPanel';",
  "import StudentDoubtsPanel from './StudentDoubtsPanel';\nimport Whiteboard from './Whiteboard';"
);

// Add state
content = content.replace(
  "const [presentation, setPresentation] = useState<{slides: any[], currentSlideIndex: number} | null>(null);",
  "const [presentation, setPresentation] = useState<{slides: any[], currentSlideIndex: number} | null>(null);\n  const [isWhiteboardActive, setIsWhiteboardActive] = useState(false);"
);

// Add to snapshot
content = content.replace(
  "setPresentation(data.presentation || null);",
  "setPresentation(data.presentation || null);\n        setIsWhiteboardActive(data.isWhiteboardActive || false);"
);

// Render Whiteboard overlay
const target = `{/* Center Poll Overlay */}`;
const replacement = `{/* Whiteboard Overlay */}
      {isWhiteboardActive && (
        <div className="absolute inset-0 z-30 pointer-events-none">
          <Whiteboard classId={cls.id} isTeacher={false} onClose={() => {}} transparent={true} />
        </div>
      )}

      {/* Center Poll Overlay */}`;

content = content.replace(target, replacement);

fs.writeFileSync('src/components/LiveClassPlayer.tsx', content);
