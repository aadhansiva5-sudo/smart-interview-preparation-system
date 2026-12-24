const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Ensure data directory exists
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'interview_prep.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Failed to connect to SQLite database:', err.message);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
  }
});

// Enable foreign keys & initialize tables
db.serialize(() => {
  db.run('PRAGMA foreign_keys = ON');

  // Create users table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      target_role TEXT DEFAULT 'Full Stack Developer',
      experience_level TEXT DEFAULT 'Entry Level',
      is_admin INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Ensure is_admin column exists for existing DBs
  db.run(`ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0`, () => { });

  // OTP Verifications table (stores only bcrypt-hashed OTPs, never plaintext)
  db.run(`
    CREATE TABLE IF NOT EXISTS otp_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      otp_hash TEXT NOT NULL,
      purpose TEXT DEFAULT 'login',
      expires_at INTEGER NOT NULL,
      used INTEGER DEFAULT 0,
      attempt_count INTEGER DEFAULT 0,
      resend_count INTEGER DEFAULT 0,
      last_resend_at INTEGER,
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    )
  `);
  // Additive migration for existing DBs lacking otp_verifications.purpose
  db.run(`ALTER TABLE otp_verifications ADD COLUMN purpose TEXT DEFAULT 'login'`, () => { });

  // Single-use short-lived password reset authorization tokens (SHA-256 hashed)
  db.run(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      email TEXT NOT NULL,
      token_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      used INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (strftime('%s', 'now')),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Seed default admin account
  db.get("SELECT * FROM users WHERE email = 'admin@prepsmart.com'", async (err, row) => {
    if (!err && !row) {
      try {
        const bcrypt = require('bcryptjs');
        const hash = await bcrypt.hash('admin123', 10);
        db.run(
          `INSERT INTO users (name, email, password_hash, target_role, experience_level, is_admin) VALUES (?, ?, ?, ?, ?, 1)`,
          ['System Admin', 'admin@prepsmart.com', hash, 'Administrator', 'Senior Level'],
          function (err2) {
            if (!err2 && this.lastID) {
              db.run(
                `INSERT INTO student_stats (user_id, readiness_score, interviews_completed, practice_hours, topics_mastered) VALUES (?, ?, ?, ?, ?)`,
                [this.lastID, 95, 5, 20.0, 10]
              );
              console.log('Default admin account (admin@prepsmart.com) seeded successfully.');
            }
          }
        );
      } catch (e) {
        console.error('Error seeding default admin:', e);
      }
    }
  });

  // Create student_stats table
  db.run(`
    CREATE TABLE IF NOT EXISTS student_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      readiness_score INTEGER DEFAULT 68,
      interviews_completed INTEGER DEFAULT 3,
      practice_hours REAL DEFAULT 12.5,
      topics_mastered INTEGER DEFAULT 8,
      last_practice_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create questions table
  db.run(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      option_a TEXT NOT NULL,
      option_b TEXT NOT NULL,
      option_c TEXT NOT NULL,
      option_d TEXT NOT NULL,
      correct_answer TEXT NOT NULL,
      explanation TEXT NOT NULL,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      topic TEXT DEFAULT 'General',
      source TEXT DEFAULT 'bank'
    )
  `);

  db.run(`ALTER TABLE questions ADD COLUMN topic TEXT DEFAULT 'General'`, () => { });
  db.run(`ALTER TABLE questions ADD COLUMN source TEXT DEFAULT 'bank'`, () => { });

  // Create aptitude_attempts table
  db.run(`
    CREATE TABLE IF NOT EXISTS aptitude_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      score INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      correct_answers INTEGER NOT NULL,
      wrong_answers INTEGER NOT NULL,
      percentage REAL NOT NULL,
      total_time_sec INTEGER DEFAULT 0,
      avg_time_per_question REAL DEFAULT 0,
      topic_breakdown_json TEXT DEFAULT '{}',
      recommended_next_difficulty TEXT DEFAULT 'Medium',
      mode TEXT DEFAULT 'standard',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`ALTER TABLE aptitude_attempts ADD COLUMN total_time_sec INTEGER DEFAULT 0`, () => { });
  db.run(`ALTER TABLE aptitude_attempts ADD COLUMN avg_time_per_question REAL DEFAULT 0`, () => { });
  db.run(`ALTER TABLE aptitude_attempts ADD COLUMN topic_breakdown_json TEXT DEFAULT '{}'`, () => { });
  db.run(`ALTER TABLE aptitude_attempts ADD COLUMN recommended_next_difficulty TEXT DEFAULT 'Medium'`, () => { });
  db.run(`ALTER TABLE aptitude_attempts ADD COLUMN mode TEXT DEFAULT 'standard'`, () => { });

  // Seed sample questions if questions table is empty
  db.get('SELECT COUNT(*) as count FROM questions', (err, row) => {
    if (!err && row && row.count === 0) {
      console.log('Seeding aptitude questions into database...');
      const sampleQuestions = [
        // Quantitative Aptitude (10)
        {
          question: "If a car travels at a speed of 60 km/h, how far will it travel in 2.5 hours?",
          option_a: "120 km", option_b: "150 km", option_c: "180 km", option_d: "140 km",
          correct_answer: "option_b",
          explanation: "Distance = Speed × Time = 60 km/h × 2.5 h = 150 km.",
          category: "Quantitative Aptitude", difficulty: "Easy"
        },
        {
          question: "What is 15% of 480?",
          option_a: "68", option_b: "70", option_c: "72", option_d: "75",
          correct_answer: "option_c",
          explanation: "15% of 480 = (15 / 100) × 480 = 0.15 × 480 = 72.",
          category: "Quantitative Aptitude", difficulty: "Easy"
        },
        {
          question: "The average of 5 consecutive numbers is 20. What is the largest number?",
          option_a: "20", option_b: "21", option_c: "22", option_d: "23",
          correct_answer: "option_c",
          explanation: "Let the 5 consecutive numbers be x-2, x-1, x, x+1, x+2. Their sum is 5x. Average = 5x / 5 = x = 20. The largest number is x + 2 = 22.",
          category: "Quantitative Aptitude", difficulty: "Easy"
        },
        {
          question: "A and B can complete a work in 12 days and 16 days respectively. If they work together for 4 days, what fraction of work is left?",
          option_a: "5/12", option_b: "7/12", option_c: "1/3", option_d: "1/4",
          correct_answer: "option_a",
          explanation: "A's 1-day work = 1/12, B's 1-day work = 1/16. Combined 1-day work = (1/12 + 1/16) = 7/48. In 4 days, they complete 4 × (7/48) = 7/12. Remaining work = 1 - 7/12 = 5/12.",
          category: "Quantitative Aptitude", difficulty: "Medium"
        },
        {
          question: "A train 150 meters long crosses a pole in 9 seconds. What is the speed of the train in km/h?",
          option_a: "50 km/h", option_b: "60 km/h", option_c: "66 km/h", option_d: "72 km/h",
          correct_answer: "option_b",
          explanation: "Speed in m/s = Distance / Time = 150 / 9 = 50/3 m/s. Converting to km/h: (50/3) × (18/5) = 60 km/h.",
          category: "Quantitative Aptitude", difficulty: "Medium"
        },
        {
          question: "The cost price of 20 articles is equal to the selling price of 16 articles. What is the profit percentage?",
          option_a: "20%", option_b: "25%", option_c: "30%", option_d: "15%",
          correct_answer: "option_b",
          explanation: "Let CP of 1 article = $1. CP of 20 articles = $20. SP of 16 articles = $20 => SP of 1 article = $20/16 = $1.25. Profit per article = $0.25. Profit % = (0.25 / 1) × 100 = 25%.",
          category: "Quantitative Aptitude", difficulty: "Medium"
        },
        {
          question: "The simple interest on a sum of money for 3 years at 8% per annum is $240. What is the principal amount?",
          option_a: "$1000", option_b: "$1200", option_c: "$1500", option_d: "$800",
          correct_answer: "option_a",
          explanation: "SI = (P × R × T) / 100 => 240 = (P × 8 × 3) / 100 => 240 = 0.24 P => P = $1000.",
          category: "Quantitative Aptitude", difficulty: "Medium"
        },
        {
          question: "A sum of money doubles itself at compound interest in 6 years. In how many years will it become 8 times itself at the same rate?",
          option_a: "12 years", option_b: "18 years", option_c: "24 years", option_d: "16 years",
          correct_answer: "option_b",
          explanation: "Amount becomes 2x in 6 years. 8x = 2^3 x. For compound interest, time required = 3 × 6 = 18 years.",
          category: "Quantitative Aptitude", difficulty: "Hard"
        },
        {
          question: "Two pipes A and B can fill a tank in 20 minutes and 30 minutes respectively. Pipe C can empty it in 15 minutes. If all three pipes are opened together, how long will it take to fill the tank?",
          option_a: "40 minutes", option_b: "50 minutes", option_c: "60 minutes", option_d: "The tank will never fill",
          correct_answer: "option_c",
          explanation: "Net rate per minute = (1/20 + 1/30 - 1/15) = (3/60 + 2/60 - 4/60) = 1/60. So it will take 60 minutes to fill the tank.",
          category: "Quantitative Aptitude", difficulty: "Hard"
        },
        {
          question: "A vessel contains a mixture of milk and water in the ratio 7:5. When 9 liters of mixture are drawn off and the vessel is filled with water, the ratio of milk and water becomes 7:9. How many liters of milk was contained by the vessel initially?",
          option_a: "21 liters", option_b: "24.5 liters", option_c: "28 liters", option_d: "35 liters",
          correct_answer: "option_a",
          explanation: "Let initial milk = 7x and water = 5x. 9L drawn contains 7/12 × 9 = 5.25L milk and 3.75L water. Remaining milk = 7x - 5.25, remaining water = 5x - 3.75 + 9 = 5x + 5.25. (7x - 5.25) / (5x + 5.25) = 7/9 => 9(7x - 5.25) = 7(5x + 5.25) => 63x - 47.25 = 35x + 36.75 => 28x = 84 => x = 3. Initial milk = 7 × 3 = 21 liters.",
          category: "Quantitative Aptitude", difficulty: "Hard"
        },

        // Logical Reasoning (10)
        {
          question: "Find the missing number in the sequence: 2, 6, 12, 20, 30, ?",
          option_a: "38", option_b: "40", option_c: "42", option_d: "44",
          correct_answer: "option_c",
          explanation: "The differences between terms are 4, 6, 8, 10... Next difference is 12. So, 30 + 12 = 42.",
          category: "Logical Reasoning", difficulty: "Easy"
        },
        {
          question: "If CAT is coded as 3120, how is DOG coded in the same pattern?",
          option_a: "4157", option_b: "4147", option_c: "4158", option_d: "3157",
          correct_answer: "option_a",
          explanation: "Each letter is represented by its position in the alphabet: C=3, A=1, T=20. For DOG: D=4, O=15, G=7 -> 4157.",
          category: "Logical Reasoning", difficulty: "Easy"
        },
        {
          question: "Pointing to a photograph, a man said, 'I have no brother or sister but that man's father is my father's son.' Whose photograph was it?",
          option_a: "His own", option_b: "His son's", option_c: "His father's", option_d: "His nephew's",
          correct_answer: "option_b",
          explanation: "'My father's son' = the man himself (since he has no siblings). So, 'that man's father' = the man himself. Therefore, the photograph is of his son.",
          category: "Logical Reasoning", difficulty: "Easy"
        },
        {
          question: "If 'A + B' means A is mother of B; 'A - B' means A is brother of B; 'A % B' means A is father of B; 'A * B' means A is sister of B, which shows P is maternal uncle of Q?",
          option_a: "P - M + Q", option_b: "P + M - Q", option_c: "P * M % Q", option_d: "P % M - Q",
          correct_answer: "option_a",
          explanation: "P - M means P is brother of M. M + Q means M is mother of Q. Thus, P is the brother of Q's mother, which makes P the maternal uncle of Q.",
          category: "Logical Reasoning", difficulty: "Medium"
        },
        {
          question: "Statements: All apples are fruits. All fruits are healthy. Conclusions: I. All apples are healthy. II. Some healthy items are fruits.",
          option_a: "Only I follows", option_b: "Only II follows", option_c: "Both I and II follow", option_d: "Neither follows",
          correct_answer: "option_c",
          explanation: "By Syllogism rules (A + A = A): All apples are fruits + All fruits are healthy => All apples are healthy (Conclusion I). Also, since All fruits are healthy, some healthy items are fruits (Conclusion II). Both follow.",
          category: "Logical Reasoning", difficulty: "Medium"
        },
        {
          question: "Look at this series: 7, 10, 8, 11, 9, 12, ... What number should come next?",
          option_a: "7", option_b: "10", option_c: "12", option_d: "13",
          correct_answer: "option_b",
          explanation: "This is an alternating addition and subtraction series: +3, -2, +3, -2, +3, -2. 12 - 2 = 10.",
          category: "Logical Reasoning", difficulty: "Medium"
        },
        {
          question: "In a row of 40 students, Rahul is 14th from the left end. What is his position from the right end?",
          option_a: "26th", option_b: "27th", option_c: "28th", option_d: "25th",
          correct_answer: "option_b",
          explanation: "Position from right end = Total students - Position from left end + 1 = 40 - 14 + 1 = 27th.",
          category: "Logical Reasoning", difficulty: "Medium"
        },
        {
          question: "Five friends A, B, C, D, and E sit in a circle facing center. A is between E and C. B is to immediate right of E. Who is sitting to immediate left of D?",
          option_a: "C", option_b: "B", option_c: "A", option_d: "E",
          correct_answer: "option_a",
          explanation: "Circular arrangement clockwise: E -> A -> C -> D -> B (with B to immediate right of E). Immediate left of D when facing center is C.",
          category: "Logical Reasoning", difficulty: "Hard"
        },
        {
          question: "A man walks 5 km South, turns right and walks 3 km, then turns left and walks 4 km, then turns back and walks 10 km straight. In which direction is he now relative to starting point?",
          option_a: "North-West", option_b: "South-West", option_c: "North-East", option_d: "West",
          correct_answer: "option_b",
          explanation: "Moves (0, -5), then (-3, -5), then (-3, -9). Turning back (opposite direction: North-East 10km): (-3+6, -9+8) or checking final offset: (-3, -1) which is South-West relative to origin (0,0).",
          category: "Logical Reasoning", difficulty: "Hard"
        },
        {
          question: "Assertion (A): Metals are good conductors of electricity. Reason (R): Metals have free electrons. Select correct option.",
          option_a: "Both A and R are true and R is correct explanation of A",
          option_b: "Both A and R are true but R is NOT correct explanation of A",
          option_c: "A is true but R is false",
          option_d: "A is false but R is true",
          correct_answer: "option_a",
          explanation: "Metals conduct electricity precisely because they possess free electrons that drift under an applied potential difference. Both statements are true and R correctly explains A.",
          category: "Logical Reasoning", difficulty: "Hard"
        },

        // Verbal Ability (10)
        {
          question: "Choose the synonym for the word: METICULOUS",
          option_a: "Careless", option_b: "Thorough", option_c: "Lazy", option_d: "Rapid",
          correct_answer: "option_b",
          explanation: "'Meticulous' means showing great attention to detail; very careful and thorough.",
          category: "Verbal Ability", difficulty: "Easy"
        },
        {
          question: "Choose the antonym for the word: CANDID",
          option_a: "Frank", option_b: "Dishonest", option_c: "Outspoken", option_d: "Clear",
          correct_answer: "option_b",
          explanation: "'Candid' means truthful and straightforward. Its antonym is secretive or dishonest.",
          category: "Verbal Ability", difficulty: "Easy"
        },
        {
          question: "Fill in the blank: She has been living in Paris _______ 2018.",
          option_a: "for", option_b: "since", option_c: "from", option_d: "in",
          correct_answer: "option_b",
          explanation: "'Since' is used with present perfect tense to denote a specific starting point in time.",
          category: "Verbal Ability", difficulty: "Easy"
        },
        {
          question: "Identify the grammatically correct sentence:",
          option_a: "Neither of the answers are correct.",
          option_b: "Neither of the answers is correct.",
          option_c: "Neither of the answer is correct.",
          option_d: "Neither of answers are correct.",
          correct_answer: "option_b",
          explanation: "'Neither' takes a singular verb when followed by a plural noun ('answers is').",
          category: "Verbal Ability", difficulty: "Medium"
        },
        {
          question: "Choose the word that best fits the blank: The scientist's groundbreaking research was _______ by the international committee.",
          option_a: "applauded", option_b: "condemned", option_c: "ignored", option_d: "refuted",
          correct_answer: "option_a",
          explanation: "'Groundbreaking research' is positive, so 'applauded' (praised) fits logically.",
          category: "Verbal Ability", difficulty: "Medium"
        },
        {
          question: "Select the idiom that best fits: After hours of continuous debate, they decided to _______ and meet again tomorrow.",
          option_a: "call it a day", option_b: "burn the midnight oil", option_c: "bite the bullet", option_d: "break the ice",
          correct_answer: "option_a",
          explanation: "'Call it a day' means to stop working on something for the rest of the day.",
          category: "Verbal Ability", difficulty: "Medium"
        },
        {
          question: "Order the sentences to form a paragraph: P: This led to economic growth. Q: In recent years, technological innovation has surged rapidly. R: Consequently, companies invested heavily in digital solutions. S: As a result, productivity across industries rose sharply.",
          option_a: "Q-R-S-P", option_b: "P-Q-R-S", option_c: "R-S-Q-P", option_d: "Q-S-P-R",
          correct_answer: "option_a",
          explanation: "Q introduces the main topic (surge in innovation), R follows with action (investment in digital solutions), S details outcome (productivity rise), and P concludes with broad result (economic growth).",
          category: "Verbal Ability", difficulty: "Hard"
        },
        {
          question: "Find the error in the sentence: 'The committee have submitted its report to the chairperson yesterday.'",
          option_a: "The committee have", option_b: "submitted its report", option_c: "to the chairperson", option_d: "yesterday",
          correct_answer: "option_a",
          explanation: "'Committee' acting as a single body takes singular verb 'has', or past tense 'submitted' with yesterday ('The committee submitted...'). Also 'have' conflicts with singular pronoun 'its'.",
          category: "Verbal Ability", difficulty: "Hard"
        },
        {
          question: "Choose the word closest in meaning to PRAGMATIC:",
          option_a: "Theoretical", option_b: "Practical", option_c: "Idealistic", option_d: "Arrogant",
          correct_answer: "option_b",
          explanation: "'Pragmatic' means dealing with things sensibly and realistically based on practical considerations.",
          category: "Verbal Ability", difficulty: "Hard"
        },
        {
          question: "Complete the analogy: EPHEMERAL : PERMANENT :: INNOCUOUS : ?",
          option_a: "Harmless", option_b: "Harmful", option_c: "Innocent", option_d: "Temporary",
          correct_answer: "option_b",
          explanation: "Ephemeral (short-lived) and Permanent are antonyms. Innocuous (harmless) and Harmful are antonyms.",
          category: "Verbal Ability", difficulty: "Hard"
        }
      ];

      const stmt = db.prepare(`
        INSERT INTO questions (question, option_a, option_b, option_c, option_d, correct_answer, explanation, category, difficulty)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      sampleQuestions.forEach(q => {
        stmt.run(q.question, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_answer, q.explanation, q.category, q.difficulty);
      });

      stmt.finalize(() => {
        console.log(`Seeded ${sampleQuestions.length} aptitude questions successfully.`);
      });
    }
  });

  // Additive seed for Data Interpretation (10 questions across Easy, Medium, Hard)
  db.get("SELECT COUNT(*) as count FROM questions WHERE category = 'Data Interpretation'", (err, row) => {
    if (!err && row && row.count === 0) {
      const diQuestions = [
        {
          question: "Monthly Sales (in units): Jan = 120, Feb = 150, Mar = 180, Apr = 150. What is the average monthly sales from Jan to Apr?",
          option_a: "145 units", option_b: "150 units", option_c: "155 units", option_d: "160 units",
          correct_answer: "option_b",
          explanation: "Total sales = 120 + 150 + 180 + 150 = 600 units across 4 months. Average = 600 / 4 = 150 units.",
          category: "Data Interpretation", difficulty: "Easy", topic: "Bar & Table Averages"
        },
        {
          question: "In a company pie chart of 400 employees, Engineering occupies 45%, Sales 25%, Operations 20%, and HR 10%. How many employees work in Operations?",
          option_a: "60", option_b: "80", option_c: "90", option_d: "100",
          correct_answer: "option_b",
          explanation: "Operations share = 20% of 400 = (20 / 100) × 400 = 80 employees.",
          category: "Data Interpretation", difficulty: "Easy", topic: "Pie Charts"
        },
        {
          question: "Revenue Table: Q1 = $40k, Q2 = $50k. What is the percentage increase in revenue from Q1 to Q2?",
          option_a: "20%", option_b: "25%", option_c: "10%", option_d: "30%",
          correct_answer: "option_b",
          explanation: "Increase = $50k - $40k = $10k. Percentage increase = (10 / 40) × 100 = 25%.",
          category: "Data Interpretation", difficulty: "Easy", topic: "Percentage Growth"
        },
        {
          question: "Department Budget Pie Chart: R&D = 90°, Marketing = 72°, Operations = 108°, Admin = 90°. What fraction of the total budget goes to Marketing?",
          option_a: "1/4", option_b: "1/5", option_c: "3/10", option_d: "1/6",
          correct_answer: "option_b",
          explanation: "A full pie chart is 360°. Marketing share = 72° / 360° = 1/5 (or 20%).",
          category: "Data Interpretation", difficulty: "Medium", topic: "Pie Charts"
        },
        {
          question: "Factory Output (Units): Plant A produced 320, 360, 400 in 2023-2025; Plant B produced 280, 340, 380 in the same years. What is the ratio of total Plant A output to Plant B output?",
          option_a: "27 : 25", option_b: "14 : 13", option_c: "9 : 8", option_d: "5 : 4",
          correct_answer: "option_a",
          explanation: "Plant A total = 320 + 360 + 400 = 1080. Plant B total = 280 + 340 + 380 = 1000. Ratio = 1080 : 1000 = 27 : 25.",
          category: "Data Interpretation", difficulty: "Medium", topic: "Comparative Tables"
        },
        {
          question: "Website Traffic Log: Mon 4,000, Tue 5,200, Wed 4,800, Thu 6,000, Fri 5,000. Which day recorded the highest day-over-day percentage jump?",
          option_a: "Tuesday", option_b: "Thursday", option_c: "Wednesday", option_d: "Friday",
          correct_answer: "option_a",
          explanation: "Tue jump = (5200 - 4000) / 4000 = 30%. Thu jump = (6000 - 4800) / 4800 = 25%. Tuesday has the highest growth at 30%.",
          category: "Data Interpretation", difficulty: "Medium", topic: "Line Graphs & Trends"
        },
        {
          question: "Placement Table: Batch of 250 students — 180 appeared for interviews and 144 received offers. What percentage of appearing students did NOT receive an offer?",
          option_a: "15%", option_b: "20%", option_c: "25%", option_d: "36%",
          correct_answer: "option_b",
          explanation: "Students appearing without offers = 180 - 144 = 36. Percentage = (36 / 180) × 100 = 20%.",
          category: "Data Interpretation", difficulty: "Medium", topic: "Bar & Table Averages"
        },
        {
          question: "A company's expenses in 2024 were $480k and profit was 25% on expenses. In 2025, expenses rose by 15% and revenue grew by 20%. What was the 2025 profit?",
          option_a: "$168k", option_b: "$156k", option_c: "$180k", option_d: "$144k",
          correct_answer: "option_a",
          explanation: "2024 Revenue = 480 × 1.25 = $600k. 2025 Revenue = 600 × 1.20 = $720k. 2025 Expenses = 480 × 1.15 = $552k. 2025 Profit = 720 - 552 = $168k.",
          category: "Data Interpretation", difficulty: "Hard", topic: "Profit & Loss Charts"
        },
        {
          question: "Import/Export Chart: In 2022, Imports = $240M and Export/Import ratio = 1.25. In 2023, Exports dropped 10% while Imports stayed unchanged. What was the trade surplus in 2023?",
          option_a: "$30M", option_b: "$60M", option_c: "$45M", option_d: "$24M",
          correct_answer: "option_a",
          explanation: "2022 Exports = 240 × 1.25 = $300M. 2023 Exports = 300 × 0.90 = $270M. With 2023 Imports = $240M, Trade Surplus = 270 - 240 = $30M.",
          category: "Data Interpretation", difficulty: "Hard", topic: "Ratio Charts"
        },
        {
          question: "Caselet Data: Three branches X, Y, Z sold 1,200 laptops total. X sold 35% of total. Y sold 40% more units than Z. How many laptops did Branch Z sell?",
          option_a: "300", option_b: "325", option_c: "350", option_d: "420",
          correct_answer: "option_b",
          explanation: "X = 35% of 1200 = 420. Remaining (Y + Z) = 1200 - 420 = 780. Since Y = 1.4 Z, 2.4 Z = 780 => Z = 780 / 2.4 = 325.",
          category: "Data Interpretation", difficulty: "Hard", topic: "Caselet Analysis"
        }
      ];
      const diStmt = db.prepare(`
        INSERT INTO questions (question, option_a, option_b, option_c, option_d, correct_answer, explanation, category, difficulty, topic, source)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'bank')
      `);
      diQuestions.forEach(q => {
        diStmt.run(q.question, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_answer, q.explanation, q.category, q.difficulty, q.topic);
      });
      diStmt.finalize(() => console.log(`Seeded ${diQuestions.length} Data Interpretation questions successfully.`));
    }
  });

  // Backfill sub-topics for existing seeded questions that still have 'General' or NULL
  db.all("SELECT id, category, question, topic FROM questions WHERE topic IS NULL OR topic = '' OR topic = 'General'", (err, rows) => {
    if (!err && Array.isArray(rows) && rows.length > 0) {
      const inferTopic = (cat, text) => {
        const t = (text || '').toLowerCase();
        if (cat === 'Quantitative Aptitude') {
          if (t.includes('speed') || t.includes('train') || t.includes('car')) return 'Speed, Time & Distance';
          if (t.includes('%') || t.includes('percent') || t.includes('profit') || t.includes('cost price')) return 'Percentages & Profit/Loss';
          if (t.includes('interest') || t.includes('principal') || t.includes('compound')) return 'Simple & Compound Interest';
          if (t.includes('work') || t.includes('pipe') || t.includes('tank')) return 'Time, Work & Pipes';
          if (t.includes('ratio') || t.includes('mixture') || t.includes('average')) return 'Averages, Ratios & Mixtures';
          return 'Quantitative Problem Solving';
        }
        if (cat === 'Logical Reasoning') {
          if (t.includes('sequence') || t.includes('series') || t.includes('missing number')) return 'Number & Pattern Series';
          if (t.includes('coded') || t.includes('pattern')) return 'Coding-Decoding';
          if (t.includes('photograph') || t.includes('uncle') || t.includes('father')) return 'Blood Relations';
          if (t.includes('syllogism') || t.includes('conclusions') || t.includes('assertion')) return 'Syllogisms & Logic';
          if (t.includes('circle') || t.includes('row') || t.includes('walks')) return 'Seating, Ranking & Directions';
          return 'Analytical Reasoning';
        }
        if (cat === 'Verbal Ability') {
          if (t.includes('synonym') || t.includes('antonym') || t.includes('meaning') || t.includes('analogy')) return 'Vocabulary & Analogies';
          if (t.includes('grammatically') || t.includes('error') || t.includes('blank')) return 'Grammar & Sentence Correction';
          if (t.includes('idiom')) return 'Idioms & Usage';
          if (t.includes('order the sentences') || t.includes('paragraph')) return 'Para Jumbles';
          return 'Verbal Comprehension';
        }
        if (cat === 'Data Interpretation') return 'Charts & Data Tables';
        return cat || 'General';
      };
      const up = db.prepare('UPDATE questions SET topic = ? WHERE id = ?');
      rows.forEach(r => up.run(inferTopic(r.category, r.question), r.id));
      up.finalize();
    }
  });

  // Create coding_questions table
  db.run(`
    CREATE TABLE IF NOT EXISTS coding_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      category TEXT NOT NULL,
      example_input TEXT NOT NULL,
      example_output TEXT NOT NULL,
      starter_code TEXT NOT NULL,
      starter_code_java TEXT DEFAULT '',
      starter_code_cpp TEXT DEFAULT '',
      test_cases TEXT NOT NULL,
      hidden_test_cases TEXT DEFAULT '[]',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`ALTER TABLE coding_questions ADD COLUMN starter_code_java TEXT DEFAULT ''`, () => { });
  db.run(`ALTER TABLE coding_questions ADD COLUMN starter_code_cpp TEXT DEFAULT ''`, () => { });
  db.run(`ALTER TABLE coding_questions ADD COLUMN hidden_test_cases TEXT DEFAULT '[]'`, () => { });

  // Create coding_attempts table
  db.run(`
    CREATE TABLE IF NOT EXISTS coding_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      submitted_code TEXT NOT NULL,
      status TEXT NOT NULL,
      language TEXT DEFAULT 'python',
      mode TEXT DEFAULT 'practice',
      runtime_ms REAL,
      memory_kb INTEGER,
      passed_cases INTEGER DEFAULT 0,
      total_cases INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(question_id) REFERENCES coding_questions(id) ON DELETE CASCADE
    )
  `);

  db.run(`ALTER TABLE coding_attempts ADD COLUMN language TEXT DEFAULT 'python'`, () => { });
  db.run(`ALTER TABLE coding_attempts ADD COLUMN mode TEXT DEFAULT 'practice'`, () => { });
  db.run(`ALTER TABLE coding_attempts ADD COLUMN runtime_ms REAL`, () => { });
  db.run(`ALTER TABLE coding_attempts ADD COLUMN memory_kb INTEGER`, () => { });
  db.run(`ALTER TABLE coding_attempts ADD COLUMN passed_cases INTEGER DEFAULT 0`, () => { });
  db.run(`ALTER TABLE coding_attempts ADD COLUMN total_cases INTEGER DEFAULT 0`, () => { });

  // Bookmarked coding problems per user
  db.run(`
    CREATE TABLE IF NOT EXISTS coding_bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, question_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(question_id) REFERENCES coding_questions(id) ON DELETE CASCADE
    )
  `);

  // Seed sample coding questions if coding_questions table is empty
  db.get('SELECT COUNT(*) as count FROM coding_questions', (err, row) => {
    if (!err && row && row.count === 0) {
      console.log('Seeding coding questions into database...');
      const sampleCodingQuestions = [
        {
          title: "Reverse a String",
          description: "Write a function `reverse_string(s)` that takes a string `s` as input and returns the reversed string.",
          difficulty: "Easy",
          category: "Strings",
          example_input: '"hello"',
          example_output: '"olleh"',
          starter_code: "def reverse_string(s):\n    # Write your code here\n    pass",
          test_cases: JSON.stringify([
            { input: "hello", expected_output: "olleh" },
            { input: "world", expected_output: "dlrow" },
            { input: "python", expected_output: "nohtyp" }
          ])
        },
        {
          title: "Palindrome Check",
          description: "Write a function `is_palindrome(s)` that checks whether a given string `s` is a palindrome (reads the same backward as forward). Return `True` if it is a palindrome, otherwise `False`.",
          difficulty: "Easy",
          category: "Strings",
          example_input: '"racecar"',
          example_output: "True",
          starter_code: "def is_palindrome(s):\n    # Write your code here\n    pass",
          test_cases: JSON.stringify([
            { input: "racecar", expected_output: true },
            { input: "hello", expected_output: false },
            { input: "madam", expected_output: true }
          ])
        },
        {
          title: "Prime Number Check",
          description: "Write a function `is_prime(n)` that takes an integer `n` and returns `True` if `n` is a prime number, otherwise `False`.",
          difficulty: "Easy",
          category: "Math",
          example_input: "7",
          example_output: "True",
          starter_code: "def is_prime(n):\n    # Write your code here\n    pass",
          test_cases: JSON.stringify([
            { input: 7, expected_output: true },
            { input: 4, expected_output: false },
            { input: 13, expected_output: true },
            { input: 1, expected_output: false }
          ])
        },
        {
          title: "Fibonacci Series",
          description: "Write a function `fibonacci(n)` that returns a list containing the first `n` numbers of the Fibonacci sequence starting with `0` and `1`.",
          difficulty: "Medium",
          category: "Algorithms",
          example_input: "5",
          example_output: "[0, 1, 1, 2, 3]",
          starter_code: "def fibonacci(n):\n    # Write your code here\n    pass",
          test_cases: JSON.stringify([
            { input: 5, expected_output: [0, 1, 1, 2, 3] },
            { input: 1, expected_output: [0] },
            { input: 7, expected_output: [0, 1, 1, 2, 3, 5, 8] }
          ])
        },
        {
          title: "Factorial of a Number",
          description: "Write a function `factorial(n)` that calculates and returns the factorial of a non-negative integer `n` (n!).",
          difficulty: "Easy",
          category: "Math",
          example_input: "5",
          example_output: "120",
          starter_code: "def factorial(n):\n    # Write your code here\n    pass",
          test_cases: JSON.stringify([
            { input: 5, expected_output: 120 },
            { input: 0, expected_output: 1 },
            { input: 6, expected_output: 720 }
          ])
        },
        {
          title: "Largest Number in List",
          description: "Write a function `find_largest(numbers)` that takes a list of numbers and returns the largest number in the list.",
          difficulty: "Easy",
          category: "Arrays",
          example_input: "[3, 7, 2, 9, 5]",
          example_output: "9",
          starter_code: "def find_largest(numbers):\n    # Write your code here\n    pass",
          test_cases: JSON.stringify([
            { input: [3, 7, 2, 9, 5], expected_output: 9 },
            { input: [-10, -5, -2, -20], expected_output: -2 },
            { input: [42], expected_output: 42 }
          ])
        },
        {
          title: "Count Vowels in String",
          description: "Write a function `count_vowels(s)` that takes a string `s` and returns the total count of vowels (a, e, i, o, u - case insensitive).",
          difficulty: "Easy",
          category: "Strings",
          example_input: '"interview"',
          example_output: "4",
          starter_code: "def count_vowels(s):\n    # Write your code here\n    pass",
          test_cases: JSON.stringify([
            { input: "interview", expected_output: 4 },
            { input: "xyz", expected_output: 0 },
            { input: "PrepSmart", expected_output: 2 }
          ])
        },
        {
          title: "Sum of Array Elements",
          description: "Write a function `sum_array(arr)` that accepts a list of integers and returns the total sum of all elements.",
          difficulty: "Easy",
          category: "Arrays",
          example_input: "[1, 2, 3, 4, 5]",
          example_output: "15",
          starter_code: "def sum_array(arr):\n    # Write your code here\n    pass",
          test_cases: JSON.stringify([
            { input: [1, 2, 3, 4, 5], expected_output: 15 },
            { input: [], expected_output: 0 },
            { input: [10, -5, 5], expected_output: 10 }
          ])
        },
        {
          title: "Even or Odd Check",
          description: "Write a function `even_or_odd(number)` that takes an integer `number` and returns `'Even'` if the number is even, and `'Odd'` if it is odd.",
          difficulty: "Easy",
          category: "Basics",
          example_input: "42",
          example_output: '"Even"',
          starter_code: "def even_or_odd(number):\n    # Write your code here\n    pass",
          test_cases: JSON.stringify([
            { input: 42, expected_output: "Even" },
            { input: 7, expected_output: "Odd" },
            { input: 0, expected_output: "Even" }
          ])
        },
        {
          title: "Remove Duplicates from List",
          description: "Write a function `remove_duplicates(lst)` that accepts a list `lst` and returns a new list with duplicate elements removed while preserving original order.",
          difficulty: "Medium",
          category: "Arrays",
          example_input: "[1, 2, 2, 3, 4, 4, 5]",
          example_output: "[1, 2, 3, 4, 5]",
          starter_code: "def remove_duplicates(lst):\n    # Write your code here\n    pass",
          test_cases: JSON.stringify([
            { input: [1, 2, 2, 3, 4, 4, 5], expected_output: [1, 2, 3, 4, 5] },
            { input: ["a", "b", "a", "c"], expected_output: ["a", "b", "c"] }
          ])
        }
      ];

      const stmt = db.prepare(`
        INSERT INTO coding_questions (title, description, difficulty, category, example_input, example_output, starter_code, test_cases)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      sampleCodingQuestions.forEach(q => {
        stmt.run(q.title, q.description, q.difficulty, q.category, q.example_input, q.example_output, q.starter_code, q.test_cases);
      });

      stmt.finalize(() => {
        console.log(`Seeded ${sampleCodingQuestions.length} coding questions successfully.`);
      });
    }
  });

  // Backfill Java/C++ starter templates and hidden edge test cases onto existing coding_questions
  db.all("SELECT id, title, starter_code, starter_code_java, starter_code_cpp, hidden_test_cases FROM coding_questions", (err, cRows) => {
    if (!err && Array.isArray(cRows)) {
      const hiddenMap = {
        'Reverse a String': [
          { input: '', expected_output: '' },
          { input: 'a', expected_output: 'a' }
        ],
        'Palindrome Check': [
          { input: 'a', expected_output: true },
          { input: 'level', expected_output: true }
        ],
        'Prime Number Check': [
          { input: 2, expected_output: true },
          { input: 0, expected_output: false },
          { input: 29, expected_output: true }
        ],
        'Fibonacci Series': [
          { input: 2, expected_output: [0, 1] },
          { input: 6, expected_output: [0, 1, 1, 2, 3, 5] }
        ],
        'Factorial of a Number': [
          { input: 1, expected_output: 1 },
          { input: 7, expected_output: 5040 }
        ],
        'Largest Number in List': [
          { input: [0, -1, -5], expected_output: 0 },
          { input: [100, 99, 100], expected_output: 100 }
        ],
        'Count Vowels in String': [
          { input: 'AEIOU', expected_output: 5 },
          { input: '', expected_output: 0 }
        ],
        'Sum of Array Elements': [
          { input: [-3, -7, 10], expected_output: 0 },
          { input: [100], expected_output: 100 }
        ],
        'Even or Odd Check': [
          { input: -4, expected_output: 'Even' },
          { input: -3, expected_output: 'Odd' }
        ],
        'Remove Duplicates from List': [
          { input: [], expected_output: [] },
          { input: [5, 5, 5], expected_output: [5] }
        ]
      };

      const templateByTitle = {
        'Reverse a String': {
          java: 'public class Solution {\n  public static String reverseString(String s) {\n    // Write your code here\n    return "";\n  }\n}',
          cpp: '#include <string>\nusing namespace std;\n\nstring reverseString(string s) {\n  // Write your code here\n  return "";\n}'
        },
        'Palindrome Check': {
          java: 'public class Solution {\n  public static boolean isPalindrome(String s) {\n    // Write your code here\n    return false;\n  }\n}',
          cpp: '#include <string>\nusing namespace std;\n\nbool isPalindrome(string s) {\n  // Write your code here\n  return false;\n}'
        },
        'Prime Number Check': {
          java: 'public class Solution {\n  public static boolean isPrime(int n) {\n    // Write your code here\n    return false;\n  }\n}',
          cpp: 'bool isPrime(int n) {\n  // Write your code here\n  return false;\n}'
        },
        'Fibonacci Series': {
          java: 'import java.util.*;\npublic class Solution {\n  public static List<Integer> fibonacci(int n) {\n    // Write your code here\n    return new ArrayList<>();\n  }\n}',
          cpp: '#include <vector>\nusing namespace std;\n\nvector<int> fibonacci(int n) {\n  // Write your code here\n  return {};\n}'
        },
        'Factorial of a Number': {
          java: 'public class Solution {\n  public static long factorial(int n) {\n    // Write your code here\n    return 1;\n  }\n}',
          cpp: 'long long factorial(int n) {\n  // Write your code here\n  return 1;\n}'
        },
        'Largest Number in List': {
          java: 'public class Solution {\n  public static int findLargest(int[] numbers) {\n    // Write your code here\n    return 0;\n  }\n}',
          cpp: '#include <vector>\nusing namespace std;\n\nint findLargest(vector<int> numbers) {\n  // Write your code here\n  return 0;\n}'
        },
        'Count Vowels in String': {
          java: 'public class Solution {\n  public static int countVowels(String s) {\n    // Write your code here\n    return 0;\n  }\n}',
          cpp: '#include <string>\nusing namespace std;\n\nint countVowels(string s) {\n  // Write your code here\n  return 0;\n}'
        },
        'Sum of Array Elements': {
          java: 'public class Solution {\n  public static long sumArray(int[] arr) {\n    // Write your code here\n    return 0;\n  }\n}',
          cpp: '#include <vector>\nusing namespace std;\n\nlong long sumArray(vector<int> arr) {\n  // Write your code here\n  return 0;\n}'
        },
        'Even or Odd Check': {
          java: 'public class Solution {\n  public static String evenOrOdd(int number) {\n    // Write your code here\n    return "";\n  }\n}',
          cpp: '#include <string>\nusing namespace std;\n\nstring evenOrOdd(int number) {\n  // Write your code here\n  return "";\n}'
        },
        'Remove Duplicates from List': {
          java: 'import java.util.*;\npublic class Solution {\n  public static List<String> removeDuplicates(List<String> lst) {\n    // Write your code here\n    return new ArrayList<>();\n  }\n}',
          cpp: '#include <vector>\n#include <string>\nusing namespace std;\n\nvector<string> removeDuplicates(vector<string> lst) {\n  // Write your code here\n  return {};\n}'
        }
      };

      const upd = db.prepare(`UPDATE coding_questions SET starter_code_java = ?, starter_code_cpp = ?, hidden_test_cases = ? WHERE id = ?`);
      cRows.forEach(r => {
        const tmpl = templateByTitle[r.title] || {
          java: 'public class Solution {\n  public static String solve(String input) {\n    // Write your code here\n    return "";\n  }\n}',
          cpp: '#include <string>\nusing namespace std;\n\nstring solve(string input) {\n  // Write your code here\n  return "";\n}'
        };
        const javaCode = (r.starter_code_java && r.starter_code_java.trim()) ? r.starter_code_java : tmpl.java;
        const cppCode = (r.starter_code_cpp && r.starter_code_cpp.trim()) ? r.starter_code_cpp : tmpl.cpp;
        let hidJson = r.hidden_test_cases;
        if (!hidJson || hidJson === '[]') {
          hidJson = JSON.stringify(hiddenMap[r.title] || []);
        }
        upd.run(javaCode, cppCode, hidJson, r.id);
      });
      upd.finalize();
    }
  });

  // Additive seed for 2 Hard Coding challenges if none exist yet
  db.get("SELECT COUNT(*) as count FROM coding_questions WHERE difficulty = 'Hard'", (err, row) => {
    if (!err && row && row.count === 0) {
      const hardProblems = [
        {
          title: 'Maximum Subarray Sum',
          description: 'Write a function `max_subarray_sum(numbers)` that accepts a non-empty list of integers `numbers` and returns the largest sum of any contiguous subarray (Kadane\'s Algorithm).',
          difficulty: 'Hard',
          category: 'Algorithms',
          example_input: '[-2, 1, -3, 4, -1, 2, 1, -5, 4]',
          example_output: '6',
          starter_code: 'def max_subarray_sum(numbers):\n    # Write your code here (Kadane\'s Algorithm recommended)\n    pass',
          starter_code_java: 'public class Solution {\n  public static int maxSubarraySum(int[] numbers) {\n    // Write your code here\n    return 0;\n  }\n}',
          starter_code_cpp: '#include <vector>\nusing namespace std;\n\nint maxSubarraySum(vector<int> numbers) {\n  // Write your code here\n  return 0;\n}',
          test_cases: JSON.stringify([
            { input: [-2, 1, -3, 4, -1, 2, 1, -5, 4], expected_output: 6 },
            { input: [1], expected_output: 1 },
            { input: [5, 4, -1, 7, 8], expected_output: 23 }
          ]),
          hidden_test_cases: JSON.stringify([
            { input: [-5, -2, -8, -1], expected_output: -1 },
            { input: [0, 0, -1, 2, 3], expected_output: 5 }
          ])
        },
        {
          title: 'Longest Palindromic Substring Length',
          description: 'Write a function `longest_palindrome_len(s)` that accepts a string `s` and returns the integer length of the longest palindromic substring inside `s`.',
          difficulty: 'Hard',
          category: 'Dynamic Programming',
          example_input: '"babad"',
          example_output: '3',
          starter_code: 'def longest_palindrome_len(s):\n    # Write your code here\n    pass',
          starter_code_java: 'public class Solution {\n  public static int longestPalindromeLen(String s) {\n    // Write your code here\n    return 0;\n  }\n}',
          starter_code_cpp: '#include <string>\nusing namespace std;\n\nint longestPalindromeLen(string s) {\n  // Write your code here\n  return 0;\n}',
          test_cases: JSON.stringify([
            { input: 'babad', expected_output: 3 },
            { input: 'cbbd', expected_output: 2 },
            { input: 'racecar', expected_output: 7 }
          ]),
          hidden_test_cases: JSON.stringify([
            { input: '', expected_output: 0 },
            { input: 'a', expected_output: 1 },
            { input: 'forgeeksskeegfor', expected_output: 10 }
          ])
        }
      ];
      const hStmt = db.prepare(`
        INSERT INTO coding_questions
          (title, description, difficulty, category, example_input, example_output, starter_code, starter_code_java, starter_code_cpp, test_cases, hidden_test_cases)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      hardProblems.forEach(p => {
        hStmt.run(p.title, p.description, p.difficulty, p.category, p.example_input, p.example_output, p.starter_code, p.starter_code_java, p.starter_code_cpp, p.test_cases, p.hidden_test_cases);
      });
      hStmt.finalize();
    }
  });

  // Create technical_questions table
  db.run(`
    CREATE TABLE IF NOT EXISTS technical_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      option_a TEXT NOT NULL,
      option_b TEXT NOT NULL,
      option_c TEXT NOT NULL,
      option_d TEXT NOT NULL,
      answer TEXT NOT NULL,
      explanation TEXT NOT NULL,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create technical_attempts table
  db.run(`
    CREATE TABLE IF NOT EXISTS technical_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      score INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      correct_answers INTEGER NOT NULL,
      wrong_answers INTEGER NOT NULL,
      percentage REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Seed 30+ sample technical questions if technical_questions table is empty
  db.get('SELECT COUNT(*) as count FROM technical_questions', (err, row) => {
    if (!err && row && row.count === 0) {
      console.log('Seeding technical interview questions into database...');
      const sampleTechQuestions = [
        // Python (4)
        {
          question: "What is the return type of `type([])` in Python?",
          option_a: "<class 'list'>", option_b: "<class 'tuple'>", option_c: "<class 'dict'>", option_d: "<class 'array'>",
          answer: "option_a",
          explanation: "In Python, `[]` defines a list literal, so `type([])` returns `<class 'list'>`.",
          category: "Python", difficulty: "Easy"
        },
        {
          question: "Which block in Python exception handling is guaranteed to run clean-up code regardless of errors?",
          option_a: "catch", option_b: "finally", option_c: "else", option_d: "defer",
          answer: "option_b",
          explanation: "The `finally` block executes whether an exception occurs or not, making it ideal for resource cleanup.",
          category: "Python", difficulty: "Medium"
        },
        {
          question: "What is a Python generator function?",
          option_a: "A tool to generate random numbers",
          option_b: "A function that uses `yield` to return a lazy iterator",
          option_c: "A class constructor",
          option_d: "A module compiler",
          answer: "option_b",
          explanation: "Generators contain `yield` statements, returning an iterator that produces values one at a time on demand.",
          category: "Python", difficulty: "Medium"
        },
        {
          question: "What is the GIL in CPython?",
          option_a: "General Interpreter Logic",
          option_b: "Global Interpreter Lock",
          option_c: "Graphical Interface Layer",
          option_d: "Garbage Inspection Loop",
          answer: "option_b",
          explanation: "The Global Interpreter Lock (GIL) is a mutex in CPython that prevents multiple native threads from executing bytecode simultaneously.",
          category: "Python", difficulty: "Hard"
        },

        // Java (4)
        {
          question: "Which keyword is used to inherit a class in Java?",
          option_a: "implements", option_b: "extends", option_c: "inherits", option_d: "using",
          answer: "option_b",
          explanation: "In Java, the `extends` keyword is used by a child class to inherit attributes and methods from a superclass.",
          category: "Java", difficulty: "Easy"
        },
        {
          question: "What is the distinction between `final`, `finally`, and `finalize` in Java?",
          option_a: "All three are identical reserved words",
          option_b: "`final` is a keyword/modifier, `finally` is an exception block, and `finalize` is a method in Object class",
          option_c: "`finally` is an interface",
          option_d: "`finalize` is a loop statement",
          answer: "option_b",
          explanation: "`final` declares constants/prevents overriding, `finally` runs post try-catch, and `finalize()` is called prior to garbage collection.",
          category: "Java", difficulty: "Medium"
        },
        {
          question: "Why are String objects immutable in Java?",
          option_a: "To support String Pool caching, thread safety, and security",
          option_b: "Due to memory limitations",
          option_c: "Java compiler bug",
          option_d: "To prevent concatenation",
          answer: "option_a",
          explanation: "Immutability allows String pooling, enhances security for network connections, and guarantees thread safety across concurrent threads.",
          category: "Java", difficulty: "Medium"
        },
        {
          question: "In the Java Heap Memory Model, how is the Young Generation subdivided?",
          option_a: "Stack and Heap",
          option_b: "Eden Space, Survivor 0 (S0), and Survivor 1 (S1)",
          option_c: "Metaspace and Code Cache",
          option_d: "Native Memory and PermGen",
          answer: "option_b",
          explanation: "The Young Generation consists of an Eden space where new objects are allocated and two Survivor spaces (S0 and S1).",
          category: "Java", difficulty: "Hard"
        },

        // C (4)
        {
          question: "What operator retrieves the memory address of a variable in C?",
          option_a: "*", option_b: "&", option_c: "->", option_d: "%",
          answer: "option_b",
          explanation: "The `&` (address-of) operator yields the memory address of a variable in C.",
          category: "C", difficulty: "Easy"
        },
        {
          question: "What is a dangling pointer in C programming?",
          option_a: "A NULL pointer",
          option_b: "A pointer pointing to a memory location that has been deallocated",
          option_c: "An uninitialized pointer",
          option_d: "A pointer to a function",
          answer: "option_b",
          explanation: "A dangling pointer arises when memory referenced by a pointer is freed, leaving the pointer addressing invalid memory.",
          category: "C", difficulty: "Medium"
        },
        {
          question: "How do `malloc()` and `calloc()` differ in dynamic memory allocation?",
          option_a: "`calloc()` initializes allocated memory to zero; `malloc()` leaves uninitialized memory",
          option_b: "`malloc()` takes two arguments",
          option_c: "`calloc()` never returns NULL",
          option_d: "`malloc()` allocates on stack",
          answer: "option_a",
          explanation: "`calloc(n, size)` allocates contiguous memory and clears all bits to 0, whereas `malloc(size)` leaves garbage memory values.",
          category: "C", difficulty: "Medium"
        },
        {
          question: "What does the `volatile` qualifier inform the C compiler?",
          option_a: "The variable should be stored in CPU register",
          option_b: "The variable value may be modified by external hardware/threads, preventing compiler optimization",
          option_c: "The variable is constant",
          option_d: "The variable is private",
          answer: "option_b",
          explanation: "`volatile` tells the compiler that a variable's value can change unexpectedly, instructing it not to optimize out reads or writes.",
          category: "C", difficulty: "Hard"
        },

        // SQL (4)
        {
          question: "Which SQL clause filters records BEFORE grouping is applied?",
          option_a: "HAVING", option_b: "WHERE", option_c: "ORDER BY", option_d: "GROUP BY",
          answer: "option_b",
          explanation: "`WHERE` filters individual rows prior to grouping, while `HAVING` filters aggregated group records.",
          category: "SQL", difficulty: "Easy"
        },
        {
          question: "What is the key difference between `UNION` and `UNION ALL`?",
          option_a: "`UNION` removes duplicate rows, while `UNION ALL` includes duplicates",
          option_b: "`UNION ALL` is slower",
          option_c: "`UNION` joins tables horizontally",
          option_d: "`UNION ALL` requires different columns",
          answer: "option_a",
          explanation: "`UNION` runs a distinct check to eliminate duplicates from combined queries; `UNION ALL` appends all rows directly.",
          category: "SQL", difficulty: "Medium"
        },
        {
          question: "Which JOIN returns all records when there is a match in either left or right table?",
          option_a: "INNER JOIN", option_b: "LEFT JOIN", option_c: "RIGHT JOIN", option_d: "FULL OUTER JOIN",
          answer: "option_d",
          explanation: "`FULL OUTER JOIN` produces the set of all records from both left and right tables, filling missing matches with NULL.",
          category: "SQL", difficulty: "Medium"
        },
        {
          question: "What distinguishes an Index Seek from an Index Scan in SQL database tuning?",
          option_a: "Seek reads whole table; scan reads one row",
          option_b: "Index Seek navigates B-tree directly to target rows; Index Scan reads through entire index pages",
          option_c: "They perform identically",
          option_d: "Seek is only for non-clustered indexes",
          answer: "option_b",
          explanation: "Index Seek uses B-tree pointers to jump directly to specific records, whereas Index Scan traverses all index leaf pages.",
          category: "SQL", difficulty: "Hard"
        },

        // DBMS (4)
        {
          question: "What does ACID stand for in Database Management Systems?",
          option_a: "Atomicity, Consistency, Isolation, Durability",
          option_b: "Accuracy, Control, Integrity, Data",
          option_c: "Access, Concurrency, Isolation, Distribution",
          option_d: "Atomicity, Communication, Integration, Data",
          answer: "option_a",
          explanation: "ACID principles guarantee reliable processing of database transactions.",
          category: "DBMS", difficulty: "Easy"
        },
        {
          question: "Which normal form is specifically designed to eliminate transitive dependencies?",
          option_a: "1NF", option_b: "2NF", option_c: "3NF", option_d: "BCNF",
          answer: "option_c",
          explanation: "Third Normal Form (3NF) requires 2NF and ensures that no non-prime attribute depends transitively on a candidate key.",
          category: "DBMS", difficulty: "Medium"
        },
        {
          question: "What is a Deadlock condition in DBMS?",
          option_a: "Missing DB driver",
          option_b: "A state where two or more transactions are waiting indefinitely for locks held by each other",
          option_c: "Corrupted primary key",
          option_d: "Server power failure",
          answer: "option_b",
          explanation: "Deadlock occurs when transactions form a circular dependency, each waiting for locks released by the other.",
          category: "DBMS", difficulty: "Medium"
        },
        {
          question: "What characterizes the Two-Phase Locking (2PL) protocol?",
          option_a: "A backup protocol",
          option_b: "Transactions acquire locks in a Growing Phase and release locks in a Shrinking Phase",
          option_c: "A network security handshake",
          option_d: "A query parsing rule",
          answer: "option_b",
          explanation: "2PL enforces serializability by separating lock operations into a Growing Phase (locking only) and Shrinking Phase (releasing only).",
          category: "DBMS", difficulty: "Hard"
        },

        // OOP (4)
        {
          question: "Which OOP principle hides internal complexity and exposes only essential interface features?",
          option_a: "Inheritance", option_b: "Abstraction", option_c: "Polymorphism", option_d: "Coupling",
          answer: "option_b",
          explanation: "Abstraction isolates implementation details behind simplified public interfaces.",
          category: "OOP", difficulty: "Easy"
        },
        {
          question: "How do Method Overloading and Method Overriding differ?",
          option_a: "Overloading occurs in the same class with different signatures; Overriding occurs in sub-classes with identical signatures",
          option_b: "Overloading is runtime; Overriding is compile-time",
          option_c: "Overloading requires inheritance",
          option_d: "Overriding changes parameter types",
          answer: "option_a",
          explanation: "Overloading (compile-time) alters method signatures in one class; Overriding (runtime) replaces superclass method logic in a child class.",
          category: "OOP", difficulty: "Medium"
        },
        {
          question: "What defines Encapsulation in Object-Oriented Design?",
          option_a: "Deriving child classes",
          option_b: "Bundling state data and behavior into a single class unit while restricting external direct access",
          option_c: "Dynamic method resolution",
          option_d: "Interface inheritance",
          answer: "option_b",
          explanation: "Encapsulation protects object state by restricting field access and providing controlled getter/setter methods.",
          category: "OOP", difficulty: "Medium"
        },
        {
          question: "What is the Dependency Inversion Principle (D in SOLID)?",
          option_a: "High-level modules should not depend on low-level modules; both should depend on abstractions",
          option_b: "Classes should have multiple responsibilities",
          option_c: "Subclasses must throw exceptions for unused methods",
          option_d: "Interfaces should contain all system methods",
          answer: "option_a",
          explanation: "Dependency Inversion dictates that software entities should depend upon abstractions rather than concrete implementations.",
          category: "OOP", difficulty: "Hard"
        },

        // HTML/CSS (3)
        {
          question: "Which semantic HTML5 tag represents the primary content unique to a document?",
          option_a: "<section>", option_b: "<main>", option_c: "<content>", option_d: "<div>",
          answer: "option_b",
          explanation: "The `<main>` tag encloses the core content directly related to or unique to the central topic of the page.",
          category: "HTML/CSS", difficulty: "Easy"
        },
        {
          question: "What is the correct order of the CSS Box Model from innermost to outermost layer?",
          option_a: "Content -> Padding -> Border -> Margin",
          option_b: "Margin -> Border -> Padding -> Content",
          option_c: "Content -> Border -> Padding -> Margin",
          option_d: "Padding -> Content -> Margin -> Border",
          answer: "option_a",
          explanation: "The CSS box model layers from inside out are: Content area, Padding, Border, and Margin.",
          category: "HTML/CSS", difficulty: "Medium"
        },
        {
          question: "What is the difference between `display: none` and `visibility: hidden` in CSS rendering?",
          option_a: "`display: none` removes element from DOM flow taking 0 space; `visibility: hidden` hides element while reserving layout space",
          option_b: "`visibility: hidden` removes element space",
          option_c: "They act identically",
          option_d: "`display: none` applies only to inline elements",
          answer: "option_a",
          explanation: "`display: none` collapses element space completely. `visibility: hidden` leaves an invisible block maintaining original layout dimensions.",
          category: "HTML/CSS", difficulty: "Hard"
        },

        // JavaScript (3)
        {
          question: "What is the result of `typeof NaN` in JavaScript?",
          option_a: "\"number\"", option_b: "\"NaN\"", option_c: "\"undefined\"", option_d: "\"object\"",
          answer: "option_a",
          explanation: "In JavaScript specifications, `NaN` (Not-a-Number) is classified under the numeric data type, so `typeof NaN` evaluates to `'number'`.",
          category: "JavaScript", difficulty: "Easy"
        },
        {
          question: "What constitutes a Closure in JavaScript?",
          option_a: "A function bundled together with references to its surrounding lexical environment",
          option_b: "A script tag closing tag",
          option_c: "A catch block",
          option_d: "An object destructor",
          answer: "option_a",
          explanation: "A closure grants an inner function access to its outer scope variables even after the outer enclosing function has finished execution.",
          category: "JavaScript", difficulty: "Medium"
        },
        {
          question: "What is Event Delegation in JavaScript DOM manipulation?",
          option_a: "Attaching event handlers to every descendant node",
          option_b: "Attaching a single event listener to a parent container to handle events triggered by descendants via event bubbling",
          option_c: "Cancelling event propagation",
          option_d: "Delegating execution to Web Workers",
          answer: "option_b",
          explanation: "Event delegation uses event bubbling to catch and manage events at a parent level instead of binding listeners to individual child elements.",
          category: "JavaScript", difficulty: "Hard"
        }
      ];

      const stmt = db.prepare(`
        INSERT INTO technical_questions (question, option_a, option_b, option_c, option_d, answer, explanation, category, difficulty)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      sampleTechQuestions.forEach(q => {
        stmt.run(q.question, q.option_a, q.option_b, q.option_c, q.option_d, q.answer, q.explanation, q.category, q.difficulty);
      });

      stmt.finalize(() => {
        console.log(`Seeded ${sampleTechQuestions.length} technical interview questions successfully.`);
      });
    }
  });

  // Create mock_interviews table
  db.run(`
    CREATE TABLE IF NOT EXISTS mock_interviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      target_role TEXT NOT NULL,
      interview_type TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      questions TEXT NOT NULL,
      answers TEXT NOT NULL,
      scores TEXT NOT NULL,
      feedback TEXT NOT NULL,
      final_score INTEGER NOT NULL,
      strengths TEXT NOT NULL,
      weaknesses TEXT NOT NULL,
      suggestions TEXT NOT NULL,
      recommended_topics TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create resume_analyses table
  db.run(`
    CREATE TABLE IF NOT EXISTS resume_analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      filename TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      target_role TEXT NOT NULL,
      score INTEGER NOT NULL,
      match_percentage INTEGER NOT NULL,
      analysis_result TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create progress_recommendations table
  db.run(`
    CREATE TABLE IF NOT EXISTS progress_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      overall_score INTEGER NOT NULL,
      weakest_area TEXT NOT NULL,
      top_recommendation TEXT NOT NULL,
      recommendations_json TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create student_skill_profiles table
  db.run(`
    CREATE TABLE IF NOT EXISTS student_skill_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      skill_name TEXT NOT NULL,
      category TEXT NOT NULL,
      proficiency_score REAL DEFAULT 0.0,
      confidence_level REAL DEFAULT 0.0,
      verified_by_testing INTEGER DEFAULT 0,
      source_modules TEXT NOT NULL DEFAULT '[]',
      last_evaluated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      mastery_score REAL DEFAULT 60.0,
      trend_direction TEXT DEFAULT 'stable',
      attempt_count INTEGER DEFAULT 0,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, skill_name)
    )
  `);

  // Safe ALTER TABLE migrations for existing databases
  db.run(`ALTER TABLE student_skill_profiles ADD COLUMN mastery_score REAL DEFAULT 60.0`, () => { });
  db.run(`ALTER TABLE student_skill_profiles ADD COLUMN trend_direction TEXT DEFAULT 'stable'`, () => { });
  db.run(`ALTER TABLE student_skill_profiles ADD COLUMN attempt_count INTEGER DEFAULT 0`, () => { });

  // User preference columns (added safely — ignore error if already exists)
  db.run(`ALTER TABLE users ADD COLUMN theme_mode TEXT DEFAULT 'dark'`, () => { });
  db.run(`ALTER TABLE users ADD COLUMN accent_color TEXT DEFAULT 'indigo'`, () => { });
  db.run(`ALTER TABLE users ADD COLUMN language TEXT DEFAULT 'en'`, () => { });
  db.run(`ALTER TABLE users ADD COLUMN avatar_color TEXT DEFAULT 'blue'`, () => { });
  db.run(`ALTER TABLE users ADD COLUMN photo_url TEXT DEFAULT NULL`, () => { });
  db.run(`ALTER TABLE users ADD COLUMN degree TEXT DEFAULT ''`, () => { });
  db.run(`ALTER TABLE users ADD COLUMN graduation_year INTEGER DEFAULT 2026`, () => { });

  // Additive Resume Analyzer columns for JD matching & checklist persistence
  db.run(`ALTER TABLE resume_analyses ADD COLUMN job_description TEXT DEFAULT ''`, () => { });
  db.run(`ALTER TABLE resume_analyses ADD COLUMN extracted_text TEXT DEFAULT ''`, () => { });
  db.run(`ALTER TABLE resume_analyses ADD COLUMN checklist_state TEXT DEFAULT '{}'`, () => { });

  // Additive tables for AI Personal Placement Coach
  db.run(`
    CREATE TABLE IF NOT EXISTS ai_coach_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      role TEXT NOT NULL,
      message TEXT NOT NULL,
      intent TEXT DEFAULT 'general',
      structured_json TEXT,
      ai_source TEXT DEFAULT 'fallback',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS ai_study_plan_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      plan_date TEXT NOT NULL,
      title TEXT NOT NULL,
      topic TEXT NOT NULL,
      module_key TEXT NOT NULL,
      reason TEXT NOT NULL,
      priority TEXT DEFAULT 'Medium',
      estimated_minutes INTEGER DEFAULT 20,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Additive tables for Adaptive Aptitude Learning System
  db.run(`
    CREATE TABLE IF NOT EXISTS aptitude_session_drafts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      mode TEXT DEFAULT 'standard',
      question_ids_json TEXT NOT NULL,
      answers_json TEXT DEFAULT '{}',
      marked_review_json TEXT DEFAULT '[]',
      question_times_json TEXT DEFAULT '{}',
      current_index INTEGER DEFAULT 0,
      overall_elapsed_sec INTEGER DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS aptitude_bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, question_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(question_id) REFERENCES questions(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS aptitude_mistakes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      last_selected_option TEXT,
      wrong_count INTEGER DEFAULT 1,
      resolved INTEGER DEFAULT 0,
      last_missed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_practiced_at DATETIME,
      UNIQUE(user_id, question_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(question_id) REFERENCES questions(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS ai_coach_recommendation_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      overall_score INTEGER NOT NULL,
      recommendations_json TEXT NOT NULL,
      adaptive_levels_json TEXT DEFAULT '{}',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Company-Specific Placement Preparation Module tables
  db.run(`
    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      industry TEXT NOT NULL,
      company_type TEXT NOT NULL,
      headquarters TEXT DEFAULT '',
      overview TEXT NOT NULL,
      verified_source_note TEXT NOT NULL,
      historical_pattern_note TEXT NOT NULL,
      roles_json TEXT NOT NULL,
      aptitude_topics_json TEXT NOT NULL,
      coding_topics_json TEXT NOT NULL,
      technical_topics_json TEXT NOT NULL,
      hr_themes_json TEXT NOT NULL,
      mock_pattern_json TEXT NOT NULL,
      category TEXT DEFAULT 'Product-Based',
      careers_url TEXT DEFAULT '',
      locations_json TEXT DEFAULT '[]',
      work_modes_json TEXT DEFAULT '["On-site"]',
      experience_levels_json TEXT DEFAULT '["Fresher"]',
      eligibility_note TEXT DEFAULT '',
      logo_badge TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`ALTER TABLE companies ADD COLUMN category TEXT DEFAULT 'Product-Based'`, () => { });
  db.run(`ALTER TABLE companies ADD COLUMN careers_url TEXT DEFAULT ''`, () => { });
  db.run(`ALTER TABLE companies ADD COLUMN locations_json TEXT DEFAULT '[]'`, () => { });
  db.run(`ALTER TABLE companies ADD COLUMN work_modes_json TEXT DEFAULT '["On-site"]'`, () => { });
  db.run(`ALTER TABLE companies ADD COLUMN experience_levels_json TEXT DEFAULT '["Fresher"]'`, () => { });
  db.run(`ALTER TABLE companies ADD COLUMN eligibility_note TEXT DEFAULT ''`, () => { });
  db.run(`ALTER TABLE companies ADD COLUMN logo_badge TEXT DEFAULT ''`, () => { });

  db.run(`
    CREATE TABLE IF NOT EXISTS company_bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      company_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, company_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(company_id) REFERENCES companies(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS company_prep_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      company_id INTEGER NOT NULL,
      role_name TEXT NOT NULL,
      roadmap_json TEXT NOT NULL,
      checklist_state_json TEXT DEFAULT '{}',
      readiness_snapshot INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, company_id, role_name),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(company_id) REFERENCES companies(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS company_mock_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_uid TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      company_id INTEGER NOT NULL,
      role_name TEXT NOT NULL,
      questions_meta_json TEXT NOT NULL,
      submitted INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(company_id) REFERENCES companies(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS company_mock_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      company_id INTEGER NOT NULL,
      role_name TEXT NOT NULL,
      total_questions INTEGER NOT NULL,
      correct_answers INTEGER NOT NULL,
      score_percentage INTEGER NOT NULL,
      breakdown_json TEXT DEFAULT '{}',
      answers_json TEXT DEFAULT '[]',
      time_spent_sec INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(company_id) REFERENCES companies(id) ON DELETE CASCADE
    )
  `);

  // Additive columns for Voice-Based AI Mock Interview transcripts, mode, privacy consent, and 5D scoring
  db.run(`ALTER TABLE mock_interviews ADD COLUMN interview_mode TEXT DEFAULT 'voice'`, () => { });
  db.run(`ALTER TABLE mock_interviews ADD COLUMN duration_sec INTEGER DEFAULT 0`, () => { });
  db.run(`ALTER TABLE mock_interviews ADD COLUMN audio_consent INTEGER DEFAULT 0`, () => { });
  db.run(`ALTER TABLE mock_interviews ADD COLUMN transcript_json TEXT DEFAULT '[]'`, () => { });
  db.run(`ALTER TABLE mock_interviews ADD COLUMN concept_scores_json TEXT DEFAULT '{}'`, () => { });

  // Step 8: Unified Placement Intelligence Cache & User Configurable Weights
  db.run(`
    CREATE TABLE IF NOT EXISTS placement_intelligence_cache (
      user_id INTEGER PRIMARY KEY,
      snapshot_json TEXT NOT NULL,
      weights_json TEXT DEFAULT '{}',
      dirty INTEGER DEFAULT 0,
      refreshed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);
  db.run(`ALTER TABLE users ADD COLUMN intelligence_weights_json TEXT DEFAULT ''`, () => { });
  db.run(`
    CREATE TABLE IF NOT EXISTS intelligence_recommendation_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      rec_key TEXT NOT NULL,
      action_type TEXT NOT NULL,
      title TEXT DEFAULT '',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, rec_key),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Gamification Engine Tables (anti-duplicate UNIQUE ledger keys)
  db.run(`
    CREATE TABLE IF NOT EXISTS student_gamification (
      user_id INTEGER PRIMARY KEY,
      total_xp INTEGER DEFAULT 0,
      current_streak INTEGER DEFAULT 0,
      longest_streak INTEGER DEFAULT 0,
      last_activity_date TEXT DEFAULT '',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS gamification_xp_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      event_key TEXT NOT NULL,
      source_module TEXT NOT NULL,
      ref_id TEXT DEFAULT '',
      xp_amount INTEGER NOT NULL,
      description TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, event_key),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS student_achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      badge_key TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT DEFAULT '',
      icon TEXT DEFAULT 'award',
      unlocked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, badge_key),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Student Community & Study Groups Tables
  db.run(`
    CREATE TABLE IF NOT EXISTS community_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      topic_space TEXT NOT NULL,
      post_type TEXT DEFAULT 'discussion',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      code_snippet TEXT DEFAULT '',
      code_language TEXT DEFAULT '',
      coding_question_id INTEGER DEFAULT NULL,
      is_hidden INTEGER DEFAULT 0,
      report_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS community_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      parent_comment_id INTEGER DEFAULT NULL,
      content TEXT NOT NULL,
      is_hidden INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS community_post_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(post_id, user_id),
      FOREIGN KEY(post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS community_post_bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(post_id, user_id),
      FOREIGN KEY(post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS community_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      reporter_user_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      status TEXT DEFAULT 'open',
      reviewed_by INTEGER DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(post_id, reporter_user_id),
      FOREIGN KEY(post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
      FOREIGN KEY(reporter_user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS study_groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      creator_user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      topic_space TEXT NOT NULL,
      target_role TEXT DEFAULT 'Full Stack Developer',
      description TEXT NOT NULL,
      max_members INTEGER DEFAULT 25,
      is_archived INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(creator_user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS study_group_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role TEXT DEFAULT 'member',
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(group_id, user_id),
      FOREIGN KEY(group_id) REFERENCES study_groups(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Daily Progress Feedback & Motivational Notifications Tables
  db.run(`
    CREATE TABLE IF NOT EXISTS notification_preferences (
      user_id INTEGER PRIMARY KEY,
      daily_reminders_enabled INTEGER DEFAULT 1,
      practice_reminders INTEGER DEFAULT 1,
      interview_reminders INTEGER DEFAULT 1,
      progress_updates INTEGER DEFAULT 1,
      browser_push_enabled INTEGER DEFAULT 0,
      reminder_time TEXT DEFAULT '20:00',
      timezone TEXT DEFAULT 'UTC',
      daily_goal_sessions INTEGER DEFAULT 3,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS daily_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      report_date TEXT NOT NULL,
      goal_target INTEGER NOT NULL,
      completed_sessions INTEGER NOT NULL,
      goal_percentage INTEGER NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      metrics_json TEXT NOT NULL,
      tomorrow_target TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, report_date),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      plan_name TEXT NOT NULL DEFAULT 'Free',
      subscription_status TEXT NOT NULL DEFAULT 'pending',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      amount_inr INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'INR',
      payment_mode TEXT NOT NULL DEFAULT 'DEMO',
      payment_provider TEXT NOT NULL DEFAULT 'demo_razorpay_ready',
      order_reference TEXT UNIQUE NOT NULL,
      transaction_reference TEXT UNIQUE,
      failure_reason TEXT,
      start_date DATETIME,
      expiry_date DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status
    ON subscriptions(user_id, subscription_status, expiry_date)
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS razorpay_webhook_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT UNIQUE NOT NULL,
      event_type TEXT NOT NULL,
      razorpay_order_id TEXT,
      razorpay_payment_id TEXT,
      status TEXT NOT NULL DEFAULT 'processed',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Safe additive migration for Razorpay Test Mode columns (preserves all existing Demo records)
  db.all('PRAGMA table_info(subscriptions)', (err, cols) => {
    if (err || !Array.isArray(cols)) {
      if (typeof resolveDbReady === 'function') resolveDbReady();
      return;
    }
    const names = new Set(cols.map((c) => c.name));
    const additions = [
      { col: 'razorpay_order_id', sql: 'ALTER TABLE subscriptions ADD COLUMN razorpay_order_id TEXT' },
      { col: 'razorpay_payment_id', sql: 'ALTER TABLE subscriptions ADD COLUMN razorpay_payment_id TEXT' },
      { col: 'amount_paise', sql: 'ALTER TABLE subscriptions ADD COLUMN amount_paise INTEGER DEFAULT 0' },
      { col: 'razorpay_signature', sql: 'ALTER TABLE subscriptions ADD COLUMN razorpay_signature TEXT' },
      { col: 'webhook_verified', sql: 'ALTER TABLE subscriptions ADD COLUMN webhook_verified INTEGER DEFAULT 0' }
    ];
    db.serialize(() => {
      additions.forEach(({ col, sql }) => {
        if (!names.has(col)) {
          db.run(sql, (alterErr) => {
            if (alterErr && !/duplicate column/i.test(alterErr.message || '')) {
              console.error(`Migration error adding subscriptions.${col}:`, alterErr.message);
            }
          });
        }
      });
      db.run(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_rzp_order_id
        ON subscriptions(razorpay_order_id)
        WHERE razorpay_order_id IS NOT NULL
      `);
      db.run(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_rzp_payment_id
        ON subscriptions(razorpay_payment_id)
        WHERE razorpay_payment_id IS NOT NULL
      `);
      db.run(`
        CREATE TABLE IF NOT EXISTS mock_interview_sessions (
          session_id TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          target_role TEXT NOT NULL,
          interview_type TEXT NOT NULL,
          requested_difficulty TEXT NOT NULL,
          effective_difficulty TEXT NOT NULL,
          is_completed INTEGER NOT NULL DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          completed_at DATETIME,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `, () => {
        if (typeof resolveDbReady === 'function') resolveDbReady();
      });
    });
  });
});

let resolveDbReady;
const dbReady = new Promise((resolve) => {
  resolveDbReady = resolve;
});

// Promise wrappers for async/await usage
const dbAsync = {
  get: async (sql, params = []) => {
    await dbReady;
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  all: async (sql, params = []) => {
    await dbReady;
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  run: async (sql, params = []) => {
    await dbReady;
    return new Promise((resolve, reject) => {
      db.run(sql, params, function (err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
    });
  }
};

module.exports = { db, dbAsync, dbReady };

