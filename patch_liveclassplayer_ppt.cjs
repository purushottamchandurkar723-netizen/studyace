const fs = require('fs');
let content = fs.readFileSync('src/components/LiveClassPlayer.tsx', 'utf8');

// 1. Add presentation state
content = content.replace(
  "const [isChatEnabled, setIsChatEnabled] = useState(true);",
  `const [isChatEnabled, setIsChatEnabled] = useState(true);
  const [presentation, setPresentation] = useState<{slides: any[], currentSlideIndex: number} | null>(null);`
);

// 2. Fetch presentation
content = content.replace(
  "setIsChatEnabled(data.isChatEnabled !== false);",
  `setIsChatEnabled(data.isChatEnabled !== false);
        setPresentation(data.presentation || null);`
);

// 3. Update the Video Player / Main Stage block
const videoTarget = `{/* Video Player */}
      <div className="absolute inset-0 z-10 w-full h-full flex flex-col items-center justify-center bg-black">
        <video 
          ref={videoRef}
          autoPlay 
          playsInline 
          muted 
          className="w-full h-full object-cover scale-x-[-1]"
        />
      </div>`;

const videoReplacement = `{/* Video Player */}
      <div className="absolute inset-0 z-10 w-full h-full flex flex-col items-center justify-center bg-black">
        {presentation && presentation.slides && presentation.slides.length > 0 ? (
           <div className="relative w-full h-full flex items-center justify-center bg-zinc-900">
             {presentation.slides[presentation.currentSlideIndex].type === 'image' ? (
               <img 
                 src={presentation.slides[presentation.currentSlideIndex].url} 
                 className="max-w-full max-h-full object-contain pointer-events-none"
               />
             ) : (
               <div className="w-full h-full bg-white"></div>
             )}
             
             {/* Small PIP Video in corner for students since main stage is PPT */}
             <div className="absolute top-4 left-4 w-48 h-32 bg-black rounded-xl overflow-hidden shadow-2xl border-2 border-white/20 z-20 pointer-events-none">
                <video 
                  ref={videoRef}
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover scale-x-[-1]"
                />
             </div>
           </div>
        ) : (
          <video 
            ref={videoRef}
            autoPlay 
            playsInline 
            muted 
            className="w-full h-full object-cover scale-x-[-1]"
          />
        )}
      </div>`;

content = content.replace(videoTarget, videoReplacement);

fs.writeFileSync('src/components/LiveClassPlayer.tsx', content);
