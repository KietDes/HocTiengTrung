# Learning-science design rules (HSK 1–2, 50-min daily session)

One adult Vietnamese beginner, studying on phone and desktop. Each rule is tied to evidence. [I] marks industry data; all other citations are peer-reviewed.

## 1. Spaced repetition

- **Use Anki-style SM-2 now.** It is self-contained and needs no dependency.
  - FSRS fits recall better (Ye, Su & Cao 2022). Upgrade later by vendoring `ts-fsrs`.
  - Item-adaptive models beat Leitner, with +12% engagement at Duolingo (Settles & Meeder 2016).
  - To migrate existing cards: `ivl = GAP[box]`, `ease = 2.5`.
- **Grade from accuracy and response time (RT).** RT-based adaptive spacing beats fixed schedules (Mettler, Massey & Kellman 2016).
  - Again: wrong.
  - Hard: correct, but RT > 2× the learner's median for that exercise type, or a hint was used.
  - Good: correct.
  - Easy: correct and RT < 0.6× median.
  - Ignore RT over 30 s.
- **Update rules (Anki defaults).**
  - Again: ease −0.20, then relearn in session; ivl = 1.
  - Hard: ease −0.15; ivl ×1.2.
  - Good: ivl goes 0→1, 1→3, then ivl×ease.
  - Easy: ease +0.15; ivl×ease×1.3.
  - Ease stays within 1.3–3.0, intervals cap at 180 days, and add ±5% fuzz.
- **Leeches.** After 4 or more lapses, the AI gives a mnemonic using the Hán-Việt reading. Cognates are learned faster (de Groot & Keijzer 2000).
- **Target 85–90% recall.** Each week, adjust: `modifier *= ln(0.90)/ln(observed)` (Anki manual).
- **Load control.**
  - More than 60 reviews due: only 5 new words. More than 100 due: no new words.
  - Show the most overdue reviews first.
  - Reviews are never locked by the pass gate.
- **Learning steps inside one session.**
  - Re-show a missed word after 3–5 other items, then about 10 items later.
  - A word graduates after 2 correct recalls in the session plus a correct recall on the exit quiz.
  - Evidence: Karpicke & Roediger 2008; Rawson & Dunlosky 2011 (criterion learning plus relearning); Pyc & Rawson 2009; Kornell 2009 (one shuffled stack beats small blocks).

## 2. Session order and difficulty

- **Order:**
  1. Review, 8′. Retrieval first boosts new learning (Pastötter & Bäuml 2014).
  2. Tones, 5′, with several voices. High-variability training improved tone identification by about 21% (Wang et al. 1999; Thomson 2018).
  3. New words, 12′, in 2 interleaved batches of 5. The learner guesses first: errorful generation helps (Kornell, Hays & Bjork 2009; Bertsch et al. 2007).
  4. 1–2′ break.
  5. Grammar, 7′, using today's words.
  6. Writing, 7′. Handwriting improves character recognition (Guan et al. 2011).
  7. Shadowing and speaking, 10′.
  8. Exit quiz, 3′: today's 10 words plus 3–5 old ones. This is the honest score.
- **Production over recognition.** Progress from multiple choice → audio-only → typing pinyin with tone → speaking → Hanzi.
- **Interleave only confusable items:** tones, look-alike characters, grammar patterns. Interleaving can hurt unrelated word lists (Brunmair & Richter 2019; Nakata & Suzuki 2019).
- **Keep accuracy near 85%** (Wilson et al. 2019; this is a model-derived heuristic). Use the last 12 items:
  - Above 92%: harder (fewer options, no pinyin, typing).
  - Below 75%: easier (hints, 3 options, audio at 0.8×).

## 3. Shadowing

- **Evidence.**
  - Improves word recognition in listening, most for lower-level learners (Tamai 1997; Hamada 2016).
  - Eight weeks of mobile shadowing improved comprehensibility and fluency, but not accent (Foote & McDonough 2017).
  - Shadowing plus oral reading improved prosody (Mori 2011).
  - Pronunciation instruction works (d≈0.89), more with feedback (Lee, Jang & Plonsky 2015).
- **Material.** 2–4 already-learned sentences of 10–20 syllables. Content must be known first (Hamada 2017, 2021).
- **Protocol** (Kadota & Tamai 2004; Kadota 2019; Hamada 2021):
  1. Listen ×2, with the meaning shown.
  2. Mumble ×1, with no text.
  3. Synchronized reading ×1–2, with Hanzi, pinyin and tones visible.
  4. Check missed syllables.
  5. Prosody shadowing ×2, no text, focusing on tones and rhythm.
  6. Content shadowing ×1, focusing on meaning.
  7. Record the best take.
