const fs = require('fs');
const content = fs.readFileSync('server.ts', 'utf8');

const newEndpoint = `
  app.post("/api/generate-planner", async (req, res) => {
    try {
      const { classLevel, stats, mistakes } = req.body;
      const aiClient = getGeminiClient();
      
      const prompt = \`
You are an expert AI "Boss Agent" and Study Planner for a \${classLevel} student.
Your job is to analyze the student's recent activity, identify weak areas, incorporate backlog completion, and schedule live classes and practice modules.
Generate a highly personalized 7-day study plan based on this data.

Student Context & Stats:
\${JSON.stringify(stats, null, 2)}

Recent Mistakes (Weak Areas to target):
\${JSON.stringify(mistakes, null, 2)}

Create a personalized weekly timetable. For each day (0 to 6, where 0 is today), provide an array of tasks.
Task Types allowed: "live", "backlog", "recorded", "practice", "revision", "paper".
Priority allowed: "high", "medium", "low".

Return a strict JSON object matching this schema:
{
  "weeklyPlan": [
    {
      "dayIndex": 0,
      "dayName": "Today",
      "tasks": [
        {
          "id": "task_1",
          "type": "live",
          "subject": "Mathematics",
          "topic": "Quadratic Equations",
          "time": "04:00 PM",
          "duration": "90 mins",
          "priority": "high",
          "performanceContext": "Live class scheduled"
        }
      ]
    }
    // ... up to 7 days
  ],
  "agentFeedback": "A short, motivating paragraph summarizing what the agent noticed about their performance and why it scheduled things this way."
}
\`;
      
      const apiResponse = await generateContentWithRetry(aiClient, {
        model: "gemini-3.1-flash-lite",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });
      
      let parsedOutput;
      const jsonText = apiResponse.text?.trim() || "{}";
      const cleanJsonText = jsonText
        .replace(/^\\s*\`\`\`json\\s*/i, '')
        .replace(/^\\s*\`\`\`\\s*/i, '')
        .replace(/\\s*\`\`\`\\s*$/i, '')
        .trim();
        
      parsedOutput = JSON.parse(cleanJsonText);
      res.json(parsedOutput);
    } catch (err) {
      console.error("AI Planner generation failed:", err);
      res.status(500).json({
        error: "Failed to generate plan. Please try again.",
        fallback: true
      });
    }
  });
\n  // Vite integration`;

const updated = content.replace(/\/\/ Vite integration/, newEndpoint);
fs.writeFileSync('server.ts', updated);
