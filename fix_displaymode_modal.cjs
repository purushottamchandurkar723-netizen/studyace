const fs = require('fs');
let content = fs.readFileSync('src/components/LiveStudioModal.tsx', 'utf8');

// Add displayMode state
content = content.replace(
  "const [presentation, setPresentation] = useState<{slides: any[], currentSlideIndex: number} | null>(null);",
  "const [presentation, setPresentation] = useState<{slides: any[], currentSlideIndex: number} | null>(null);\n  const [displayMode, setDisplayMode] = useState<'camera' | 'presentation'>('presentation');"
);

// Add to snapshot
content = content.replace(
  "setPresentation(data.presentation || null);",
  "setPresentation(data.presentation || null);\n        setDisplayMode(data.displayMode || 'presentation');"
);

// Toggle function
const toggleFunc = `
  const toggleDisplayMode = async () => {
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        displayMode: displayMode === 'camera' ? 'presentation' : 'camera'
      });
    } catch(e) {
      console.error(e);
    }
  };
`;
content = content.replace(
  "const handleUserActivity = () => {",
  toggleFunc + "\n  const handleUserActivity = () => {"
);

// Fix UI logic for main screen
content = content.replace(
  `presentation && presentation.slides && presentation.slides.length > 0 ? (`,
  `displayMode === 'presentation' && presentation && presentation.slides && presentation.slides.length > 0 ? (`
);

content = content.replace(
  `                 ) : (
                   <div className="text-center z-10 flex flex-col items-center">
                     <span className="material-symbols-outlined text-slate-400 text-6xl mb-4">present_to_all</span>
                     <p className="text-slate-400 font-medium mb-6">No presentation loaded</p>
                     <div className="flex items-center gap-4 pointer-events-auto">
                       <button onClick={handleUploadPPT} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center gap-2 transition-colors">
                         <Upload className="w-5 h-5" /> Upload PPT
                       </button>
                       <button onClick={async () => {
                          await updateDoc(doc(db, 'liveClasses', cls.id), {
                            presentation: {
                              slides: [{ id: Date.now().toString(), type: 'empty' }],
                              currentSlideIndex: 0
                            },
                            isWhiteboardActive: true
                          });
                       }} className="px-6 py-3 bg-white text-indigo-600 border-2 border-indigo-100 hover:border-indigo-200 font-bold rounded-xl flex items-center gap-2 transition-colors">
                         <Plus className="w-5 h-5" /> Empty Slide
                       </button>
                     </div>
                   </div>
                 )
               )}`,
  `                 ) : (
                   <video 
                     ref={videoRef}
                     autoPlay 
                     playsInline 
                     muted 
                     className="w-full h-full object-cover scale-x-[-1] pointer-events-none"
                   />
                 )
               )}`
);

// Add button to bottom controls
const targetBtn = `<button 
                          onClick={toggleWhiteboard}`;
const replacementBtn = `<button 
                          onClick={toggleDisplayMode}
                          className="p-3 rounded-xl transition-all flex items-center gap-2 text-xs font-black uppercase tracking-widest bg-white/20 text-white/70 hover:bg-white/30 hover:text-white"
                          title="Switch View"
                        >
                          <Maximize className="w-5 h-5" />
                          <span className="hidden sm:inline">{displayMode === 'camera' ? 'Show PPT' : 'Show Camera'}</span>
                        </button>
                        <button 
                          onClick={toggleWhiteboard}`;
content = content.replace(targetBtn, replacementBtn);

fs.writeFileSync('src/components/LiveStudioModal.tsx', content);
