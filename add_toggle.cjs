const fs = require('fs');
let content = fs.readFileSync('src/components/LiveStudioModal.tsx', 'utf8');

const target = `  const toggleWhiteboard = async () => {`;
const replacement = `  const toggleDisplayMode = async () => {
    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        displayMode: displayMode === 'camera' ? 'presentation' : 'camera'
      });
    } catch(e) {
      console.error(e);
    }
  };

  const toggleWhiteboard = async () => {`;

content = content.replace(target, replacement);
fs.writeFileSync('src/components/LiveStudioModal.tsx', content);
