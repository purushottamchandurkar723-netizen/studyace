const fs = require('fs');
let content = fs.readFileSync('src/components/LiveClassPlayer.tsx', 'utf8');

const targetState = `  const [activePanel, setActivePanel] = useState<'chat' | 'doubts' | 'notes' | null>(null);`;
const replacementState = `  const [activePanel, setActivePanel] = useState<'chat' | 'doubts' | 'notes' | 'resources' | null>(null);
  const [resources, setResources] = useState<any[]>([]);`;

if (!content.includes('resources\' | null')) {
    content = content.replace(targetState, replacementState);
}

const targetSnap = `setIsWhiteboardActive(data.isWhiteboardActive || false);`;
const replacementSnap = `setIsWhiteboardActive(data.isWhiteboardActive || false);
        setResources(data.resources || []);`;

if (!content.includes('setResources(data.resources')) {
    content = content.replace(targetSnap, replacementSnap);
}

const targetPanelHead = `{activePanel === 'notes' && <><FileText className="w-5 h-5" /> Notes</>}`;
const replacementPanelHead = `{activePanel === 'notes' && <><FileText className="w-5 h-5" /> Notes</>}
                {activePanel === 'resources' && <><FileText className="w-5 h-5" /> Resources</>}`;
content = content.replace(targetPanelHead, replacementPanelHead);

const targetPanelBody = `{activePanel === 'notes' && (
              <div className="flex-1 p-6 flex flex-col h-full bg-amber-50/50">
                <textarea 
                  className="flex-1 w-full bg-transparent resize-none outline-none text-ink placeholder:text-ink3 font-medium text-sm leading-relaxed" 
                  placeholder="Jot down personal notes during the lecture. These are private to you..."
                ></textarea>
              </div>
            )}`;
const replacementPanelBody = `{activePanel === 'notes' && (
              <div className="flex-1 p-6 flex flex-col h-full bg-amber-50/50">
                <textarea 
                  className="flex-1 w-full bg-transparent resize-none outline-none text-ink placeholder:text-ink3 font-medium text-sm leading-relaxed" 
                  placeholder="Jot down personal notes during the lecture. These are private to you..."
                ></textarea>
              </div>
            )}
            
            {activePanel === 'resources' && (
              <div className="flex-1 p-6 overflow-y-auto space-y-4">
                {resources.length === 0 ? (
                  <div className="text-center text-ink3 mt-10">No resources uploaded by the teacher yet.</div>
                ) : (
                  resources.map((r, i) => (
                    <a key={i} href={r.url} target="_blank" rel="noreferrer" className="block p-4 border border-border rounded-xl hover:border-indigo-500 bg-surface2 transition-all group">
                      <div className="font-bold text-ink group-hover:text-indigo-600 transition-colors">{r.title}</div>
                      <div className="text-xs text-ink3 mt-1 break-all">{r.url}</div>
                    </a>
                  ))
                )}
              </div>
            )}`;

content = content.replace(targetPanelBody, replacementPanelBody);

const targetBtn = `<button 
                onClick={() => setActivePanel(activePanel === 'notes' ? null : 'notes')} 
                className={\`flex items-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl transition-colors \${activePanel === 'notes' ? 'bg-indigo-600 text-white' : 'text-white/80 hover:bg-white/20'}\`}
              >
                <FileText className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Notes</span>
              </button>`;

const replacementBtn = `<button 
                onClick={() => setActivePanel(activePanel === 'notes' ? null : 'notes')} 
                className={\`flex items-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl transition-colors \${activePanel === 'notes' ? 'bg-indigo-600 text-white' : 'text-white/80 hover:bg-white/20'}\`}
              >
                <FileText className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Notes</span>
              </button>
              <button 
                onClick={() => setActivePanel(activePanel === 'resources' ? null : 'resources')} 
                className={\`flex items-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl transition-colors \${activePanel === 'resources' ? 'bg-indigo-600 text-white' : 'text-white/80 hover:bg-white/20'}\`}
              >
                <FileText className="w-5 h-5" />
                <span className="hidden sm:block text-xs font-bold uppercase tracking-widest">Resources</span>
              </button>`;
content = content.replace(targetBtn, replacementBtn);

fs.writeFileSync('src/components/LiveClassPlayer.tsx', content);
