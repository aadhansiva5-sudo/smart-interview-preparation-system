const https = require('https');

function callGeminiJSON(promptText, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'your_gemini_api_key_here' || apiKey.startsWith('AIzaSy_demo')) {
      return resolve({ ok: false, reason: 'missing_api_key' });
    }

    const modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const postData = JSON.stringify({
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: { temperature: 0.35, maxOutputTokens: 1000 }
    });

    const req = https.request({
      hostname: 'generativelanguage.googleapis.com',
      path: `/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: timeoutMs
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        if (res.statusCode === 429) return resolve({ ok: false, reason: 'rate_limit' });
        if (res.statusCode && res.statusCode >= 400) return resolve({ ok: false, reason: `http_${res.statusCode}` });
        try {
          const parsed = JSON.parse(data);
          const raw = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!raw) return resolve({ ok: false, reason: 'empty_response' });
          const clean = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
          const m = clean.match(/\{[\s\S]*\}/);
          const obj = JSON.parse(m ? m[0] : clean);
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

function estimateHeuristicComplexity(submittedCode = '') {
  const code = String(submittedCode || '');
  const loopMatches = (code.match(/\b(for|while)\b/g) || []).length;
  const hasNestedLoops = /(for|while)[^\n]*\n[\s\S]{0,120}\b(for|while)\b/.test(code);
  const hasSort = /\.sort\(|sorted\(|Arrays\.sort|std::sort/.test(code);
  const hasDictOrSet = /\b(set\(|dict\(|HashMap|HashSet|unordered_map|unordered_set|\[\s*\])/.test(code);

  let timeComplexity = 'O(1) to O(n)';
  if (hasNestedLoops) timeComplexity = 'O(n^2) — nested loop detected';
  else if (hasSort) timeComplexity = 'O(n log n) — sorting operation';
  else if (loopMatches >= 1 || /\[::-1\]|sum\(|max\(|reversed\(/.test(code)) timeComplexity = 'O(n) — single linear pass';

  const spaceComplexity = hasDictOrSet ? 'O(n) — auxiliary collection/list' : 'O(1) — constant extra variables';
  return { timeComplexity, spaceComplexity };
}

function buildFallbackMentorReport({ question, language, submittedCode, evaluation }) {
  const title = question?.title || 'Coding Problem';
  const category = question?.category || 'Algorithms';
  const status = evaluation?.status || 'Reviewed';
  const { timeComplexity, spaceComplexity } = estimateHeuristicComplexity(submittedCode);
  const failedSample = (evaluation?.testResults || []).find(t => !t.passed) || null;

  let compilerErrorExplanation = null;
  let logicalErrorDiagnosis = null;

  if (status === 'Compilation Error' || status === 'Syntax Error') {
    compilerErrorExplanation = evaluation?.compilerError || evaluation?.log
      ? `Compiler/Syntax issue detected: ${evaluation.compilerError || evaluation.log}. Check missing colons/semicolons, mismatched brackets, or type declarations in ${language}.`
      : `Syntax error in your ${language} code. Verify function signature, brackets, and indentation.`;
  } else if (status === 'Runtime Error') {
    logicalErrorDiagnosis = evaluation?.runtimeError || evaluation?.log
      ? `Runtime crash: ${evaluation.runtimeError || evaluation.log}. Guard against empty inputs, out-of-bounds indexing, or null/zero division.`
      : 'Runtime exception thrown during test execution. Add boundary checks for empty or minimal inputs.';
  } else if (status === 'Time Limit Exceeded') {
    logicalErrorDiagnosis = 'Your code exceeded the CPU time limit — check for infinite `while` loops (missing increment/break) or O(n^2) nested scans.';
  } else if (status === 'Wrong Answer') {
    logicalErrorDiagnosis = failedSample
      ? `Failed Test Case #${failedSample.testCase}: expected ${failedSample.expectedOutput}, got ${failedSample.actualOutput}. Trace edge cases (empty inputs, negative values, or return type mismatch).`
      : 'Output did not match expected values on one or more test cases.';
  } else if (status === 'Accepted') {
    logicalErrorDiagnosis = 'All sample and hidden edge cases passed without logical discrepancies.';
  }

  const approachGuides = {
    'Reverse a String': {
      approach: 'Iterate characters from right to left (two pointers or slice reversal) to build the reversed string.',
      optimized: 'Use in-place two-pointer swap in C++/char array (`O(n)` time, `O(1)` extra space) or `s[::-1]` in Python.'
    },
    'Palindrome Check': {
      approach: 'Compare characters symmetrically from both ends (`left` and `right` pointers moving inward).',
      optimized: 'Two-pointer comparison stops on first mismatch in `O(n)` time and `O(1)` auxiliary space without allocating a reversed copy.'
    },
    'Prime Number Check': {
      approach: 'Handle `n <= 1` as false, then check divisibility from `2` up to `floor(sqrt(n))`.',
      optimized: 'Checking up to `sqrt(n)` reduces complexity from `O(n)` to `O(sqrt(n))` with `O(1)` space.'
    },
    'Maximum Subarray Sum': {
      approach: 'Maintain running subarray sum `curr = max(num, curr + num)` and global `best = max(best, curr)` (Kadane\'s Algorithm).',
      optimized: 'Kadane\'s single pass achieves optimal `O(n)` time and `O(1)` space vs `O(n^2)` brute force.'
    },
    'Longest Palindromic Substring Length': {
      approach: 'Expand around every single-character and pair center to measure odd/even palindromes.',
      optimized: 'Center expansion runs in `O(n^2)` time and `O(1)` extra space (avoiding `O(n^2)` DP table memory).'
    }
  };

  const guide = approachGuides[title] || {
    approach: `Break ${title} (${category}) into input validation, core loop/recursion invariant, and deterministic return value matching the exact required type.`,
    optimized: 'Minimize nested scans by tracking seen state in a hash map/set or running accumulator to reach `O(n)` time.'
  };

  return {
    compilerErrorExplanation,
    logicalErrorDiagnosis,
    correctApproach: guide.approach,
    timeComplexity,
    spaceComplexity,
    optimizedApproach: guide.optimized,
    aiSource: 'fallback',
    fallbackReason: 'ai_unavailable'
  };
}

