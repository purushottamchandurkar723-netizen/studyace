const fs = require('fs');
let content = fs.readFileSync('src/services/geminiService.ts', 'utf8');

const targetArrayParse = `  const s = jt.indexOf('[');
  const e = jt.lastIndexOf(']');
  if (s === -1 || e === -1) throw new Error('Invalid JSON format from AI');
  return JSON.parse(jt.slice(s, e + 1));`;

const replArrayParse = `  const s = jt.indexOf('[');
  const e = jt.lastIndexOf(']');
  if (s === -1 || e === -1) throw new Error('Invalid JSON format from AI');
  let parsed = JSON.parse(jt.slice(s, e + 1));
  
  // Robustness check: Ensure dayIndex is a number
  if (Array.isArray(parsed)) {
    parsed = parsed.map((day, idx) => ({
      ...day,
      dayIndex: typeof day.dayIndex === 'number' ? day.dayIndex : (parseInt(day.dayIndex) || idx)
    }));
  }
  return parsed;`;

content = content.replace(targetArrayParse, replArrayParse);

fs.writeFileSync('src/services/geminiService.ts', content);
