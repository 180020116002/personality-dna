require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const Groq = require('groq-sdk');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'build')));

const API_KEY = process.env.GROQ_API_KEY;
console.log('GROQ_API_KEY loaded:', API_KEY ? 'YES' : 'NO — set it in Railway Variables');

const buildPrompt = (answers) => `You are a savage but loving personality analysis AI.

Given these 5 answers about a person:
- Comfort food when life falls apart: ${answers.food}
- Most embarrassing irrational fear: ${answers.fear}
- How they take their coffee: ${answers.coffee}
- Word their friends really use to describe them: ${answers.word}
- Most unhinged recurring habit: ${answers.chaos}

Return ONLY a valid JSON array of exactly 8 personality DNA traits. No markdown, no code fences, no explanation — just the raw JSON array.

Format:
[{"trait":"Trait Name","emoji":"🔬","color":"#FF6B6B","description":"Savage one-liner about this trait"}]

Rules:
- trait: creative science-sounding name (e.g. "Chaos Cortex", "Midnight Hunger Protocol", "Selective Empathy Engine")
- emoji: one unique emoji per trait
- color: vivid neon hex, all 8 must be different, use exactly these: #FF6B6B #00FFD1 #9B5DE5 #FFD93D #FF6B9D #4ECDC4 #45B7D1 #F7DC6F
- description: 8-12 words, brutally honest and funny, do NOT use double quotes inside the description`;

app.post('/api/generate', async (req, res) => {
  const { answers } = req.body;

  const required = ['food', 'fear', 'coffee', 'word', 'chaos'];
  if (!answers || required.some((k) => !answers[k] || !answers[k].trim())) {
    return res.status(400).json({ error: 'All 5 answers are required.' });
  }

  if (!API_KEY) {
    return res.status(500).json({ error: 'GROQ_API_KEY not set in .env' });
  }

  try {
    const groq = new Groq({ apiKey: API_KEY });
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: buildPrompt(answers) }],
      max_tokens: 1024,
    });

    const text = completion.choices[0].message.content.trim();

    const match = text.match(/\[[\s\S]*\]/);
    if (!match) {
      return res.status(502).json({ error: 'Could not parse traits from Groq response' });
    }

    const traits = JSON.parse(match[0]).slice(0, 8);
    return res.json({ traits });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'build', 'index.html'));
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
