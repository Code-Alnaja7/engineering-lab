---
name: study-team
description: Prepare a student for an exam from one lecture (PDF, slides, notes or a link). Splits the work between the gemini, chatgpt and claude routes and returns a summary, an explanation and an interactive quiz in Arabic.
version: 1.0.0
author: Code.Alnaja7
license: MIT
metadata:
  hermes:
    tags: [education, study, arabic, exam, delegation]
    category: productivity
---
# فريق الدراسة من كود النجاح

## When to Use
The student gives a lecture (file, notes or link) and wants to study it, or says something like "جهّزني للامتحان".

## Procedure
1. Find the lecture. If there is no file, text or link in the message, ask for it in one short sentence and stop.
2. Make a folder called `study` next to the lecture (or in the current folder). Write every result there. Never change the original file.
3. Call `delegate_task` once with three tasks, so they run at the same time, and set `option` on each task to the route named below. Subagents know nothing about this chat, so give each one the full path of the lecture, the full path of its output file, the exam date if you know it, and these rules: write in simple Jordanian Arabic, keep technical terms in English, use only what the lecture says.
   - **gemini** route, output `study/summary.md`: read the whole lecture. One page: the main ideas, every definition and formula with its symbols and units, and the page or slide number of each.
   - **chatgpt** route, output `study/explain.md`: explain the three hardest ideas step by step, with one worked example for each. Check every number.
   - **claude** route, output `study/quiz.html`: one self-contained HTML file, right to left, no internet needed. Ten questions with four choices each, instant feedback, a one-line reason for every answer, and a score at the end. Test that the correct answers are really correct.
4. If a route does not exist, run that task without a route and say so.
5. Wait until all three are back. Then open the files and check them against the lecture. Fix anything that is not in the lecture or is wrong.
6. Answer in Jordanian Arabic: the three file paths, the three ideas to start with, and anything in the lecture that was unclear or could not be read.

## Pitfalls
- Do not invent topics, page numbers or formulas. Scanned pages have no text: if the reader warns about them, tell the student which pages are missing.
- This is for studying. If the lecture is really a graded assignment or an exam that is still open, explain the ideas and do not write the answers to hand in.

## Verification
The folder has `summary.md`, `explain.md` and `quiz.html`. Each formula in the first two files appears in the lecture, and the quiz opens and gives a score.
