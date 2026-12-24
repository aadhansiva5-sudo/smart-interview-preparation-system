const https = require('https');
const { dbAsync } = require('../db');

const VALID_CATEGORIES = [
  'Quantitative Aptitude',
  'Logical Reasoning',
  'Verbal Ability',
  'Data Interpretation'
];

const VALID_DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const VALID_OPTIONS = new Set(['option_a', 'option_b', 'option_c', 'option_d']);

function callGeminiJSON(promptText, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'your_gemini_api_key_here' || apiKey.startsWith('AIzaSy_demo')) {
      return resolve({ ok: false, reason: 'missing_api_key' });
    }

    const modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const postData = JSON.stringify({
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: {
        temperature: 0.5,
        maxOutputTokens: 1600
      }
    });

    const options = {
      hostname: 'generativelanguage.googleapis.com',
      path: `/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: timeoutMs
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode === 429) return resolve({ ok: false, reason: 'rate_limit' });
        if (res.statusCode && res.statusCode >= 400) return resolve({ ok: false, reason: `http_${res.statusCode}` });
        try {
          const parsed = JSON.parse(data);
          const rawText = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!rawText) return resolve({ ok: false, reason: 'empty_response' });
          const clean = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
          const startIdx = clean.search(/[\{\[]/);
          const endIdx = Math.max(clean.lastIndexOf('}'), clean.lastIndexOf(']'));
          if (startIdx === -1 || endIdx === -1) return resolve({ ok: false, reason: 'invalid_json' });
          const obj = JSON.parse(clean.slice(startIdx, endIdx + 1));
          return resolve({ ok: true, data: obj });
        } catch {
          return resolve({ ok: false, reason: 'parse_error' });
        }
      });
    });

    req.on('timeout', () => { req.destroy(); resolve({ ok: false, reason: 'timeout' }); });
    req.on('error', () => resolve({ ok: false, reason: 'network_error' }));
    req.write(postData);
    req.end();
  });
}

function normalizeGeneratedItem(item, defaultCategory, defaultDifficulty, defaultTopic) {
  if (!item || typeof item !== 'object') return null;
  const question = String(item.question || '').trim();
  const option_a = String(item.option_a || '').trim();
  const option_b = String(item.option_b || '').trim();
  const option_c = String(item.option_c || '').trim();
  const option_d = String(item.option_d || '').trim();
  const correct_answer = String(item.correct_answer || '').trim().toLowerCase();
  const explanation = String(item.explanation || '').trim();
  if (!question || !option_a || !option_b || !option_c || !option_d || !explanation) return null;
  if (!VALID_OPTIONS.has(correct_answer)) return null;

  const opts = new Set([option_a.toLowerCase(), option_b.toLowerCase(), option_c.toLowerCase(), option_d.toLowerCase()]);
  if (opts.size < 4) return null;

  const category = VALID_CATEGORIES.includes(item.category) ? item.category : defaultCategory;
  const difficulty = VALID_DIFFICULTIES.includes(item.difficulty) ? item.difficulty : defaultDifficulty;
  const topic = String(item.topic || defaultTopic || category).trim().slice(0, 60);

  return { question, option_a, option_b, option_c, option_d, correct_answer, explanation, category, difficulty, topic };
}

function buildProceduralAptitudeQuestions(category, difficulty, topicHint, count) {
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pickOpts = (correctVal, distractors, fmt = v => String(v)) => {
    const vals = [correctVal];
    for (const d of distractors) {
      if (!vals.some(x => String(x) === String(d)) && vals.length < 4) vals.push(d);
    }
    let bump = 1;
    while (vals.length < 4) {
      const cand = typeof correctVal === 'number' ? correctVal + bump * 5 : `${correctVal} (${bump})`;
      if (!vals.some(x => String(x) === String(cand))) vals.push(cand);
      bump++;
    }
    const tagged = vals.map((v, i) => ({ val: fmt(v), isCorrect: i === 0 })).sort(() => Math.random() - 0.5);
    const keys = ['option_a', 'option_b', 'option_c', 'option_d'];
    const out = {};
    let correctKey = 'option_a';
    tagged.forEach((t, idx) => {
      out[keys[idx]] = t.val;
      if (t.isCorrect) correctKey = keys[idx];
    });
    return { ...out, correct_answer: correctKey };
  };

  const results = [];
  for (let i = 0; i < count; i++) {
    const cat = VALID_CATEGORIES.includes(category) ? category : VALID_CATEGORIES[i % VALID_CATEGORIES.length];
    const diff = VALID_DIFFICULTIES.includes(difficulty) ? difficulty : 'Medium';

    if (cat === 'Quantitative Aptitude') {
      if (i % 3 === 0) {
        const pct = diff === 'Easy' ? randInt(10, 30) : randInt(12, 45);
        const base = randInt(4, 18) * 50;
        const ans = Math.round((pct * base) / 100);
        const opts = pickOpts(ans, [ans + 10, Math.max(5, ans - 15), ans + 25]);
        results.push({
          question: `A candidate scored ${pct}% of ${base} marks in a placement mock exam. How many marks did the candidate score?`,
          ...opts,
          explanation: `Marks = (${pct} / 100) × ${base} = ${ans}.`,
          category: cat, difficulty: diff, topic: topicHint || 'Percentages'
        });
      } else if (i % 3 === 1) {
        const speed = diff === 'Hard' ? randInt(54, 90) : randInt(36, 72);
        const hours = diff === 'Easy' ? randInt(2, 5) : (randInt(3, 7) / 2);
        const dist = Math.round(speed * hours * 10) / 10;
        const opts = pickOpts(dist, [dist + 18, Math.max(10, dist - 24), dist + 36], v => `${v} km`);
        results.push({
          question: `An express train maintains an average speed of ${speed} km/h. What distance will it cover in ${hours} hours?`,
          ...opts,
          explanation: `Distance = Speed × Time = ${speed} × ${hours} = ${dist} km.`,
          category: cat, difficulty: diff, topic: topicHint || 'Speed, Time & Distance'
        });
      } else {
        const cp = randInt(4, 15) * 100;
        const profitPct = diff === 'Easy' ? 20 : (diff === 'Medium' ? 25 : 35);
        const sp = Math.round(cp * (1 + profitPct / 100));
        const opts = pickOpts(sp, [sp + 50, cp + 40, sp - 60], v => `$${v}`);
        results.push({
          question: `A retailer buys a tablet for $${cp} and sells it at a ${profitPct}% profit. What is the selling price?`,
          ...opts,
          explanation: `Selling Price = Cost Price × (1 + ${profitPct}/100) = ${cp} × ${(1 + profitPct / 100).toFixed(2)} = $${sp}.`,
          category: cat, difficulty: diff, topic: topicHint || 'Profit & Loss'
        });
      }
    } else if (cat === 'Logical Reasoning') {
      const start = randInt(3, 14);
      const stepBase = diff === 'Easy' ? randInt(3, 7) : randInt(4, 9);
      const seq = diff === 'Hard'
        ? [start, start + stepBase, start + stepBase * 3, start + stepBase * 6, start + stepBase * 10]
        : [start, start + stepBase, start + stepBase * 2, start + stepBase * 3, start + stepBase * 4];
      const nextVal = diff === 'Hard' ? start + stepBase * 15 : start + stepBase * 5;
      const opts = pickOpts(nextVal, [nextVal + 4, nextVal - 3, nextVal + 9]);
      results.push({
        question: `Find the next number in the logical sequence: ${seq.join(', ')}, ?`,
        ...opts,
        explanation: diff === 'Hard'
          ? `Consecutive differences grow by +${stepBase} each step (${stepBase}, ${stepBase * 2}, ${stepBase * 3}, ${stepBase * 4}, ${stepBase * 5}). Next term = ${seq[4]} + ${stepBase * 5} = ${nextVal}.`
          : `Each term increases by a constant difference of +${stepBase}. Next term = ${seq[4]} + ${stepBase} = ${nextVal}.`,
        category: cat, difficulty: diff, topic: topicHint || 'Number Series'
      });
    } else if (cat === 'Data Interpretation') {
      const a = randInt(8, 20) * 10;
      const b = randInt(10, 24) * 10;
      const c = randInt(12, 26) * 10;
      const d = randInt(14, 28) * 10;
      const sum = a + b + c + d;
      const avg = sum / 4;
      const opts = pickOpts(avg, [avg + 15, avg - 10, avg + 25], v => `${v} units`);
      results.push({
        question: `Quarterly Production Table (units): Q1 = ${a}, Q2 = ${b}, Q3 = ${c}, Q4 = ${d}. What is the average quarterly production?`,
        ...opts,
        explanation: `Total production = ${a} + ${b} + ${c} + ${d} = ${sum} units. Average across 4 quarters = ${sum} / 4 = ${avg} units.`,
        category: cat, difficulty: diff, topic: topicHint || 'Tables & Averages'
      });
    } else {
      const pairs = [
        { word: 'RESILIENT', ans: 'Adaptable', d: ['Fragile', 'Rigid', 'Indifferent'], exp: "'Resilient' means able to recover quickly or adapt after difficulty." },
        { word: 'CONCISE', ans: 'Brief', d: ['Verbose', 'Ambiguous', 'Scattered'], exp: "'Concise' means giving a lot of information clearly and briefly." },
        { word: 'AMBIGUOUS', ans: 'Unclear', d: ['Explicit', 'Certain', 'Definite'], exp: "'Ambiguous' means open to more than one interpretation; not having one obvious meaning." },
        { word: 'MITIGATE', ans: 'Alleviate', d: ['Aggravate', 'Intensify', 'Neglect'], exp: "'Mitigate' means to make less severe, serious, or painful (alleviate)." },
        { word: 'LUCID', ans: 'Clear', d: ['Murky', 'Cryptic', 'Vague'], exp: "'Lucid' means expressed clearly and easy to understand." }
      ];
      const p = pairs[(randInt(0, 4) + i) % pairs.length];
      const opts = pickOpts(p.ans, p.d);
      results.push({
        question: `Choose the word closest in meaning to: ${p.word}`,
        ...opts,
        explanation: p.exp,
        category: 'Verbal Ability', difficulty: diff, topic: topicHint || 'Synonyms & Vocabulary'
      });
    }
  }
  return results;
}

/**
 * Generates validated aptitude questions via Gemini (with honest procedural fallback),
 * saves them to SQLite `questions` table, and returns sanitized questions for immediate practice.
 */
async function generateAptitudeQuestions({ category = 'Quantitative Aptitude', difficulty = 'Medium', topic = '', count = 3 }) {
  const safeCount = Math.min(5, Math.max(1, parseInt(count, 10) || 3));
  const targetCat = VALID_CATEGORIES.includes(category) ? category : 'Quantitative Aptitude';
  const targetDiff = VALID_DIFFICULTIES.includes(difficulty) ? difficulty : 'Medium';
  const topicText = (topic || '').trim();

  const prompt = `You are a placement aptitude test designer. Generate exactly ${safeCount} original multiple-choice aptitude questions.
Category: ${targetCat}
Difficulty: ${targetDiff}
${topicText ? `Focus Topic: ${topicText}` : ''}

Return STRICT valid JSON only (an array of ${safeCount} objects) matching this exact structure:
[
  {
    "question": "Clear self-contained problem text including any table/data needed",
    "option_a": "First option",
    "option_b": "Second option",
    "option_c": "Third option",
    "option_d": "Fourth option",
    "correct_answer": "option_b",
    "explanation": "Clear step-by-step calculation or reasoning",
    "difficulty": "${targetDiff}",
    "topic": "Short sub-topic name (2-4 words)",
    "category": "${targetCat}"
  }
]
Rules:
- Exactly 4 distinct options per question.
- "correct_answer" MUST be one of: "option_a", "option_b", "option_c", "option_d".
- Every numerical calculation must be 100% mathematically verified.`;

  let aiSource = 'gemini';
  let fallbackReason = null;
  let validItems = [];

  const geminiRes = await callGeminiJSON(prompt, 9000);
  if (geminiRes.ok) {
    const arr = Array.isArray(geminiRes.data) ? geminiRes.data : (Array.isArray(geminiRes.data?.questions) ? geminiRes.data.questions : []);
    validItems = arr.map(it => normalizeGeneratedItem(it, targetCat, targetDiff, topicText)).filter(Boolean).slice(0, safeCount);
    if (validItems.length === 0) {
      aiSource = 'fallback';
      fallbackReason = 'invalid_ai_schema';
    }
  } else {
    aiSource = 'fallback';
    fallbackReason = geminiRes.reason || 'ai_unavailable';
  }

  if (validItems.length === 0) {
    validItems = buildProceduralAptitudeQuestions(targetCat, targetDiff, topicText, safeCount);
  }

  const dbSource = aiSource === 'gemini' ? 'ai' : 'fallback_generator';
  const savedQuestions = [];
  for (const item of validItems) {
    const ins = await dbAsync.run(
      `INSERT INTO questions (question, option_a, option_b, option_c, option_d, correct_answer, explanation, category, difficulty, topic, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [item.question, item.option_a, item.option_b, item.option_c, item.option_d, item.correct_answer, item.explanation, item.category, item.difficulty, item.topic, dbSource]
    );
    savedQuestions.push({
      id: ins.id,
      question: item.question,
      option_a: item.option_a,
      option_b: item.option_b,
      option_c: item.option_c,
      option_d: item.option_d,
      category: item.category,
      difficulty: item.difficulty,
      topic: item.topic,
      source: dbSource
    });
  }

  return {
    aiSource,
    fallbackReason,
    questions: savedQuestions
  };
}

