const fs = require('fs');
let content = fs.readFileSync('src/components/LiveStudioModal.tsx', 'utf8');

// 1. Add imports
content = content.replace(
  "import { X, Video, Mic, MicOff, VideoOff, Play, Disc, GripHorizontal, FileText, Maximize } from 'lucide-react';",
  "import { X, Video, Mic, MicOff, VideoOff, Play, Disc, GripHorizontal, FileText, Maximize, Upload, ChevronLeft, ChevronRight, Plus } from 'lucide-react';"
);

// 2. Add state
content = content.replace(
  "const [activePanel, setActivePanel] = useState<'engagement' | null>(null);",
  `const [activePanel, setActivePanel] = useState<'engagement' | null>(null);
  const [presentation, setPresentation] = useState<{slides: any[], currentSlideIndex: number} | null>(null);`
);

// 3. Update onSnapshot
content = content.replace(
  "setIsWhiteboardActive(data.isWhiteboardActive || false);",
  `setIsWhiteboardActive(data.isWhiteboardActive || false);
        setPresentation(data.presentation || null);`
);

// 4. Add handler functions
const handlers = `
  const handleUploadPPT = async () => {
    const initialSlides = [
      { id: '1', type: 'image', url: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&q=80&w=1600' },
      { id: '2', type: 'image', url: 'https://images.unsplash.com/photo-1587620962725-abab7fe55159?auto=format&fit=crop&q=80&w=1600' },
      { id: '3', type: 'image', url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&q=80&w=1600' }
    ];
    await updateDoc(doc(db, 'liveClasses', cls.id), {
      presentation: {
        slides: initialSlides,
        currentSlideIndex: 0
      }
    });
  };

  const handleAddEmptySlide = async () => {
    if (!presentation || !presentation.slides) return;
    const newSlides = [...presentation.slides];
    const newIndex = presentation.currentSlideIndex + 1;
    newSlides.splice(newIndex, 0, { id: Date.now().toString(), type: 'empty' });
    await updateDoc(doc(db, 'liveClasses', cls.id), {
      presentation: {
        slides: newSlides,
        currentSlideIndex: newIndex
      },
      isWhiteboardActive: true
    });
  };

  const handleSlideChange = async (delta: number) => {
    if (!presentation || !presentation.slides) return;
    const newIndex = Math.max(0, Math.min(presentation.slides.length - 1, presentation.currentSlideIndex + delta));
    if (newIndex !== presentation.currentSlideIndex) {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        'presentation.currentSlideIndex': newIndex
      });
    }
  };
`;

content = content.replace(
  "const handleToggleLive = async () => {",
  handlers + "\n  const handleToggleLive = async () => {"
);

// 5. Replace Main Stage contents
const mainStageTarget = `               ) : (
                 <div className="text-center z-10">
                   <span className="material-symbols-outlined text-slate-400 text-6xl mb-4">present_to_all</span>
                   <p className="text-slate-500 font-medium">PowerPoint Presentation Area</p>
                 </div>
               )}`;

const mainStageReplacement = `               ) : (
                 presentation && presentation.slides && presentation.slides.length > 0 ? (
                   <div className="relative w-full h-full flex items-center justify-center bg-zinc-900">
                     {presentation.slides[presentation.currentSlideIndex].type === 'image' ? (
                       <img 
                         src={presentation.slides[presentation.currentSlideIndex].url} 
                         className="max-w-full max-h-full object-contain pointer-events-none"
                       />
                     ) : (
                       <div className="w-full h-full bg-white"></div>
                     )}
                     
                     <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-black/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10 z-20 pointer-events-auto">
                        <button onClick={() => handleSlideChange(-1)} disabled={presentation.currentSlideIndex === 0} className="p-2 text-white disabled:opacity-50 hover:bg-white/20 rounded-lg">
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <span className="text-white font-bold text-sm">
                          {presentation.currentSlideIndex + 1} / {presentation.slides.length}
                        </span>
                        <button onClick={() => handleSlideChange(1)} disabled={presentation.currentSlideIndex === presentation.slides.length - 1} className="p-2 text-white disabled:opacity-50 hover:bg-white/20 rounded-lg">
                          <ChevronRight className="w-5 h-5" />
                        </button>
                        <div className="w-px h-6 bg-white/20 mx-2"></div>
                        <button onClick={handleAddEmptySlide} className="p-2 text-white hover:bg-white/20 rounded-lg flex items-center gap-1" title="Add Empty Slide">
                          <Plus className="w-5 h-5" />
                        </button>
                     </div>
                   </div>
                 ) : (
                   <div className="text-center z-10 flex flex-col items-center">
                     <span className="material-symbols-outlined text-slate-400 text-6xl mb-4">present_to_all</span>
                     <p className="text-slate-400 font-medium mb-6">No presentation loaded</p>
                     <button onClick={handleUploadPPT} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center gap-2 transition-colors pointer-events-auto">
                       <Upload className="w-5 h-5" /> Upload PPT
                     </button>
                   </div>
                 )
               )}`;

content = content.replace(mainStageTarget, mainStageReplacement);

// 6. PIP Video for Teacher when Live
const pipTarget = `{/* PIP Video for Teacher when Live */}`;
const pipReplacement = `{/* PIP Video for Teacher when Live */}
            {isLive && videoEnabled && (
              <div className="absolute top-20 left-6 w-48 h-32 bg-black rounded-xl overflow-hidden shadow-2xl border-2 border-white/20 z-40 pointer-events-none">
                <video 
                  ref={videoRef}
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              </div>
            )}`;

content = content.replace(pipTarget, pipReplacement);

fs.writeFileSync('src/components/LiveStudioModal.tsx', content);
