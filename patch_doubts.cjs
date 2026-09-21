const fs = require('fs');
let content = fs.readFileSync('src/components/LiveClassPlayer.tsx', 'utf8');

const target = `{activePanel === 'doubts' && (
              <div className="flex-1 p-6 flex flex-col items-center justify-center text-center">
                <HelpCircle className="w-12 h-12 mx-auto mb-4 text-ink3 opacity-50" />
                <h3 className="font-black text-ink text-lg mb-2">Doubts</h3>
                <p className="text-ink3 text-sm">Ask questions and clear your doubts here.</p>
                <button className="mt-6 px-6 py-3 bg-indigo-600 text-white font-bold rounded-xl w-full hover:bg-indigo-700 transition-colors">Ask a Doubt</button>
              </div>
            )}`;

const replacement = `{activePanel === 'doubts' && (
              <div className="flex-1 flex flex-col relative h-full">
                <StudentDoubtsPanel classId={cls.id} />
              </div>
            )}`;

content = content.replace(target, replacement);
fs.writeFileSync('src/components/LiveClassPlayer.tsx', content);
