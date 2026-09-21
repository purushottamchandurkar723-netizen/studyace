const fs = require('fs');
let content = fs.readFileSync('src/components/LiveClassPlayer.tsx', 'utf8');

content = content.replace(
  "import LiveChat from './LiveChat';",
  "import LiveChat from './LiveChat';\nimport PollComponent from './PollComponent';\nimport StudentDoubtsPanel from './StudentDoubtsPanel';"
);

// We replace the AnimatePresence that renders the top Poll Overlay
content = content.replace(
  /\{\/\* Top Poll Overlay \*\/\}[\s\S]*?\{\/\* Side Panel for Chat\/Doubts\/Notes \*\/\}/,
  `{/* Center Poll Overlay */}
      <AnimatePresence>
        {activePoll && (
          <PollComponent
            activePoll={activePoll}
            pollResults={pollResults}
            myVote={myVote}
            hasVoted={hasVoted}
            onVote={handleVote}
          />
        )}
      </AnimatePresence>
      {/* Side Panel for Chat/Doubts/Notes */}`
);

// We replace the doubts content with the StudentDoubtsPanel
content = content.replace(
  /\{activePanel === 'doubts' && \([\s\S]*?\<\/\div\>\n\s*\)\}/,
  `{activePanel === 'doubts' && (
              <div className="flex-1 flex flex-col relative h-full">
                <StudentDoubtsPanel classId={cls.id} />
              </div>
            )}`
);

fs.writeFileSync('src/components/LiveClassPlayer.tsx', content);
