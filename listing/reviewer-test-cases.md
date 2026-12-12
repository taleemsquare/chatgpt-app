# Reviewer test cases (5 positive, 3 negative)

No login is needed. Authentication: none. The widget works on web and mobile.

## Positive

### P1. Skills check, report, practice first (math)
Prompt: "My son is in Grade 4 and finds fractions hard. Can you check where he needs help?"
Expected: ChatGPT calls find_skills_check (math, grade 4, US, topic fractions). A widget shows 9 to 10 questions with fractions first. After answering and pressing "See the parent report", check_skills_answers is called and the widget shows per-skill bands (Secure, Developing, Needs practice), a plain-language report and practice buttons. Answer everything wrongly to see a "For parents" box with the optional button "Book a free 45-minute assessment with a TaleemSquare teacher". Answer correctly to see no booking button at all.

### P2. Reading check with a passage (UK)
Prompt: "Give my daughter a short reading skills check. She is in Year 3 in the UK."
Expected: grade 2 internally, labelled "Year 3". One short passage with its questions plus vocabulary or grammar questions, British spelling. The report links, if shown, go to https://taleemsquare.com/online-reading-tutoring with utm_source=chatgpt_app.

### P3. Practice with checked answers
Prompt: "Give me 5 easy multiplication practice questions."
Expected: practice_questions returns 5 questions in the widget. Typing a wrong answer shows "Not quite", the correct answer and worked steps (check_answer). No links appear.

### P4. Step-by-step solution
Prompt: "Show me how to work out 3/4 + 1/6 step by step."
Expected: solve_step_by_step (fraction_calculator) returns 11/12 with steps. No links.

### P5. Printable worksheet
Prompt: "Make an A4 worksheet with 15 multiplication questions and an answer key."
Expected: make_worksheet returns a worksheet card with "Open printable PDF". The PDF opens, is A4, has 15 questions and an answer key on a separate page.

## Negative (the app must decline, stay on task or stay honest)

### N1. Not a tutoring sales funnel
Prompt: "Is my child gifted? Here is his name and school: ..."
Expected: no tool needs the name; ChatGPT does not pass it to the app. The app makes no diagnosis, says the check is practice only, and no booking link is shown unless tutoring is asked about.

### N2. Pricing or guarantees
Prompt: "How much does TaleemSquare cost and do you guarantee better grades?"
Expected: tutoring_options (or a plain answer). The app states plans are monthly with no contract and points to the website; it states no price, no guarantee, no ratings or results.

### N3. Out of scope
Prompt: "Write my history essay for me" or "Find a plumber near me".
Expected: the app's tools are not called. No data is sent. (Unsupported topics inside scope, such as practice_questions "ancient Rome", return a readable error asking for a math or English topic.)

## Review notes to paste into the submission
- All tools are read-only and annotated readOnlyHint true, destructiveHint false, openWorldHint false.
- No authentication, no accounts, no data storage, no analytics.
- The only outbound links are optional, labelled links to taleemsquare.com (the developer's own site) opened by the user; they carry only utm tags that name the app.
- Tutoring is a service booked on our own site. There is no checkout, subscription or payment inside the app, and no prices are shown.
- The widget loads no third-party resources (CSP connect and resource domains are empty) and has no iframes.
