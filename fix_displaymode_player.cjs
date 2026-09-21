const fs = require('fs');
let content = fs.readFileSync('src/components/LiveClassPlayer.tsx', 'utf8');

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

// Fix UI logic for main screen
content = content.replace(
  `presentation && presentation.slides && presentation.slides.length > 0 ? (`,
  `displayMode === 'presentation' && presentation && presentation.slides && presentation.slides.length > 0 ? (`
);

content = content.replace(
  `                 ) : (
                   <div className="text-center z-10">
                     <span className="material-symbols-outlined text-slate-400 text-6xl mb-4">present_to_all</span>
                     <p className="text-slate-400 font-medium">Waiting for teacher to share presentation...</p>
                   </div>
                 )
               )}
             </div>`,
  `                 ) : (
                   <video 
                     ref={videoRef}
                     autoPlay 
                     playsInline 
                     muted 
                     className="w-full h-full object-cover scale-x-[-1]"
                   />
                 )
               )}
             </div>`
);

// Fix PIP logic
content = content.replace(
  `{/* PIP Video */}`,
  `{/* PIP Video */}`
);

content = content.replace(
  `<div className="absolute top-4 left-4 w-48 h-32 bg-black rounded-xl overflow-hidden shadow-2xl border-2 border-white/20 z-20 pointer-events-none">`,
  `{displayMode === 'presentation' && presentation && presentation.slides && presentation.slides.length > 0 && (
              <div className="absolute top-4 left-4 w-48 h-32 bg-black rounded-xl overflow-hidden shadow-2xl border-2 border-white/20 z-20 pointer-events-none">`
);

content = content.replace(
  `                />
             </div>
           </div>
        ) : (
          <video `,
  `                />
             </div>
           )}
           </div>
        ) : (
          <video `
);


fs.writeFileSync('src/components/LiveClassPlayer.tsx', content);
