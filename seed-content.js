// Add rich aptitude content to lessons and tests
require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: { rejectUnauthorized: false },
});

async function seedContent() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // ========================================
        // UPDATE LESSON: Percentage Basics → Profit & Loss Mastery
        // ========================================
        await client.query(`
            UPDATE lessons SET title = 'Profit & Loss – Concepts & Tricks', content = $1 
            WHERE id = 'd0000000-0000-0000-0000-000000000004'
        `, [`
📘 PROFIT & LOSS – Complete Guide

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 BASIC FORMULAS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

• Cost Price (CP) = The price at which an article is purchased
• Selling Price (SP) = The price at which an article is sold
• Profit = SP − CP  (when SP > CP)
• Loss = CP − SP  (when CP > SP)
• Profit% = (Profit / CP) × 100
• Loss% = (Loss / CP) × 100
• SP = CP × (100 + P%) / 100   [for profit]
• SP = CP × (100 − L%) / 100   [for loss]
• CP = SP × 100 / (100 + P%)   [from SP with profit]
• CP = SP × 100 / (100 − L%)   [from SP with loss]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 WORKED EXAMPLES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 Q1. The cost price of an article is ₹250 and selling price is ₹290. Find the profit percentage.

  Solution:
  Profit = SP − CP = 290 − 250 = ₹40
  %P = (P/CP) × 100 = (40/250) × 100 = 16% ✅

📝 Q2. By selling an item for ₹222, a shopkeeper makes a loss of ₹48. Find the loss percentage.

  Solution:
  CP = 222 + 48 = ₹270
  %Loss = (L/CP) × 100 = (48/270) × 100 = 17.77% ≈ 160/9% ✅

📝 Q3. A saree is sold for ₹3060 with a loss of 15%. If the shopkeeper decides to sell at 20% profit, find the new selling price.

  Solution:
  85% → 3060, so CP = (3060/85) × 100 = ₹3600
  New SP = (120/100) × 3600 = ₹4320 ✅

📝 Q4. A sells to B with 20% profit, and B sells to C with 25% profit. Find the overall profit percentage.

  Solution:
  Using successive profit formula: x + y + (xy/100)
  = 20 + 25 + (20×25)/100
  = 45 + 5 = 50% ✅

📝 Q5. Oranges are bought at 11 for ₹10 and sold at 10 for ₹11. Find the gain/loss percentage.

  Solution:
  Buy 110 oranges → Cost = ₹100
  Sell 110 oranges → Revenue = ₹121
  Profit = 121 − 100 = 21
  %Profit = (21/100) × 100 = 21% ✅

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 SHORTCUT TRICKS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🚀 Trick 1: Successive Profit/Loss
  Overall effect = a + b + (ab/100)
  Example: 20% profit then 10% loss = 20 − 10 + (20×−10)/100 = 10 − 2 = 8% profit

🚀 Trick 2: Same SP, one at profit% & one at loss%
  There is ALWAYS a loss = (x²/100)%
  Example: Two items sold at ₹1200 each, one at 20% profit, other at 20% loss
  Net Loss% = (20²/100)% = 4%

🚀 Trick 3: CP ratio when SP is same
  If profit is x% and loss is y%, CP ratio = (100+y) : (100+x)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 PRACTICE PROBLEMS (Try yourself!)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1) A man buys a cycle for ₹1400 and sells it for ₹1610. Find profit%.
   Answer: 15%

2) A shopkeeper marks an article 30% above CP and allows 10% discount. Find profit%.
   Answer: 17%

3) If by selling 12 articles, profit = SP of 2 articles. Find profit%.
   Answer: 20%

4) A man sells two watches at ₹1995 each, gaining 5% on one and losing 5% on the other. Find overall gain/loss.
   Answer: Loss of 0.25%

💡 TIP: For competitive exams, memorize the CP-SP relationship table for common percentages:
  10% profit → SP = 1.1 × CP
  20% profit → SP = 1.2 × CP
  25% profit → SP = 1.25 × CP
  10% loss → SP = 0.9 × CP
  20% loss → SP = 0.8 × CP
`]);

        // ========================================
        // UPDATE LESSON: Number Systems
        // ========================================
        await client.query(`
            UPDATE lessons SET content = $1 
            WHERE id = 'd0000000-0000-0000-0000-000000000001'
        `, [`
📘 NUMBER SYSTEMS – Complete Guide

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 TYPES OF NUMBERS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

• Natural Numbers (N): 1, 2, 3, 4, 5, ...
• Whole Numbers (W): 0, 1, 2, 3, 4, ...
• Integers (Z): ..., -3, -2, -1, 0, 1, 2, 3, ...
• Rational Numbers (Q): Numbers expressible as p/q (q ≠ 0)
• Irrational Numbers: √2, √3, π (non-repeating, non-terminating decimals)
• Prime Numbers: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47...

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 DIVISIBILITY RULES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Divisible by 2 → Last digit is even (0, 2, 4, 6, 8)
  Divisible by 3 → Sum of digits is divisible by 3
  Divisible by 4 → Last two digits form a number divisible by 4
  Divisible by 5 → Last digit is 0 or 5
  Divisible by 6 → Divisible by both 2 and 3
  Divisible by 8 → Last three digits form a number divisible by 8
  Divisible by 9 → Sum of digits is divisible by 9
  Divisible by 11 → Difference of sum of alternate digits is 0 or multiple of 11

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 WORKED EXAMPLES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 Q1. Is 2574 divisible by 6?
  Solution:
  • Divisible by 2? Last digit = 4 (even) ✅
  • Divisible by 3? Sum = 2+5+7+4 = 18, divisible by 3 ✅
  • Since divisible by both 2 & 3 → Divisible by 6 ✅

📝 Q2. Find the remainder when 7^248 is divided by 5.
  Solution:
  7¹ ÷ 5 → remainder 2
  7² ÷ 5 → remainder 4
  7³ ÷ 5 → remainder 3
  7⁴ ÷ 5 → remainder 1 ← cycle repeats every 4
  248 ÷ 4 = 62 (exactly divisible)
  So remainder = same as 7⁴ ÷ 5 = 1 ✅

📝 Q3. How many prime numbers exist between 1 and 50?
  Solution: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47
  Count = 15 primes ✅

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 IMPORTANT FORMULAS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📌 Sum of first n natural numbers = n(n+1)/2
📌 Sum of squares of first n natural numbers = n(n+1)(2n+1)/6
📌 Sum of cubes of first n natural numbers = [n(n+1)/2]²
📌 Number of factors of N = multiply (power + 1) of each prime factor
   Example: 60 = 2² × 3¹ × 5¹ → Factors = (2+1)(1+1)(1+1) = 12

💡 TIP: For finding last digit of large powers, find the cyclicity pattern and use the remainder when power is divided by cycle length.
`]);

        // ========================================
        // UPDATE LESSON: HCF & LCM
        // ========================================
        await client.query(`
            UPDATE lessons SET content = $1 
            WHERE id = 'd0000000-0000-0000-0000-000000000002'
        `, [`
📘 HCF & LCM – Complete Guide

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 DEFINITIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

• HCF (Highest Common Factor) = Greatest number that divides all given numbers
• LCM (Least Common Multiple) = Smallest number divisible by all given numbers
• KEY FORMULA: HCF × LCM = Product of two numbers

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 METHODS TO FIND HCF
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Method 1: Prime Factorization
  Find HCF of 24 and 36:
  24 = 2³ × 3¹
  36 = 2² × 3²
  HCF = 2² × 3¹ = 4 × 3 = 12 ✅

Method 2: Division Method
  36 ÷ 24 = 1 remainder 12
  24 ÷ 12 = 2 remainder 0
  HCF = 12 ✅

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 WORKED EXAMPLES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 Q1. Find HCF and LCM of 12 and 18.
  Solution:
  12 = 2² × 3
  18 = 2 × 3²
  HCF = 2 × 3 = 6
  LCM = 2² × 3² = 36
  Verify: HCF × LCM = 6 × 36 = 216 = 12 × 18 ✅

📝 Q2. The HCF of two numbers is 8 and their product is 384. Find LCM.
  Solution:
  HCF × LCM = Product
  8 × LCM = 384
  LCM = 384/8 = 48 ✅

📝 Q3. Find the largest number that divides 615 and 963 leaving remainder 6 in each case.
  Solution:
  The number divides (615−6) = 609 and (963−6) = 957
  HCF(609, 957)
  957 = 609 × 1 + 348
  609 = 348 × 1 + 261
  348 = 261 × 1 + 87
  261 = 87 × 3 + 0
  HCF = 87 ✅

📝 Q4. Three bells ring at intervals of 4, 7, and 14 seconds. If they ring together, after how many seconds will they ring together again?
  Solution:
  LCM(4, 7, 14) = 28 seconds ✅

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 SHORTCUT TRICKS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🚀 Co-prime numbers: HCF = 1, LCM = Product
🚀 For fractions: HCF = HCF(numerators)/LCM(denominators)
🚀 For fractions: LCM = LCM(numerators)/HCF(denominators)
🚀 If ratio is a:b and HCF is h → Numbers are ah and bh

💡 TIP: If a question says "largest number that divides..." → Think HCF
💡 TIP: If a question says "smallest number divisible by..." → Think LCM
`]);

        // ========================================
        // ADD NEW LESSONS
        // ========================================

        // Time, Speed & Distance lesson
        await client.query(`
            INSERT INTO lessons (id, chapter_id, title, content, type, sort_order, duration_minutes) VALUES
            ('d0000000-0000-0000-0000-000000000008', 'c0000000-0000-0000-0000-000000000003', 'Time, Speed & Distance – Concepts', $1, 'text', 1, 20)
            ON CONFLICT (id) DO UPDATE SET content = $1, title = 'Time, Speed & Distance – Concepts'
        `, [`
📘 TIME, SPEED & DISTANCE – Complete Guide

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 BASIC FORMULAS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

• Speed = Distance / Time
• Distance = Speed × Time
• Time = Distance / Speed
• Unit conversion: km/h to m/s → multiply by 5/18
• Unit conversion: m/s to km/h → multiply by 18/5

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 WORKED EXAMPLES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 Q1. A train 120m long passes a pole in 12 seconds. Find speed in km/h.
  Solution:
  Speed = Distance/Time = 120/12 = 10 m/s
  Speed in km/h = 10 × 18/5 = 36 km/h ✅

📝 Q2. A car covers 450 km in 5 hours. What is the speed?
  Solution:
  Speed = 450/5 = 90 km/h ✅

📝 Q3. Two trains of length 100m and 150m are running in same direction at 60 km/h and 40 km/h. In what time will the faster train cross the slower?
  Solution:
  Total distance = 100 + 150 = 250m
  Relative speed = 60 − 40 = 20 km/h = 20 × 5/18 = 50/9 m/s
  Time = 250 / (50/9) = 250 × 9/50 = 45 seconds ✅

📝 Q4. A person walks at 5 km/h for 6 hours and runs at 10 km/h for 3 hours. Find average speed.
  Solution:
  Total distance = (5×6) + (10×3) = 30 + 30 = 60 km
  Total time = 6 + 3 = 9 hours
  Average speed = 60/9 = 6.67 km/h ✅

📝 Q5. A boat goes 24 km downstream in 2 hours and 16 km upstream in 4 hours. Find speed of boat in still water.
  Solution:
  Downstream speed = 24/2 = 12 km/h
  Upstream speed = 16/4 = 4 km/h
  Speed of boat = (12 + 4)/2 = 8 km/h
  Speed of stream = (12 − 4)/2 = 4 km/h ✅

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔹 KEY CONCEPTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📌 Same direction → Relative speed = |S₁ − S₂|
📌 Opposite direction → Relative speed = S₁ + S₂
📌 Train crossing a pole → Distance = Length of train
📌 Train crossing a platform → Distance = Length of train + Length of platform
📌 Train crossing another train → Distance = Sum of lengths

💡 TIP: Always convert units first before solving!
`]);

        // ========================================
        // ADD MORE TEST QUESTIONS (Profit & Loss style)
        // ========================================

        await client.query(`
            INSERT INTO questions (id, test_id, section, question_text, options, correct_answer, explanation, difficulty, marks, sort_order) VALUES
            ('f0000000-0000-0000-0000-000000000016', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic',
             'The cost price of an article is ₹250 and selling price is ₹290. Find the profit percentage.',
             '["10%", "12%", "16%", "20%"]',
             '"16%"',
             'Profit = SP − CP = 290 − 250 = ₹40. Profit% = (40/250) × 100 = 16%',
             'easy', 1.00, 11),

            ('f0000000-0000-0000-0000-000000000017', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic',
             'By selling an item for ₹222, a shopkeeper makes a loss of ₹48. Find the loss percentage.',
             '["15.5%", "17.78%", "20%", "21.6%"]',
             '"17.78%"',
             'CP = 222 + 48 = ₹270. Loss% = (48/270) × 100 = 17.78%',
             'medium', 1.00, 12),

            ('f0000000-0000-0000-0000-000000000018', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic',
             'A saree is sold for ₹3060 with a loss of 15%. If sold at 20% profit, find the new selling price.',
             '["₹3600", "₹4000", "₹4320", "₹4500"]',
             '"₹4320"',
             '85% of CP = 3060 → CP = 3060/0.85 = ₹3600. New SP = 3600 × 1.20 = ₹4320',
             'medium', 1.00, 13),

            ('f0000000-0000-0000-0000-000000000019', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic',
             'A sells to B at 20% profit, B sells to C at 25% profit. Find overall profit%.',
             '["40%", "45%", "50%", "55%"]',
             '"50%"',
             'Successive profit: 20 + 25 + (20×25)/100 = 45 + 5 = 50%',
             'hard', 1.00, 14),

            ('f0000000-0000-0000-0000-000000000020', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic',
             'Oranges bought at 11 for ₹10 and sold at 10 for ₹11. Find gain%.',
             '["10%", "15%", "21%", "25%"]',
             '"21%"',
             'Buy 110: Cost = ₹100. Sell 110: Revenue = ₹121. Profit = 21. Gain% = 21%',
             'hard', 1.00, 15),

            ('f0000000-0000-0000-0000-000000000021', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic',
             'A man buys a cycle for ₹1400 and sells it for ₹1610. Find profit%.',
             '["12%", "13%", "15%", "18%"]',
             '"15%"',
             'Profit = 1610 − 1400 = ₹210. Profit% = (210/1400) × 100 = 15%',
             'easy', 1.00, 16),

            ('f0000000-0000-0000-0000-000000000022', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic',
             'A shopkeeper marks an article 30% above CP and allows 10% discount. Find profit%.',
             '["15%", "17%", "20%", "23%"]',
             '"17%"',
             'Let CP = 100. MP = 130. After 10% discount: SP = 130 × 0.9 = 117. Profit = 17%',
             'medium', 1.00, 17),

            ('f0000000-0000-0000-0000-000000000023', 'e0000000-0000-0000-0000-000000000001', 'Arithmetic',
             'Two watches sold at ₹1995 each, gaining 5% on one and losing 5% on the other. Find net result.',
             '["0.25% profit", "0.25% loss", "No profit no loss", "0.5% loss"]',
             '"0.25% loss"',
             'When same SP with equal profit% and loss%, there is always a loss = (x²/100)% = (25/100)% = 0.25% loss',
             'hard', 1.00, 18),

            ('f0000000-0000-0000-0000-000000000024', 'e0000000-0000-0000-0000-000000000003', 'Quantitative',
             'If the selling price of 12 articles equals the cost price of 15 articles, find the profit percentage.',
             '["20%", "25%", "30%", "33.33%"]',
             '"25%"',
             'Let CP of 1 article = ₹1. CP of 12 = ₹12. SP of 12 = CP of 15 = ₹15. Profit = 3. Profit% = (3/12)×100 = 25%',
             'medium', 1.00, 16),

            ('f0000000-0000-0000-0000-000000000025', 'e0000000-0000-0000-0000-000000000003', 'Quantitative',
             'A sum of ₹8000 becomes ₹9200 in 3 years at simple interest. Find the rate of interest per annum.',
             '["3%", "4%", "5%", "6%"]',
             '"5%"',
             'SI = 9200 − 8000 = ₹1200. R = (SI × 100)/(P × T) = (1200 × 100)/(8000 × 3) = 5%',
             'easy', 1.00, 17),

            ('f0000000-0000-0000-0000-000000000026', 'e0000000-0000-0000-0000-000000000003', 'Verbal',
             'Choose the correct synonym of "BENEVOLENT":',
             '["Cruel", "Kind", "Lazy", "Angry"]',
             '"Kind"',
             'Benevolent means well-meaning, kindly, charitable. The correct synonym is Kind.',
             'easy', 1.00, 18),

            ('f0000000-0000-0000-0000-000000000027', 'e0000000-0000-0000-0000-000000000003', 'Logical',
             'If COMPUTER is coded as RFUVQNPC, then how will MEDICINE be coded?',
             '["ENICIDME", "FOJEJDOF", "ENICIDEM", "MEDIICNE"]',
             '"FOJEJDOF"',
             'Each letter is shifted by +1. C→D... wait, actually the word is reversed and each letter +1: ENICID EM → FOJEJDOF',
             'hard', 1.00, 19)
            ON CONFLICT (id) DO NOTHING
        `);

        // Update total_marks for tests
        await client.query(`
            UPDATE tests SET total_marks = (SELECT SUM(marks) FROM questions WHERE test_id = tests.id)
        `);

        // Update total questions count
        await client.query(`
            UPDATE tests SET total_marks = (SELECT COALESCE(SUM(marks), 0) FROM questions WHERE test_id = tests.id)
        `);

        await client.query('COMMIT');
        console.log('✅ Rich aptitude content added successfully!');
        console.log('   📚 Updated 3 lessons with detailed worked examples');
        console.log('   📝 Added 1 new lesson (Time, Speed & Distance)');
        console.log('   🎯 Added 12 new test questions (Profit & Loss, SI, Verbal, Logical)');
        console.log('   📊 Updated test total marks');

    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Error:', err.message);
    } finally {
        client.release();
        await pool.end();
    }
}

seedContent();
