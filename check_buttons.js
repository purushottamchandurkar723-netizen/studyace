import fs from 'fs';
import path from 'path';

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) { 
      results = results.concat(walk(file));
    } else if (file.endsWith('.tsx')) {
      results.push(file);
    }
  });
  return results;
}

const files = walk('src');
let count = 0;
files.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  const regex = /<button\b([^>]*)>/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    const attrs = match[1];
    if (!attrs.includes('onClick') && !attrs.includes('type="submit"')) {
      console.log(`${file}: ${match[0]}`);
      count++;
    }
  }
});
console.log(`Found ${count} buttons without onClick or type="submit"`);
