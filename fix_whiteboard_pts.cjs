const fs = require('fs');
let content = fs.readFileSync('src/components/Whiteboard.tsx', 'utf8');

const drawStrokeTarget = `    const drawStroke = (s: Stroke) => {
      if (s.points.length === 0) return;`;

const drawStrokeReplacement = `    const drawStroke = (s: Stroke) => {
      if (!s.points) return;
      const validPoints = s.points.filter(p => p != null && typeof p.x === 'number' && typeof p.y === 'number');
      if (validPoints.length === 0) return;
      const pts = validPoints; // alias for safe points
      s = { ...s, points: pts };
`;
content = content.replace(drawStrokeTarget, drawStrokeReplacement);


const handleMoveTarget = `    if (tool === 'pen' || tool === 'eraser' || tool === 'highlighter') {
      setCurrentPoints(prev => [...prev, getPos(e)]);
    } else {
      setCurrentPoints(prev => [prev[0], getPos(e)]);
    }`;

const handleMoveReplacement = `    if (tool === 'pen' || tool === 'eraser' || tool === 'highlighter') {
      setCurrentPoints(prev => [...prev, getPos(e)]);
    } else {
      setCurrentPoints(prev => prev.length > 0 ? [prev[0], getPos(e)] : [getPos(e)]);
    }`;

content = content.replace(handleMoveTarget, handleMoveReplacement);

fs.writeFileSync('src/components/Whiteboard.tsx', content);
