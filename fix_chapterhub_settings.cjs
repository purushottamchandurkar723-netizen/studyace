const fs = require('fs');
let content = fs.readFileSync('src/components/ChapterHub.tsx', 'utf8');

const target = `{ id: 'video', label: 'Video', icon: Video },`;
const replacement = `{ id: 'video', label: 'Video', icon: Video, show: settings.lecturesEnabled },`;

if (content.includes(target)) {
    content = content.replace(target, replacement);
    fs.writeFileSync('src/components/ChapterHub.tsx', content);
}
