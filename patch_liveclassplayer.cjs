const fs = require('fs');
let content = fs.readFileSync('src/components/LiveClassPlayer.tsx', 'utf8');

content = content.replace(
    /\{\s*isWhiteboardActive && \(\s*\<Whiteboard classId=\{cls\.id\} isTeacher=\{false\} \/\>\s*\)\s*\}\s*\<video\s*ref=\{videoRef\}\s*autoPlay\s*playsInline\s*muted\s*className="w-full h-full object-cover scale-x-\[-1\]"\s*\/\>/,
    `{/* Main Stage */}
          <div className="absolute inset-0 z-10 w-full h-full flex flex-col items-center justify-center bg-black">
            <video 
              ref={videoRef}
              autoPlay 
              playsInline 
              muted 
              className="w-full h-full object-cover scale-x-[-1]"
            />
          </div>
          
          {/* Whiteboard Overlay */}
          {isWhiteboardActive && (
            <div className="absolute inset-0 z-30 pointer-events-auto">
              <Whiteboard classId={cls.id} isTeacher={true} transparent={true} />
            </div>
          )}`
);

fs.writeFileSync('src/components/LiveClassPlayer.tsx', content);
