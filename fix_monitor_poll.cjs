const fs = require('fs');
let content = fs.readFileSync('src/components/LiveClassMonitor.tsx', 'utf8');

const target = `    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        activePoll: {
          pollId: Date.now().toString(),
          type: type,
          options: options,
          startedAt: Date.now()
        }
      });`;

const replacement = `    try {
      await updateDoc(doc(db, 'liveClasses', cls.id), {
        activePoll: {
          pollId: Date.now().toString(),
          type: type,
          question: type === 'tf' ? 'True or False?' : 'Choose the correct option',
          options: options,
          startedAt: Date.now()
        }
      });`;

content = content.replace(target, replacement);
fs.writeFileSync('src/components/LiveClassMonitor.tsx', content);