- **Dose.** About 5–6 passes per text, then switch; gains plateau around 5 (Shiki et al. 2010).
- **Speed.** Start at 0.75–0.85× and end at 1.0×, with the learner in control of speed (Zhao 1997). Never gate on 1.0×.
- **Feedback.**
  - Play the model and the learner back to back.
  - Show a pitch-contour overlay (Hardison 2004; Chun et al. 2015).
  - Show the ASR syllable diff (Neri et al. 2008). Use the best of 3 attempts, because ASR is noisy.
  - Weekly, play the Day-1 recording against today's.

## 4. Motivation and habit

- **Self-determination theory (Ryan & Deci 2000).**
  - Autonomy: 2–3 real choices each day, such as role-play topic or block order (Patall et al. 2008).
  - Competence: the 85% accuracy band plus visible progress.
  - Relatedness: the tutor remembers the learner's job (marketing) and recent mistakes. Personalisation improves learning (Cordova & Lepper 1996).
- **Streak measures habit, not mastery.**
  - A study day is a local (Asia/Ho_Chi_Minh) calendar day with at least 1 completed block. Duolingo decoupled the streak from the daily goal and got +3.3% D14 retention [I: Yu 2020].
  - The streak resets only after a full day is missed, never before 24h.
  - *Code note:* `app/session.js:544` only counts full sessions of 40 minutes or more, and data is kept per device. That explains "studied yesterday, streak 0".
- **Freeze and repair.**
  - Earn 1 freeze per 7 study days and hold at most 2. Allowing 2 freezes gave +0.38% daily active users [I: Mansur 2024].
  - Limited slack beats both rigid rules and unlimited slack (Sharif & Shu 2017).
  - Repair within 48h with a double review. Broken streaks reduce engagement, and repair softens that (Silverman & Barasch 2023).
  - A single missed day does not derail habit formation (Lally et al. 2010).
- **If-then plan at onboarding.** "Nếu 21:00 sau bữa tối thì tôi mở app" (d=0.65; Gollwitzer & Sheeran 2006).
  - Remind at that time, plus one rescue reminder.
  - Vary the reminder wording (Yancey & Settles 2020).
  - Use Monday as a fresh start (Dai, Milkman & Riis 2014).
- **Quick mode (10′).** Counts toward the streak but not toward progression.
- **XP and rewards.**
  - XP rewards effort and correct recall.
  - A surprise bonus in about 1 of 5 sessions. Unexpected rewards don't undermine intrinsic motivation; expected contingent ones do (Deci, Koestner & Ryan 1999; Sailer & Homner 2020).
  - No guilt messages and no fake urgency.
- **Peak-end.** End on an easy success followed by the progress card (Kahneman et al. 1993). An easier ending makes learners choose to study again (Finn 2010).
- **Breaks.** Keep blocks to 12′ or less, autosave each block, and allow resuming on any device.
  - Quick tests between blocks reduce mind-wandering (Szpunar et al. 2013).
  - Scheduled micro-breaks reduce fatigue (Albulescu et al. 2022; Biwer et al. 2023).

## 5. Feedback tone ("strict but warm")

- Feedback focused on the self lowered performance in about 1/3 of studies (Kluger & DeNisi 1996). Task- and process-level feedback works (Hattie & Timperley 2007). Praise strategy, not talent (Mueller & Dweck 1998).
- **Wise feedback** = high standard + assurance + specific steps (Yeager et al. 2014). Example: "Mình chấm kỹ vì tin bạn đạt chuẩn cao. Sửa: ① thanh 3 ở 你好… Luyện: [nút]."
- Give elaborated feedback, not just right/wrong (Van der Kleij et al. 2015). Show the correct answer with audio immediately (Butterfield & Metcalfe 2001).
- **Report format:** 1 win, at most 2 fixes each with a one-tap drill, then 1 line of assurance. No sarcasm.

## 6. Pass/repeat

- Mastery learning works: effect size about 0.52 (Bloom 1968; Kulik, Kulik & Bangert-Drowns 1990). The key is corrective work plus a *parallel* retest, not repeating the identical lesson (Guskey 2007).
- **Gate per module.**
  - Exit-quiz vocabulary at least 80% (this is the core gate).
  - Grammar at least 70%.
  - Speaking is scored on completion and improvement. Never gate on raw ASR.
  - Keep showing the composite score, with ≥70 as the headline threshold.
- **On a fail.** The next day starts with a 10–15′ make-up covering only the failed modules, using new items. Modules already passed stay passed.
- **After 2 fails.** Scaffold the module, then let the learner advance with a re-check in 3 days. This avoids a helplessness loop (Maier & Seligman 2016).

## 7. Progress card after every session

