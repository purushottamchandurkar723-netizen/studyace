const fs = require('fs');
let content = fs.readFileSync('src/services/geminiService.ts', 'utf8');

const targetArrayParse = `  const raw = await getAIResponse(prompt);
  const jt = raw.replace(/^\`\`\`json\\s*/i, '').replace(/^\`\`\`\\s*/i, '').replace(/\\s*\`\`\`\\s*$/i, '').trim();
  const s = jt.indexOf('{');
  const e = jt.lastIndexOf('}');
  if (s === -1 || e === -1) throw new Error('Invalid JSON format from AI');
  return JSON.parse(jt.slice(s, e + 1));
}

export async function fetchAdaptiveStudyPlan`;

const replArrayParse = `  const raw = await getAIResponse(prompt);
  const jt = raw.replace(/^\`\`\`json\\s*/i, '').replace(/^\`\`\`\\s*/i, '').replace(/\\s*\`\`\`\\s*$/i, '').trim();
  const s = jt.indexOf('[');
  const e = jt.lastIndexOf(']');
  if (s === -1 || e === -1) throw new Error('Invalid JSON format from AI');
  return JSON.parse(jt.slice(s, e + 1));
}

export async function fetchAdaptiveStudyPlan`;

content = content.replace(targetArrayParse, replArrayParse);

fs.writeFileSync('src/services/geminiService.ts', content);