/**
 * Generates a beginner-friendly concept explanation for a specific aptitude question.
 */
async function explainAptitudeQuestion({ questionRow, selectedOption = null }) {
  if (!questionRow) throw new Error('Question not found');

  const optsText = `A) ${questionRow.option_a}\nB) ${questionRow.option_b}\nC) ${questionRow.option_c}\nD) ${questionRow.option_d}`;
  const correctLetter = String(questionRow.correct_answer || '').replace('option_', '').toUpperCase();

  const prompt = `You are a friendly placement aptitude tutor. Explain the underlying concept behind this question in simple, beginner-friendly language.
Category: ${questionRow.category}
Topic: ${questionRow.topic || questionRow.category}
Difficulty: ${questionRow.difficulty}
Question: ${questionRow.question}
Options:
${optsText}
Verified Correct Answer: Option ${correctLetter}
${selectedOption ? `Student Selected: ${selectedOption}` : ''}
Reference Solution: ${questionRow.explanation}

Return STRICT JSON only:
{
  "keyConcept": "Short name of the core concept/formula",
  "simpleExplanation": "2-3 sentence intuitive explanation for beginners without jargon",
  "stepByStep": ["Step 1...", "Step 2...", "Step 3..."],
  "shortcutTip": "Quick exam time-saving trick or sanity check",
  "commonMistake": "One common trap students fall into on this question type"
}`;

  const geminiRes = await callGeminiJSON(prompt, 7000);
  if (geminiRes.ok && geminiRes.data && typeof geminiRes.data.simpleExplanation === 'string') {
    const d = geminiRes.data;
    return {
      aiSource: 'gemini',
      fallbackReason: null,
      keyConcept: String(d.keyConcept || questionRow.topic || questionRow.category),
      simpleExplanation: String(d.simpleExplanation),
      stepByStep: Array.isArray(d.stepByStep) ? d.stepByStep.slice(0, 5).map(String) : [questionRow.explanation],
      shortcutTip: String(d.shortcutTip || 'Double-check units and estimate an approximate range first to eliminate clearly wrong choices.'),
      commonMistake: String(d.commonMistake || 'Misreading percentage base values or skipping intermediate unit conversions.')
    };
  }

  const topicName = questionRow.topic && questionRow.topic !== 'General' ? questionRow.topic : questionRow.category;
  const fallbackTips = {
    'Quantitative Aptitude': 'Break word problems into "Given values -> Formula relation -> Target unknown", and verify units before multiplying.',
    'Logical Reasoning': 'Write down differences or symbolic positions explicitly instead of solving sequences purely in your head.',
    'Verbal Ability': 'Read the full sentence context first to spot tone (positive vs negative) and subject-verb number agreement.',
    'Data Interpretation': 'Round numbers slightly first to narrow down options within 5%—exact arithmetic is often unnecessary if choices are spaced apart.'
  };

  return {
    aiSource: 'fallback',
    fallbackReason: geminiRes.reason || 'ai_unavailable',
    keyConcept: topicName,
    simpleExplanation: `This ${questionRow.difficulty} question tests ${topicName} (${questionRow.category}). Here is the verified reasoning: ${questionRow.explanation}`,
    stepByStep: [
      `Identify the core topic: ${topicName} (${questionRow.difficulty} level).`,
      `Verified solution path: ${questionRow.explanation}`,
      `Therefore, the correct choice is Option ${correctLetter}: ${questionRow[questionRow.correct_answer] || ''}.`
    ],
    shortcutTip: fallbackTips[questionRow.category] || 'Eliminate 2 implausible choices first to save time.',
    commonMistake: selectedOption && selectedOption !== questionRow.correct_answer
      ? `Option ${selectedOption.replace('option_', '').toUpperCase()} is a common distractor; re-check the relationship between inputs before picking the closest match.`
      : 'Rushing past key constraints like "NOT", percentages on initial vs final bases, or mismatched units.'
  };
}

module.exports = {
  VALID_CATEGORIES,
  generateAptitudeQuestions,
  explainAptitudeQuestion
};
