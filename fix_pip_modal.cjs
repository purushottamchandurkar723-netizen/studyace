const fs = require('fs');
let content = fs.readFileSync('src/components/LiveStudioModal.tsx', 'utf8');

content = content.replace(
  "{isLive && videoEnabled && (",
  "{isLive && videoEnabled && displayMode === 'presentation' && presentation && presentation.slides && presentation.slides.length > 0 && ("
);

fs.writeFileSync('src/components/LiveStudioModal.tsx', content);