- **Show:**
  - Exit-quiz score (X/10) vs. yesterday.
  - 7-day review recall rate, against an 85–90% target.
  - Words retained: number with an interval of 21+ days.
  - Tone-accuracy trend.
  - Minutes spoken, and the ASR score as a 7-day average.
  - Weekly before/after audio.
  - One can-do line: "Hôm nay bạn có thể…" (CEFR 2020).
  - Progress bar to the next HSK level (Kivetz et al. 2006).
- Use tested results, not self-ratings, which are inflated (Koriat & Bjork 2005). Monitoring progress improves goal attainment (d≈0.40; Harkin et al. 2016).

## 8. Daily variety

- **Fixed frame, variable fill.** Keep the start cue and block order stable, which builds habit (Wood & Neal 2007).
- **Rotate by date seed:** exercise formats, voices, themes, shadowing text type, AI role-play.
- Don't repeat the same format two days in a row. Day 7 is a "boss review".
- Evidence: practice variability (Shea & Morgan 1979), context variation (Smith, Glenberg & Bjork 1978), curiosity aids memory (Gruber et al. 2014).

## References

- **SRS:**
  - Settles & Meeder 2016 ACL
  - Ye, Su & Cao 2022 KDD
  - Mettler, Massey & Kellman 2016 JEP:Gen
  - Karpicke & Roediger 2008 Science
  - Rawson & Dunlosky 2011 JEP:Gen
  - Pyc & Rawson 2009 JML
  - Kornell 2009 ACP
  - de Groot & Keijzer 2000 Lang Learn
- **Session:**
  - Pastötter & Bäuml 2014 Front Psychol
  - Szpunar, Khan & Schacter 2013 PNAS
  - Wang, Spence, Jongman & Sereno 1999 JASA
  - Thomson 2018 JSLP
  - Kornell, Hays & Bjork 2009 JEP:LMC
  - Bertsch et al. 2007 Mem Cogn
  - Guan et al. 2011 J Educ Psychol
  - Brunmair & Richter 2019 Psych Bull
  - Nakata & Suzuki 2019 MLJ
  - Wilson, Shenhav, Straccia & Cohen 2019 Nat Commun
- **Shadowing:**
  - Tamai 1997
  - Kadota & Tamai 2004
  - Kadota 2019 (Routledge)
  - Shiki et al. 2010 ARELE
  - Hamada 2016 LTR 20(1)
  - Hamada 2017 (Routledge)
  - Hamada 2021 TLT 45(6)
  - Foote & McDonough 2017 JSLP 3(1)
  - Mori 2011 LET
  - Zhao 1997 Appl Ling
  - Hardison 2004 LLT
  - Chun et al. 2015 JSLP
  - Neri, Cucchiarini & Strik 2008 ReCALL
  - Lee, Jang & Plonsky 2015 Appl Ling
- **Motivation:**
  - Ryan & Deci 2000 Am Psychol
  - Patall et al. 2008 Psych Bull
  - Cordova & Lepper 1996 J Educ Psychol
  - Yu 2020 and Mansur 2024 (Duolingo blog)
  - Sharif & Shu 2017 JMR
  - Silverman & Barasch 2023 JCR
  - Lally et al. 2010 EJSP
  - Gollwitzer & Sheeran 2006 AESP
  - Yancey & Settles 2020 KDD
  - Dai, Milkman & Riis 2014 Mgmt Sci
  - Deci, Koestner & Ryan 1999 Psych Bull
  - Sailer & Homner 2020 EPR
  - Kahneman et al. 1993 Psych Sci
  - Finn 2010 JEP:LMC
  - Albulescu et al. 2022 PLoS ONE
  - Biwer et al. 2023 BJEP
- **Feedback/mastery:**
  - Kluger & DeNisi 1996 Psych Bull
  - Hattie & Timperley 2007 RER
  - Mueller & Dweck 1998 JPSP
  - Yeager et al. 2014 JEP:Gen
  - Van der Kleij et al. 2015 RER
  - Butterfield & Metcalfe 2001 JEP:LMC
  - Bloom 1968
  - Kulik, Kulik & Bangert-Drowns 1990 RER
  - Guskey 2007 JAA
  - Maier & Seligman 2016 Psych Rev
- **Progress/variety:**
  - Koriat & Bjork 2005 JEP:LMC
  - Council of Europe 2020
  - Kivetz, Urminsky & Zheng 2006 JMR
  - Harkin et al. 2016 Psych Bull
  - Wood & Neal 2007 Psych Rev
  - Shea & Morgan 1979 JEP:HLM
  - Smith, Glenberg & Bjork 1978 Mem Cogn
  - Gruber, Gelman & Ranganath 2014 Neuron