/**
 * Generates structured AI Coding Mentor review for execution results or live code review.
 */
async function generateCodingMentorFeedback({ question, language = 'python', submittedCode = '', evaluation = null }) {
  const status = evaluation?.status || 'Draft Review';
  const failedSample = (evaluation?.testResults || []).find(t => !t.passed) || null;

  const prompt = `You are PrepSmart's AI Coding Mentor. Review the student's ${language} code WITHOUT giving full copy-paste solution code if they have not passed yet.
Problem: ${question?.title} (${question?.difficulty} • ${question?.category})
Description: ${question?.description}
Execution Status: ${status}
Compiler/Runtime Output: ${evaluation?.compilerError || evaluation?.runtimeError || evaluation?.log || 'None'}
${failedSample ? `First Failed Case: expected=${failedSample.expectedOutput}, actual=${failedSample.actualOutput}` : ''}

Student Code (${language}):
${submittedCode.slice(0, 3000)}

Return STRICT JSON only:
{
  "compilerErrorExplanation": "Plain-English compiler/syntax explanation if applicable, or null",
  "logicalErrorDiagnosis": "Specific logical/edge-case diagnosis or pass confirmation",
  "correctApproach": "2-3 sentence explanation of the algorithmic approach",
  "timeComplexity": "Estimated Big-O time complexity with brief reason",
  "spaceComplexity": "Estimated Big-O space complexity with brief reason",
  "optimizedApproach": "Concrete time or space optimization suggestion"
}`;

  const geminiRes = await callGeminiJSON(prompt, 7500);
  if (geminiRes.ok && geminiRes.data && typeof geminiRes.data.correctApproach === 'string') {
    const d = geminiRes.data;
    return {
      compilerErrorExplanation: d.compilerErrorExplanation ? String(d.compilerErrorExplanation) : null,
      logicalErrorDiagnosis: d.logicalErrorDiagnosis ? String(d.logicalErrorDiagnosis) : null,
      correctApproach: String(d.correctApproach),
      timeComplexity: String(d.timeComplexity || 'O(n)'),
      spaceComplexity: String(d.spaceComplexity || 'O(1)'),
      optimizedApproach: String(d.optimizedApproach || 'Prefer single-pass linear traversal where possible.'),
      aiSource: 'gemini',
      fallbackReason: null
    };
  }

  const fb = buildFallbackMentorReport({ question, language, submittedCode, evaluation });
  fb.fallbackReason = geminiRes.reason || 'ai_unavailable';
  return fb;
}

/**
 * Progressive 3-level AI Hint without revealing complete solution code.
 */
async function generateProgressiveCodingHint({ question, userCode = '', language = 'python', hintLevel = 1 }) {
  const lvl = Math.min(3, Math.max(1, parseInt(hintLevel, 10) || 1));
  const title = question?.title || 'Coding Problem';

  const prompt = `Provide ONLY a Level ${lvl} progressive coding hint (1=conceptual nudge, 2=algorithm steps, 3=complexity & edge-case checklist) in ${language} for "${title}". Do NOT output complete working solution code.
Problem: ${question?.description}
User draft snippet: ${userCode.slice(0, 800)}
Return STRICT JSON: { "hint": "2-3 sentence helpful hint" }`;

  const geminiRes = await callGeminiJSON(prompt, 5500);
  if (geminiRes.ok && geminiRes.data && typeof geminiRes.data.hint === 'string') {
    return {
      questionId: question?.id,
      hintLevel: lvl,
      hint: geminiRes.data.hint,
      aiSource: 'gemini'
    };
  }

  const level3Tips = {
    'Reverse a String': 'Edge cases: empty string `""` and single character `"a"`. Target `O(n)` time and `O(n)` or `O(1)` space.',
    'Palindrome Check': 'Edge cases: single character is a palindrome; compare characters cleanly in `O(n)` time, `O(1)` space.',
    'Prime Number Check': 'Edge cases: `n <= 1` is False, `n == 2` is True. Loop only up to `sqrt(n)` for `O(sqrt(n))` time.',
    'Maximum Subarray Sum': 'Edge cases: all-negative arrays must return the largest (least negative) single element, not `0`! Target `O(n)` time, `O(1)` space.',
    'Longest Palindromic Substring Length': 'Edge cases: empty string returns `0`; handle both odd-length `(i, i)` and even-length `(i, i+1)` palindrome centers.'
  };

  if (lvl === 3) {
    return {
      questionId: question?.id,
      hintLevel: 3,
      hint: level3Tips[title] || `Edge-case checklist for ${question?.category}: verify empty inputs, negative/zero boundary values, exact return type, and avoid O(n^2) loops where O(n) works.`,
      aiSource: 'fallback'
    };
  }

  // Reuse level 1 & 2 guides from explainableFeedbackService
  const { generateCodingHint } = require('./explainableFeedbackService');
  const base = await generateCodingHint(question, userCode, lvl);
  return { ...base, aiSource: 'fallback' };
}

module.exports = {
  generateCodingMentorFeedback,
  generateProgressiveCodingHint
};
