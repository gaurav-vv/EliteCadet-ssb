-- 0045: EliteCadet original SSB content.
--
-- Every item below was written for EliteCadet. Nothing is copied from another platform, book or board.
--
--  * practice_items.source labels where an item comes from. Existing and new items are 'EliteCadet'.
--  * Banks the app SAMPLES from (interview, conference, lecturette, GD, GPE) and the OIR banks (their
--    time scales with the question count) are enlarged in place.
--  * Timed psychology tests use EVERY item in a bank, so adding words to 'wat' would break the standard
--    60-word test. WAT, SRT, TAT and PPDT therefore get NEW banks (a "set"), each exactly the real size.
--    The app does not offer a set picker yet (task T118), so these sets are stored and ready but unused.
--  * Idempotent: re-running changes nothing (ON CONFLICT DO NOTHING). Item positions are assigned by the
--    existing trigger (next free position), so items an admin added by hand are never overwritten.

alter table public.practice_items add column if not exists source text not null default 'EliteCadet';
alter table public.practice_items drop constraint if exists practice_items_source;
alter table public.practice_items add constraint practice_items_source check (char_length(btrim(source)) between 1 and 40);

insert into public.practice_banks (slug, title, item_kind) values
  ('wat-set-2', 'WAT — Word Association Test (Set 2)', 'response'),
  ('srt-set-2', 'SRT — Situation Reaction Test (Set 2)', 'response'),
  ('tat-set-2', 'TAT — Thematic Apperception Test (Set 2)', 'response'),
  ('ppdt-set-2', 'PPDT — Picture Perception and Description (Set 2)', 'response'),
  ('ppdt-set-3', 'PPDT — Picture Perception and Description (Set 3)', 'response'),
  ('ppdt-set-4', 'PPDT — Picture Perception and Description (Set 4)', 'response'),
  ('ppdt-set-5', 'PPDT — Picture Perception and Description (Set 5)', 'response'),
  ('ppdt-set-6', 'PPDT — Picture Perception and Description (Set 6)', 'response')
on conflict (slug) do nothing;

-- interview: 30 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('interview', 'int-13', null, 'Walk us through your PIQ: which entry would you like us to ask about first, and why?', null, null, '{"assesses": "Ownership of your own form and how you steer the conversation.", "tips": ["Pick an entry you can talk about for two minutes with real detail.", "Never list anything you cannot explain."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-14', null, 'What is the best thing you have done in the last year?', null, null, '{"assesses": "What you value and whether your example shows effort, not luck.", "tips": ["Choose something you worked at over weeks, not a single event.", "Say what it cost you and what you learned."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-15', null, 'Tell us about a time you were wrong and had to admit it.', null, null, '{"assesses": "Honesty, humility and emotional stability.", "tips": ["Pick a real mistake with a real consequence.", "Say what you changed afterwards, in specific terms."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-16', null, 'How do you spend a normal day, from waking up to sleeping?', null, null, '{"assesses": "Discipline, routine and whether your claims match your habits.", "tips": ["Be accurate: the interviewer will check it against your fitness and hobby answers.", "Mention study, exercise and time for others."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-17', null, 'What do you do when you are asked to do something you disagree with?', null, null, '{"assesses": "Respect for authority balanced with independent thinking.", "tips": ["Say you would state your view respectfully, then follow a lawful decision.", "Give a real example if you have one."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-18', null, 'Describe your closest friend. What would they say about you?', null, null, '{"assesses": "Self-awareness and how others see you.", "tips": ["Be specific: one strength and one honest weakness in their words.", "Avoid only praise; it sounds rehearsed."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-19', null, 'Which subject did you find hardest at school or college, and how did you deal with it?', null, null, '{"assesses": "Persistence and how you respond to difficulty.", "tips": ["Describe your method, not only the result.", "If you gave up, say so honestly and what you would do now."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-20', null, 'What is the difference between an officer and a leader?', null, null, '{"assesses": "Whether you have thought about the role beyond the uniform.", "tips": ["Give your own view in two or three sentences.", "Connect it to something you have seen or done."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-21', null, 'How would you handle a team member who is not doing their share?', null, null, '{"assesses": "Fairness, communication and practical leadership.", "tips": ["Talk to the person first, then help, then escalate if needed.", "Show that you care about the result and about the person."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-22', null, 'What do you do when you feel afraid?', null, null, '{"assesses": "Emotional control and honesty about fear.", "tips": ["Fear is normal; talk about how you act despite it.", "Use a real situation, such as a test, a height or speaking in public."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-23', null, 'What have you read recently that stayed with you?', null, null, '{"assesses": "Real interests versus claimed ones.", "tips": ["Name the book or article and one idea you can explain.", "Do not name anything you have not read."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-24', null, 'What do you know about the recent defence news in India?', null, null, '{"assesses": "Awareness of the service you wish to join.", "tips": ["Pick one or two items you truly followed and know the details of.", "Offer your view carefully; do not guess at facts."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-25', null, 'Why do you think discipline matters in the armed forces?', null, null, '{"assesses": "Understanding of the organisation, not just slogans.", "tips": ["Link discipline to trust, safety and working as a team.", "Give an example from your own routine or school life."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-26', null, 'What would you do if you did not get selected this time?', null, null, '{"assesses": "Resilience and realistic planning.", "tips": ["Give a concrete plan: feedback, fitness, studies and a re-attempt if suitable.", "Show a genuine alternative path rather than only bravado."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-27', null, 'Tell us about the city or village you grew up in. What would you change about it?', null, null, '{"assesses": "Awareness of surroundings and civic responsibility.", "tips": ["Be specific about one practical problem and one workable step.", "Avoid blaming; show what you could do yourself."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-28', null, 'What was the toughest physical challenge you have faced?', null, null, '{"assesses": "Determination and stamina, judged against your fitness claims.", "tips": ["Describe the situation and how you kept going.", "Be honest about your current level."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-29', null, 'How do you react when someone criticises you in front of others?', null, null, '{"assesses": "Composure and openness to feedback.", "tips": ["Say you would listen first, then reflect, then respond calmly.", "Share a real instance and what you did."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-30', null, 'Which of your qualities do you most want to improve before training starts?', null, null, '{"assesses": "Realistic self-assessment and a plan to grow.", "tips": ["Choose a real quality and a concrete step you have already taken.", "Avoid disguised strengths such as ''I work too hard''."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-31', null, 'If you had a free Sunday and no responsibilities, what would you do?', null, null, '{"assesses": "Genuine interests and how you use free time.", "tips": ["Answer honestly; it should match your PIQ hobbies.", "Include at least one thing that involves others."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-32', null, 'What does teamwork mean to you? Give an example.', null, null, '{"assesses": "Cooperation and your role in a group.", "tips": ["Describe a real team, your role and how the group decided things.", "Credit others fairly."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-33', null, 'What is a social problem you feel strongly about, and what have you done about it?', null, null, '{"assesses": "Social awareness and initiative.", "tips": ["Pick a problem you have genuinely engaged with, even in a small way.", "Say what you did, not what ''someone should do''."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-34', null, 'How do you make decisions when you have little time?', null, null, '{"assesses": "Judgement and decisiveness under pressure.", "tips": ["Describe your steps: pick the most important facts, decide, act, review.", "Give an example, such as a sports or exam situation."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-35', null, 'Which person has influenced you most, and what did you learn from them?', null, null, '{"assesses": "Values and role models.", "tips": ["Choose someone you know well and give two specific lessons.", "Avoid a famous name unless you know their story in detail."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-36', null, 'Why this service (Army, Navy or Air Force) and not the others?', null, null, '{"assesses": "Researched motivation for a specific choice.", "tips": ["Give two or three reasons about the work and lifestyle.", "Be respectful of the other services."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-37', null, 'How do you handle being away from your family and home for long periods?', null, null, '{"assesses": "Adaptability and independence.", "tips": ["Mention any hostel, camp or travel experience.", "Be honest about what you would miss and how you would cope."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-38', null, 'Tell us about a time you helped someone with nothing in return.', null, null, '{"assesses": "Genuine care for others.", "tips": ["A small, real act is better than a dramatic story.", "Do not make yourself the hero of every sentence."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-39', null, 'What are the biggest challenges the Indian armed forces face today?', null, null, '{"assesses": "Informed, balanced thinking about the institution.", "tips": ["Name two or three challenges, such as technology, recruitment or border management.", "Give your view with care and no exaggeration."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-40', null, 'How would you balance studies, fitness and hobbies in a week?', null, null, '{"assesses": "Time management and priorities.", "tips": ["Give a realistic weekly pattern.", "Explain what you drop when exams come."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-41', null, 'What is the right way to deal with a mistake made by someone junior to you?', null, null, '{"assesses": "Fairness and leadership style.", "tips": ["Correct privately, explain, and let them fix it.", "Mention that you also own part of the outcome as the senior."]}'::jsonb, 'EliteCadet'),
  ('interview', 'int-42', null, 'What do you think is your biggest strength, and when did it last help you?', null, null, '{"assesses": "Self-awareness backed by evidence.", "tips": ["Name one strength and tell one recent, concrete example.", "Keep it modest in tone."]}'::jsonb, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- conference: 6 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('conference', 'conf-9', null, 'Which task or test did you find easiest here, and why do you think so?', null, null, '{"assesses": "Self-knowledge and honest reflection.", "tips": ["Name a specific task and give one reason.", "Avoid saying everything went well."]}'::jsonb, 'EliteCadet'),
  ('conference', 'conf-10', null, 'What did you find difficult during these days, and how did you cope?', null, null, '{"assesses": "Resilience and openness.", "tips": ["Admit a real difficulty and what you did about it.", "End with what you would do next time."]}'::jsonb, 'EliteCadet'),
  ('conference', 'conf-11', null, 'How did you feel when the group did not follow your idea?', null, null, '{"assesses": "Team spirit and ego control.", "tips": ["Describe your feeling honestly and what you did next.", "Show that you supported the group''s plan."]}'::jsonb, 'EliteCadet'),
  ('conference', 'conf-12', null, 'Whom did you notice as a good team member in your group, and why?', null, null, '{"assesses": "Observation and generosity towards others.", "tips": ["Name a specific action you saw.", "Be generous and accurate."]}'::jsonb, 'EliteCadet'),
  ('conference', 'conf-13', null, 'If you could repeat one day of this selection process, which would it be?', null, null, '{"assesses": "Reflection on performance.", "tips": ["Pick a day and give one clear reason.", "Say what you would do differently."]}'::jsonb, 'EliteCadet'),
  ('conference', 'conf-14', null, 'What are your plans if you are not recommended this time?', null, null, '{"assesses": "Maturity and a constructive attitude.", "tips": ["Give a realistic next step and timeline.", "Avoid bitterness."]}'::jsonb, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- gd: 12 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('gd', 'gd-9', null, 'India should invest more in defence manufacturing at home than in imports.', null, null, null, 'EliteCadet'),
  ('gd', 'gd-10', null, 'Women should have equal opportunity to serve in every branch of the armed forces.', null, null, null, 'EliteCadet'),
  ('gd', 'gd-11', null, 'Mobile phones should be banned in schools.', null, null, null, 'EliteCadet'),
  ('gd', 'gd-12', null, 'Cricket''s popularity hurts other sports in India.', null, null, null, 'EliteCadet'),
  ('gd', 'gd-13', null, 'Peaceful protest is a right, but where should the line be drawn when public life is disrupted?', null, null, null, 'EliteCadet'),
  ('gd', 'gd-14', null, 'Social media influencers should be held responsible for what they promote.', null, null, null, 'EliteCadet'),
  ('gd', 'gd-15', null, 'Governments should spend more on public transport than on new roads.', null, null, null, 'EliteCadet'),
  ('gd', 'gd-16', null, 'Fitness should be a compulsory part of every school''s day.', null, null, null, 'EliteCadet'),
  ('gd', 'gd-17', null, 'Is it better to take a safe job or follow a risky passion?', null, null, null, 'EliteCadet'),
  ('gd', 'gd-18', null, 'The youth of today are less patient than earlier generations.', null, null, null, 'EliteCadet'),
  ('gd', 'gd-19', null, 'Should India have a single, uniform education board for all schools?', null, null, null, 'EliteCadet'),
  ('gd', 'gd-20', null, 'Artificial intelligence will create more jobs than it removes.', null, null, null, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- gpe: 2 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('gpe', 'gpe-7', null, 'Landslide near Devpur

You are 8 students on a trekking camp near Devpur, a hill village. It is 08:00. Your camp is at 2,000 m. A single mountain road runs downhill from the camp for 6 km to Devpur, then another 24 km to the town of Bharat Nagar, which has a hospital. A stream crosses the road 2 km below the camp, and the only crossing is a small wooden footbridge. You have a mini-bus (seats 12, 25 km/h on this road), two motorcycles (35 km/h), a first-aid box, 20 m of rope, a tarpaulin, two torches and three mobile phones with signal only at the camp and in Devpur.

A landslide overnight has blocked the road 4 km below the camp. At 08:00 you learn that:
1. Two villagers are trapped under fallen timber at the edge of the slide, 3 km below the camp. One calls out; the other is silent.
2. A group of 12 schoolchildren with two teachers is stuck on the far side of the slide; they have no food and the youngest is 8 years old.
3. A camp member has a high fever and breathing difficulty.
4. Rain is expected again by 12:00, and the slope above the slide still looks unstable.

Write your plan: what each of you does, in what order, with timings and the resources used.', null, null, null, 'EliteCadet'),
  ('gpe', 'gpe-8', null, 'Fire at the Rampur Fair

You are 8 student volunteers at the annual fair in Rampur, a town of about 10,000 people. It is 17:00 and about 3,000 people are on the fairground, a large rectangle with three gates: North (main, 10 m wide), East (3 m wide, leads to a narrow lane) and South (5 m wide, leads to a busy road). The fire station is 7 km away by road, about 20 minutes in normal traffic. You have a public-address system, six whistles, two fire extinguishers, a first-aid tent with one nurse, two bicycles and four mobile phones with good signal.

At 17:00 you learn that:
1. Smoke is coming from a food stall near the East gate; stalls there use gas cylinders.
2. A crowd near the East gate has started to push towards the North gate, where a children''s show is under way.
3. A man says his 6-year-old daughter is missing from the swing area, which is in the middle of the fairground.
4. An elderly woman has collapsed near the South gate; a bystander says she may have a heart condition.

Write your plan: what each of you does, in what order, with timings and the resources used.', null, null, null, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- lecturette: 16 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('lecturette', 'lec-e-9', null, 'My school and what it gave me', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-e-10', null, 'A festival I celebrate and what it means', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-e-11', null, 'The value of punctuality', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-e-12', null, 'Why teamwork matters in sport', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-e-13', null, 'The importance of saving water at home', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-m-9', null, 'Should every citizen learn basic first aid?', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-m-10', null, 'Plastic waste and what a student can do about it', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-m-11', null, 'The role of the Indian Navy in protecting trade routes', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-m-12', null, 'Digital payments and their effect on small shops', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-m-13', null, 'Why mental health deserves open discussion', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-m-14', null, 'How should India prepare for floods and cyclones?', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-h-9', null, 'India''s strategy for strategic autonomy in a divided world', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-h-10', null, 'The ethics of using drones in warfare', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-h-11', null, 'Energy security: why India''s choices today decide its next decade', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-h-12', null, 'Can a nation be strong without a strong economy?', null, null, null, 'EliteCadet'),
  ('lecturette', 'lec-h-13', null, 'Disinformation as a tool of modern conflict', null, null, null, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- wat-set-2: 60 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('wat-set-2', 'wat2-1', null, 'Leadership', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-2', null, 'Training', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-3', null, 'Mother', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-4', null, 'Money', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-5', null, 'Fitness', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-6', null, 'Night', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-7', null, 'Cooperation', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-8', null, 'Injury', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-9', null, 'Teacher', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-10', null, 'Respect', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-11', null, 'Revenge', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-12', null, 'Sports', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-13', null, 'Game', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-14', null, 'Country', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-15', null, 'Flag', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-16', null, 'Uniform', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-17', null, 'Honour', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-18', null, 'Planning', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-19', null, 'Delay', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-20', null, 'Exam', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-21', null, 'Marks', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-22', null, 'Problem', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-23', null, 'Solution', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-24', null, 'Weather', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-25', null, 'River', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-26', null, 'Mountain', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-27', null, 'Fire', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-28', null, 'Water', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-29', null, 'Road', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-30', null, 'Journey', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-31', null, 'Rescue', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-32', null, 'Medicine', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-33', null, 'Hospital', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-34', null, 'Village', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-35', null, 'City', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-36', null, 'Farmer', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-37', null, 'Factory', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-38', null, 'Market', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-39', null, 'Festival', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-40', null, 'Neighbour', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-41', null, 'Stranger', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-42', null, 'Secret', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-43', null, 'Promise', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-44', null, 'Mistake', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-45', null, 'Apology', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-46', null, 'Gift', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-47', null, 'Birthday', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-48', null, 'Brother', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-49', null, 'Sister', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-50', null, 'Father', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-51', null, 'Hero', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-52', null, 'Villain', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-53', null, 'Rule', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-54', null, 'Law', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-55', null, 'Police', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-56', null, 'Court', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-57', null, 'Vote', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-58', null, 'Government', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-59', null, 'Teamwork', null, null, null, 'EliteCadet'),
  ('wat-set-2', 'wat2-60', null, 'Energy', null, null, null, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- srt-set-2: 60 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('srt-set-2', 'srt2-1', null, 'You are travelling by train and notice a passenger is unwell.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-2', null, 'You find a wallet with money and an identity card on the pavement.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-3', null, 'Your group project is due tomorrow and a team member has not done his part.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-4', null, 'You are the captain and your team is losing in the last five minutes.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-5', null, 'A younger child in your neighbourhood is being bullied by older boys.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-6', null, 'You reach the exam hall and realise you have forgotten your admit card.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-7', null, 'You see smoke coming out of a shop on your way home.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-8', null, 'Your best friend asks you to lie to his parents about where he was.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-9', null, 'You are leading a trek and a member twists his ankle halfway up the hill.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-10', null, 'You find that the person in front of you in a queue has dropped a ten-thousand rupee note.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-11', null, 'Your teacher accuses you of something you did not do.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-12', null, 'There is a power cut during a night study session before your exam.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-13', null, 'You are chosen to speak at a function and you feel very nervous.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-14', null, 'Your bus breaks down on a lonely highway late at night.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-15', null, 'A stranger asks you for a loan, saying his child is in hospital.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-16', null, 'You discover that a friend is copying an assignment from the internet.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-17', null, 'You are in a lift that stops between floors with three other people.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-18', null, 'Your younger brother wants to leave school to earn money.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-19', null, 'While cycling you hit a pedestrian who falls and is bleeding.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-20', null, 'Your close friend has failed an important exam and is very depressed.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-21', null, 'Your neighbour''s house is robbed while he is away and you saw a suspicious man earlier.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-22', null, 'You are asked to organise an event and you have only two days and a small budget.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-23', null, 'You arrive at a railway station and discover your train has been cancelled and you must be in another city by morning.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-24', null, 'You see a boy cheating in the school election count.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-25', null, 'A senior in your college orders you to do a task that you feel is wrong.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-26', null, 'You are in a swimming pool and see someone struggling in the deep end.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-27', null, 'You find your younger sister crying and she refuses to say why.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-28', null, 'Your friends plan a trip on the same day as your fitness test.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-29', null, 'You have promised to help two people at the same time and cannot do both.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-30', null, 'A fellow passenger in a bus is harassing a girl.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-31', null, 'You were given a leadership role but your friends do not follow your instructions.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-32', null, 'Heavy rain floods your street and an old man cannot get out of his house.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-33', null, 'You have only fifteen minutes left in the exam and many questions are blank.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-34', null, 'You see a person littering and a policeman standing nearby doing nothing.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-35', null, 'Your coach drops you from the team because of an injury.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-36', null, 'You are travelling alone and your luggage is stolen.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-37', null, 'A friend offers you a cigarette at a party.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-38', null, 'You find out that your team captain has been taking credit for your work.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-39', null, 'You are at a petrol pump and notice the attendant giving less fuel than paid for.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-40', null, 'A stray dog is hurt on the road in front of your house.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-41', null, 'You are assigned to a group where nobody speaks the language you know best.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-42', null, 'Your friend wants to quit the preparation for the defence services because it is too hard.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-43', null, 'You are cycling home late and notice two men following you.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-44', null, 'You are asked to manage a stall at the school fair and a rival stall is attracting more people.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-45', null, 'You wake up on the day of the interview with a fever.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-46', null, 'You see a child playing near an open drain on a busy road.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-47', null, 'Your family needs you at home on the day of an important sports trial.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-48', null, 'A teammate is demoralised after making a mistake that cost the match.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-49', null, 'A passenger collapses on a bus and the driver does not want to stop.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-50', null, 'You are the only one who knows the way and your group is lost in a forest.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-51', null, 'You are offered a shortcut to success that involves a small dishonesty.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-52', null, 'Your team is given an impossible deadline.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-53', null, 'You are stuck in traffic and an ambulance is behind you with no room to pass.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-54', null, 'Your friend has copied from you in an exam and you are accused too.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-55', null, 'A villager asks you for help to read an official letter.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-56', null, 'You find that your elder brother has taken money from home without telling anyone.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-57', null, 'You are travelling and your phone and wallet are lost; you have no money.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-58', null, 'A fellow student comes to you in tears saying he has been threatened by a gang.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-59', null, 'While on duty as a school volunteer, you see two groups starting to fight.', null, null, null, 'EliteCadet'),
  ('srt-set-2', 'srt2-60', null, 'You find out that the group you lead has taken the wrong route in a night march.', null, null, null, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- tat-set-2: 12 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('tat-set-2', 'tat2-1', null, 'A person sits alone at a small table in a room, a letter in one hand and a window open behind them.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-2', null, 'Three people walk along a country road at dusk, one slightly ahead of the other two.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-3', null, 'A young person stands in front of a notice board in a corridor, others walk past.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-4', null, 'A figure bends over a workbench in dim light, tools scattered around.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-5', null, 'Two people stand on a platform; a train is pulling away in the background.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-6', null, 'A large group sits in a circle on the ground, one person standing and speaking.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-7', null, 'A person looks down from the top of a tall wall at something below.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-8', null, 'An older person and a young one stand beside a field, looking at the sky.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-9', null, 'Someone sits on the steps of a building at night while a light shines from a window above.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-10', null, 'A person rows a small boat across a still lake; the far shore is barely visible.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-11', null, 'A figure holds a rope at the edge of a pit while another person looks up from below.', null, null, null, 'EliteCadet'),
  ('tat-set-2', 'tat2-12', null, 'Several people crowd around a table covered with maps; one person points at something.', null, null, null, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- ppdt-set-2: 1 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('ppdt-set-2', 'ppdt-1', null, 'A hazy, indistinct picture: a person in the foreground points ahead on a hillside track, with two others a few steps behind and what may be a village in the distance.', null, null, '{"assesses": "How you read an unclear picture and the positive, realistic story you build around it.", "tips": ["Count the people and note their age and mood in the first 30 seconds.", "Write what led up to it, what is happening, and a constructive ending.", "Keep one clear lead character who takes the initiative."]}'::jsonb, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- ppdt-set-3: 1 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('ppdt-set-3', 'ppdt-1', null, 'A hazy, indistinct picture: a group of four figures stand near a vehicle on a road; one seems to be looking under the open bonnet, the others watch.', null, null, '{"assesses": "How you read an unclear picture and the positive, realistic story you build around it.", "tips": ["Count the people and note their age and mood in the first 30 seconds.", "Write what led up to it, what is happening, and a constructive ending.", "Keep one clear lead character who takes the initiative."]}'::jsonb, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- ppdt-set-4: 1 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('ppdt-set-4', 'ppdt-1', null, 'A hazy, indistinct picture: two figures sit on a low wall at dusk; a third stands apart with arms folded, looking away.', null, null, '{"assesses": "How you read an unclear picture and the positive, realistic story you build around it.", "tips": ["Count the people and note their age and mood in the first 30 seconds.", "Write what led up to it, what is happening, and a constructive ending.", "Keep one clear lead character who takes the initiative."]}'::jsonb, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- ppdt-set-5: 1 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('ppdt-set-5', 'ppdt-1', null, 'A hazy, indistinct picture: a person kneels at a riverbank filling a container while someone else watches from a few steps away; the water looks fast.', null, null, '{"assesses": "How you read an unclear picture and the positive, realistic story you build around it.", "tips": ["Count the people and note their age and mood in the first 30 seconds.", "Write what led up to it, what is happening, and a constructive ending.", "Keep one clear lead character who takes the initiative."]}'::jsonb, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- ppdt-set-6: 1 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('ppdt-set-6', 'ppdt-1', null, 'A hazy, indistinct picture: a crowd gathers around an open space where one figure holds something up; others at the edge look uncertain.', null, null, '{"assesses": "How you read an unclear picture and the positive, realistic story you build around it.", "tips": ["Count the people and note their age and mood in the first 30 seconds.", "Write what led up to it, what is happening, and a constructive ending.", "Keep one clear lead character who takes the initiative."]}'::jsonb, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- oir-verbal-practice: 19 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('oir-verbal-practice', 'oir-p-16', null, 'Which word is different: Sparrow, Eagle, Bat, Crow?', '[{"id": "oir-p-16-a", "label": "Eagle"}, {"id": "oir-p-16-b", "label": "Sparrow"}, {"id": "oir-p-16-c", "label": "Bat"}, {"id": "oir-p-16-d", "label": "Crow"}]'::jsonb, 'oir-p-16-c', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-17', null, 'Odometer is to Distance as Compass is to ____', '[{"id": "oir-p-17-a", "label": "Direction"}, {"id": "oir-p-17-b", "label": "Speed"}, {"id": "oir-p-17-c", "label": "Time"}, {"id": "oir-p-17-d", "label": "Weight"}]'::jsonb, 'oir-p-17-a', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-18', null, 'A cadet walks 7 km north, turns left and walks 3 km, then turns left again and walks 7 km. How far and in which direction is he from the starting point?', '[{"id": "oir-p-18-a", "label": "3 km west"}, {"id": "oir-p-18-b", "label": "7 km west"}, {"id": "oir-p-18-c", "label": "3 km east"}, {"id": "oir-p-18-d", "label": "10 km north"}]'::jsonb, 'oir-p-18-a', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-19', null, 'Which word is different: Lieutenant, Captain, Major, Constable?', '[{"id": "oir-p-19-a", "label": "Lieutenant"}, {"id": "oir-p-19-b", "label": "Major"}, {"id": "oir-p-19-c", "label": "Constable"}, {"id": "oir-p-19-d", "label": "Captain"}]'::jsonb, 'oir-p-19-c', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-20', null, 'Choose the word closest in meaning to ''Abundant'':', '[{"id": "oir-p-20-a", "label": "Small"}, {"id": "oir-p-20-b", "label": "Rare"}, {"id": "oir-p-20-c", "label": "Costly"}, {"id": "oir-p-20-d", "label": "Plentiful"}]'::jsonb, 'oir-p-20-d', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-21', null, 'Choose the word closest in meaning to ''Vigilant'':', '[{"id": "oir-p-21-a", "label": "Quiet"}, {"id": "oir-p-21-b", "label": "Careless"}, {"id": "oir-p-21-c", "label": "Watchful"}, {"id": "oir-p-21-d", "label": "Sleepy"}]'::jsonb, 'oir-p-21-c', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-22', null, 'In a line of 33 cadets, Arun stands 14th from the left. What is his position from the right?', '[{"id": "oir-p-22-a", "label": "19th"}, {"id": "oir-p-22-b", "label": "21th"}, {"id": "oir-p-22-c", "label": "20th"}, {"id": "oir-p-22-d", "label": "22th"}]'::jsonb, 'oir-p-22-c', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-23', null, 'P is the father of Q. Q is the sister of R. S is R''s mother. How is S related to P?', '[{"id": "oir-p-23-a", "label": "Wife"}, {"id": "oir-p-23-b", "label": "Sister"}, {"id": "oir-p-23-c", "label": "Mother"}, {"id": "oir-p-23-d", "label": "Daughter"}]'::jsonb, 'oir-p-23-a', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-24', null, 'Choose the word that means the opposite of ''Courage'':', '[{"id": "oir-p-24-a", "label": "Strength"}, {"id": "oir-p-24-b", "label": "Pride"}, {"id": "oir-p-24-c", "label": "Bravery"}, {"id": "oir-p-24-d", "label": "Cowardice"}]'::jsonb, 'oir-p-24-d', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-25', null, 'All officers are disciplined. Rakesh is an officer. Which statement must be true?', '[{"id": "oir-p-25-a", "label": "Rakesh is brave"}, {"id": "oir-p-25-b", "label": "Rakesh is disciplined"}, {"id": "oir-p-25-c", "label": "Rakesh is not a soldier"}, {"id": "oir-p-25-d", "label": "All disciplined people are officers"}]'::jsonb, 'oir-p-25-b', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-26', null, 'Which word is different: January, March, Tuesday, July?', '[{"id": "oir-p-26-a", "label": "January"}, {"id": "oir-p-26-b", "label": "July"}, {"id": "oir-p-26-c", "label": "March"}, {"id": "oir-p-26-d", "label": "Tuesday"}]'::jsonb, 'oir-p-26-d', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-27', null, 'Complete the series: 9, 12, 15, 18, 21, ?', '[{"id": "oir-p-27-a", "label": "24"}, {"id": "oir-p-27-b", "label": "22"}, {"id": "oir-p-27-c", "label": "27"}, {"id": "oir-p-27-d", "label": "25"}]'::jsonb, 'oir-p-27-a', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-28', null, 'Pilot is to Aircraft as Captain is to ____', '[{"id": "oir-p-28-a", "label": "Port"}, {"id": "oir-p-28-b", "label": "Sea"}, {"id": "oir-p-28-c", "label": "Ship"}, {"id": "oir-p-28-d", "label": "Crew"}]'::jsonb, 'oir-p-28-c', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-29', null, 'Which word is different: Delhi, Mumbai, Chennai, Nepal?', '[{"id": "oir-p-29-a", "label": "Chennai"}, {"id": "oir-p-29-b", "label": "Mumbai"}, {"id": "oir-p-29-c", "label": "Delhi"}, {"id": "oir-p-29-d", "label": "Nepal"}]'::jsonb, 'oir-p-29-d', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-30', null, 'In a line of 35 cadets, Arun stands 14th from the left. What is his position from the right?', '[{"id": "oir-p-30-a", "label": "23th"}, {"id": "oir-p-30-b", "label": "21th"}, {"id": "oir-p-30-c", "label": "22th"}, {"id": "oir-p-30-d", "label": "24th"}]'::jsonb, 'oir-p-30-c', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-31', null, 'In a line of 35 cadets, Arun stands 17th from the left. What is his position from the right?', '[{"id": "oir-p-31-a", "label": "20th"}, {"id": "oir-p-31-b", "label": "21th"}, {"id": "oir-p-31-c", "label": "18th"}, {"id": "oir-p-31-d", "label": "19th"}]'::jsonb, 'oir-p-31-d', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-32', null, 'If MAJOR is coded as OCLQT (each letter moved 2 places forward), how is PLAN coded?', '[{"id": "oir-p-32-a", "label": "SODQ"}, {"id": "oir-p-32-b", "label": "NJYL"}, {"id": "oir-p-32-c", "label": "QMBO"}, {"id": "oir-p-32-d", "label": "RNCP"}]'::jsonb, 'oir-p-32-d', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-33', null, 'Which word is different: Copper, Iron, Diamond, Gold?', '[{"id": "oir-p-33-a", "label": "Copper"}, {"id": "oir-p-33-b", "label": "Gold"}, {"id": "oir-p-33-c", "label": "Iron"}, {"id": "oir-p-33-d", "label": "Diamond"}]'::jsonb, 'oir-p-33-d', null, 'EliteCadet'),
  ('oir-verbal-practice', 'oir-p-34', null, 'Book is to Library as Painting is to ____', '[{"id": "oir-p-34-a", "label": "Frame"}, {"id": "oir-p-34-b", "label": "Colour"}, {"id": "oir-p-34-c", "label": "Gallery"}, {"id": "oir-p-34-d", "label": "Artist"}]'::jsonb, 'oir-p-34-c', null, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- oir-verbal-test: 19 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('oir-verbal-test', 'oir-t-16', null, 'If the first day of a month is a Monday, which day is the 15th of that month?', '[{"id": "oir-t-16-a", "label": "Monday"}, {"id": "oir-t-16-b", "label": "Saturday"}, {"id": "oir-t-16-c", "label": "Sunday"}, {"id": "oir-t-16-d", "label": "Tuesday"}]'::jsonb, 'oir-t-16-a', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-17', null, 'Choose the word that means the opposite of ''Ancient'':', '[{"id": "oir-t-17-a", "label": "Modern"}, {"id": "oir-t-17-b", "label": "Distant"}, {"id": "oir-t-17-c", "label": "Old"}, {"id": "oir-t-17-d", "label": "Historic"}]'::jsonb, 'oir-t-17-a', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-18', null, 'Complete the series: 4, 9, 14, 19, 24, ?', '[{"id": "oir-t-18-a", "label": "27"}, {"id": "oir-t-18-b", "label": "29"}, {"id": "oir-t-18-c", "label": "30"}, {"id": "oir-t-18-d", "label": "34"}]'::jsonb, 'oir-t-18-b', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-19', null, 'If FIELD is coded as HKGNF (each letter moved 2 places forward), how is DRILL coded?', '[{"id": "oir-t-19-a", "label": "BPGJJ"}, {"id": "oir-t-19-b", "label": "FTKNN"}, {"id": "oir-t-19-c", "label": "GULOO"}, {"id": "oir-t-19-d", "label": "ESJMM"}]'::jsonb, 'oir-t-19-b', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-20', null, 'Which word is different: Rose, Lotus, Jasmine, Oak?', '[{"id": "oir-t-20-a", "label": "Rose"}, {"id": "oir-t-20-b", "label": "Jasmine"}, {"id": "oir-t-20-c", "label": "Oak"}, {"id": "oir-t-20-d", "label": "Lotus"}]'::jsonb, 'oir-t-20-c', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-21', null, 'A cadet walks 6 km north, turns left and walks 2 km, then turns left again and walks 6 km. How far and in which direction is he from the starting point?', '[{"id": "oir-t-21-a", "label": "8 km north"}, {"id": "oir-t-21-b", "label": "2 km east"}, {"id": "oir-t-21-c", "label": "2 km west"}, {"id": "oir-t-21-d", "label": "6 km west"}]'::jsonb, 'oir-t-21-c', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-22', null, 'Complete the series: 25, 36, 49, 64, ?', '[{"id": "oir-t-22-a", "label": "81"}, {"id": "oir-t-22-b", "label": "85"}, {"id": "oir-t-22-c", "label": "79"}, {"id": "oir-t-22-d", "label": "82"}]'::jsonb, 'oir-t-22-a', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-23', null, 'Cub is to Lion as Calf is to ____', '[{"id": "oir-t-23-a", "label": "Goat"}, {"id": "oir-t-23-b", "label": "Bull"}, {"id": "oir-t-23-c", "label": "Cow"}, {"id": "oir-t-23-d", "label": "Horse"}]'::jsonb, 'oir-t-23-c', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-24', null, 'If CAMP is coded as FDPS (each letter moved 3 places forward), how is SHIELD coded?', '[{"id": "oir-t-24-a", "label": "UJKGNF"}, {"id": "oir-t-24-b", "label": "PEFBIA"}, {"id": "oir-t-24-c", "label": "WLMIPH"}, {"id": "oir-t-24-d", "label": "VKLHOG"}]'::jsonb, 'oir-t-24-d', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-25', null, 'Some cadets are athletes. All athletes are fit. Which statement must be true?', '[{"id": "oir-t-25-a", "label": "No cadet is an athlete"}, {"id": "oir-t-25-b", "label": "Some cadets are fit"}, {"id": "oir-t-25-c", "label": "All fit people are athletes"}, {"id": "oir-t-25-d", "label": "All cadets are fit"}]'::jsonb, 'oir-t-25-b', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-26', null, 'Thermometer is to Temperature as Barometer is to ____', '[{"id": "oir-t-26-a", "label": "Speed"}, {"id": "oir-t-26-b", "label": "Weight"}, {"id": "oir-t-26-c", "label": "Height"}, {"id": "oir-t-26-d", "label": "Pressure"}]'::jsonb, 'oir-t-26-d', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-27', null, 'Complete the series: 6, 11, 16, 21, 26, ?', '[{"id": "oir-t-27-a", "label": "36"}, {"id": "oir-t-27-b", "label": "31"}, {"id": "oir-t-27-c", "label": "32"}, {"id": "oir-t-27-d", "label": "29"}]'::jsonb, 'oir-t-27-b', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-28', null, 'Which word is different: Triangle, Square, Cube, Circle?', '[{"id": "oir-t-28-a", "label": "Cube"}, {"id": "oir-t-28-b", "label": "Triangle"}, {"id": "oir-t-28-c", "label": "Square"}, {"id": "oir-t-28-d", "label": "Circle"}]'::jsonb, 'oir-t-28-a', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-29', null, 'Eye is to See as Ear is to ____', '[{"id": "oir-t-29-a", "label": "Listen"}, {"id": "oir-t-29-b", "label": "Hear"}, {"id": "oir-t-29-c", "label": "Sound"}, {"id": "oir-t-29-d", "label": "Head"}]'::jsonb, 'oir-t-29-b', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-30', null, 'Pointing to a man, Ravi said, ''He is the son of my mother''s only brother.'' How is the man related to Ravi?', '[{"id": "oir-t-30-a", "label": "Uncle"}, {"id": "oir-t-30-b", "label": "Brother"}, {"id": "oir-t-30-c", "label": "Cousin"}, {"id": "oir-t-30-d", "label": "Nephew"}]'::jsonb, 'oir-t-30-c', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-31', null, 'A''s mother is the sister of B, who is a man. How is B related to A?', '[{"id": "oir-t-31-a", "label": "Paternal uncle"}, {"id": "oir-t-31-b", "label": "Brother"}, {"id": "oir-t-31-c", "label": "Grandfather"}, {"id": "oir-t-31-d", "label": "Maternal uncle"}]'::jsonb, 'oir-t-31-d', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-32', null, 'Complete the series: 36, 49, 64, 81, ?', '[{"id": "oir-t-32-a", "label": "98"}, {"id": "oir-t-32-b", "label": "104"}, {"id": "oir-t-32-c", "label": "100"}, {"id": "oir-t-32-d", "label": "101"}]'::jsonb, 'oir-t-32-c', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-33', null, 'Complete the series: 3, 9, 27, 81, ?', '[{"id": "oir-t-33-a", "label": "240"}, {"id": "oir-t-33-b", "label": "486"}, {"id": "oir-t-33-c", "label": "243"}, {"id": "oir-t-33-d", "label": "246"}]'::jsonb, 'oir-t-33-c', null, 'EliteCadet'),
  ('oir-verbal-test', 'oir-t-34', null, 'Complete the series: 1, 3, 9, 27, ?', '[{"id": "oir-t-34-a", "label": "84"}, {"id": "oir-t-34-b", "label": "78"}, {"id": "oir-t-34-c", "label": "81"}, {"id": "oir-t-34-d", "label": "162"}]'::jsonb, 'oir-t-34-c', null, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- oir-nonverbal-practice: 14 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('oir-nonverbal-practice', 'oirnv-p-11', null, 'A row of tiles alternates black, white, black, white and so on, starting with black. What colour is tile number 10?', '[{"id": "oirnv-p-11-a", "label": "red"}, {"id": "oirnv-p-11-b", "label": "white"}, {"id": "oirnv-p-11-c", "label": "grey"}, {"id": "oirnv-p-11-d", "label": "black"}]'::jsonb, 'oirnv-p-11-b', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-12', null, 'A row of tiles alternates black, white, black, white and so on, starting with black. What colour is tile number 12?', '[{"id": "oirnv-p-12-a", "label": "grey"}, {"id": "oirnv-p-12-b", "label": "black"}, {"id": "oirnv-p-12-c", "label": "white"}, {"id": "oirnv-p-12-d", "label": "red"}]'::jsonb, 'oirnv-p-12-c', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-13', null, 'What is the smaller angle between the hands of a clock at 6:00?', '[{"id": "oirnv-p-13-a", "label": "90 degrees"}, {"id": "oirnv-p-13-b", "label": "180 degrees"}, {"id": "oirnv-p-13-c", "label": "30 degrees"}, {"id": "oirnv-p-13-d", "label": "60 degrees"}]'::jsonb, 'oirnv-p-13-b', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-14', null, 'What is the smaller angle between the hands of a clock at 9:00?', '[{"id": "oirnv-p-14-a", "label": "30 degrees"}, {"id": "oirnv-p-14-b", "label": "120 degrees"}, {"id": "oirnv-p-14-c", "label": "60 degrees"}, {"id": "oirnv-p-14-d", "label": "90 degrees"}]'::jsonb, 'oirnv-p-14-d', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-15', null, 'On a standard die the opposite faces add up to 7. If the top face shows 3, what is on the bottom face?', '[{"id": "oirnv-p-15-a", "label": "2"}, {"id": "oirnv-p-15-b", "label": "4"}, {"id": "oirnv-p-15-c", "label": "1"}, {"id": "oirnv-p-15-d", "label": "5"}]'::jsonb, 'oirnv-p-15-b', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-16', null, 'An arrow points North. It turns 90 degrees clockwise 4 times. Which way does it point at the end?', '[{"id": "oirnv-p-16-a", "label": "East"}, {"id": "oirnv-p-16-b", "label": "North"}, {"id": "oirnv-p-16-c", "label": "South"}, {"id": "oirnv-p-16-d", "label": "West"}]'::jsonb, 'oirnv-p-16-b', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-17', null, 'A pattern shows 2, 4, 6 and 8 dots in four successive figures. How many dots are in the fifth figure?', '[{"id": "oirnv-p-17-a", "label": "12"}, {"id": "oirnv-p-17-b", "label": "10"}, {"id": "oirnv-p-17-c", "label": "11"}, {"id": "oirnv-p-17-d", "label": "9"}]'::jsonb, 'oirnv-p-17-b', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-18', null, 'A shape gains one side each step: square (4), pentagon (5), hexagon (6). How many sides does the next shape have?', '[{"id": "oirnv-p-18-a", "label": "6"}, {"id": "oirnv-p-18-b", "label": "8"}, {"id": "oirnv-p-18-c", "label": "9"}, {"id": "oirnv-p-18-d", "label": "7"}]'::jsonb, 'oirnv-p-18-d', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-19', null, 'An arrow points South. It turns 90 degrees clockwise 4 times. Which way does it point at the end?', '[{"id": "oirnv-p-19-a", "label": "East"}, {"id": "oirnv-p-19-b", "label": "West"}, {"id": "oirnv-p-19-c", "label": "South"}, {"id": "oirnv-p-19-d", "label": "North"}]'::jsonb, 'oirnv-p-19-c', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-20', null, 'On a standard die the opposite faces add up to 7. If the top face shows 4, what is on the bottom face?', '[{"id": "oirnv-p-20-a", "label": "5"}, {"id": "oirnv-p-20-b", "label": "2"}, {"id": "oirnv-p-20-c", "label": "1"}, {"id": "oirnv-p-20-d", "label": "3"}]'::jsonb, 'oirnv-p-20-d', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-21', null, 'A 4 x 4 x 4 cube is painted on all outer faces and cut into 64 small cubes. How many small cubes have no painted face?', '[{"id": "oirnv-p-21-a", "label": "8"}, {"id": "oirnv-p-21-b", "label": "9"}, {"id": "oirnv-p-21-c", "label": "24"}, {"id": "oirnv-p-21-d", "label": "7"}]'::jsonb, 'oirnv-p-21-a', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-22', null, 'A paper is folded in half 2 times, a single hole is punched through all layers, then it is fully unfolded. How many holes are there?', '[{"id": "oirnv-p-22-a", "label": "6"}, {"id": "oirnv-p-22-b", "label": "4"}, {"id": "oirnv-p-22-c", "label": "8"}, {"id": "oirnv-p-22-d", "label": "2"}]'::jsonb, 'oirnv-p-22-b', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-23', null, 'A 3 x 3 x 3 cube is painted on all outer faces and cut into 27 small cubes. How many small cubes have exactly two painted faces?', '[{"id": "oirnv-p-23-a", "label": "8"}, {"id": "oirnv-p-23-b", "label": "12"}, {"id": "oirnv-p-23-c", "label": "6"}, {"id": "oirnv-p-23-d", "label": "7"}]'::jsonb, 'oirnv-p-23-b', null, 'EliteCadet'),
  ('oir-nonverbal-practice', 'oirnv-p-24', null, 'What is the smaller angle between the hands of a clock at 2:00?', '[{"id": "oirnv-p-24-a", "label": "120 degrees"}, {"id": "oirnv-p-24-b", "label": "60 degrees"}, {"id": "oirnv-p-24-c", "label": "90 degrees"}, {"id": "oirnv-p-24-d", "label": "30 degrees"}]'::jsonb, 'oirnv-p-24-b', null, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

-- oir-nonverbal-test: 14 items
insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, source) values
  ('oir-nonverbal-test', 'oirnv-t-11', null, 'An arrow points East. It turns 90 degrees clockwise 5 times. Which way does it point at the end?', '[{"id": "oirnv-t-11-a", "label": "North"}, {"id": "oirnv-t-11-b", "label": "West"}, {"id": "oirnv-t-11-c", "label": "East"}, {"id": "oirnv-t-11-d", "label": "South"}]'::jsonb, 'oirnv-t-11-d', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-12', null, 'A 5 x 5 x 5 cube is painted on all outer faces and cut into 125 small cubes. How many small cubes have no painted face?', '[{"id": "oirnv-t-12-a", "label": "8"}, {"id": "oirnv-t-12-b", "label": "36"}, {"id": "oirnv-t-12-c", "label": "27"}, {"id": "oirnv-t-12-d", "label": "54"}]'::jsonb, 'oirnv-t-12-c', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-13', null, 'What is the smaller angle between the hands of a clock at 4:00?', '[{"id": "oirnv-t-13-a", "label": "60 degrees"}, {"id": "oirnv-t-13-b", "label": "30 degrees"}, {"id": "oirnv-t-13-c", "label": "90 degrees"}, {"id": "oirnv-t-13-d", "label": "120 degrees"}]'::jsonb, 'oirnv-t-13-d', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-14', null, 'A row of tiles alternates black, white, black, white and so on, starting with black. What colour is tile number 9?', '[{"id": "oirnv-t-14-a", "label": "red"}, {"id": "oirnv-t-14-b", "label": "black"}, {"id": "oirnv-t-14-c", "label": "grey"}, {"id": "oirnv-t-14-d", "label": "white"}]'::jsonb, 'oirnv-t-14-b', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-15', null, 'On a standard die the opposite faces add up to 7. If the top face shows 2, what is on the bottom face?', '[{"id": "oirnv-t-15-a", "label": "5"}, {"id": "oirnv-t-15-b", "label": "3"}, {"id": "oirnv-t-15-c", "label": "4"}, {"id": "oirnv-t-15-d", "label": "1"}]'::jsonb, 'oirnv-t-15-a', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-16', null, 'A pattern shows 3, 6, 9 and 12 dots in four successive figures. How many dots are in the fifth figure?', '[{"id": "oirnv-t-16-a", "label": "16"}, {"id": "oirnv-t-16-b", "label": "15"}, {"id": "oirnv-t-16-c", "label": "18"}, {"id": "oirnv-t-16-d", "label": "14"}]'::jsonb, 'oirnv-t-16-b', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-17', null, 'On a standard die the opposite faces add up to 7. If the top face shows 1, what is on the bottom face?', '[{"id": "oirnv-t-17-a", "label": "4"}, {"id": "oirnv-t-17-b", "label": "6"}, {"id": "oirnv-t-17-c", "label": "2"}, {"id": "oirnv-t-17-d", "label": "3"}]'::jsonb, 'oirnv-t-17-b', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-18', null, 'A 3 x 3 x 3 cube is painted on all outer faces and cut into 27 small cubes. How many small cubes have no painted face?', '[{"id": "oirnv-t-18-a", "label": "6"}, {"id": "oirnv-t-18-b", "label": "12"}, {"id": "oirnv-t-18-c", "label": "1"}, {"id": "oirnv-t-18-d", "label": "8"}]'::jsonb, 'oirnv-t-18-c', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-19', null, 'What is the smaller angle between the hands of a clock at 3:00?', '[{"id": "oirnv-t-19-a", "label": "30 degrees"}, {"id": "oirnv-t-19-b", "label": "120 degrees"}, {"id": "oirnv-t-19-c", "label": "90 degrees"}, {"id": "oirnv-t-19-d", "label": "60 degrees"}]'::jsonb, 'oirnv-t-19-c', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-20', null, 'A 5 x 5 x 5 cube is painted on all outer faces and cut into 125 small cubes. How many small cubes have exactly two painted faces?', '[{"id": "oirnv-t-20-a", "label": "33"}, {"id": "oirnv-t-20-b", "label": "54"}, {"id": "oirnv-t-20-c", "label": "36"}, {"id": "oirnv-t-20-d", "label": "8"}]'::jsonb, 'oirnv-t-20-c', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-21', null, 'A row of tiles alternates black, white, black, white and so on, starting with black. What colour is tile number 7?', '[{"id": "oirnv-t-21-a", "label": "red"}, {"id": "oirnv-t-21-b", "label": "grey"}, {"id": "oirnv-t-21-c", "label": "white"}, {"id": "oirnv-t-21-d", "label": "black"}]'::jsonb, 'oirnv-t-21-d', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-22', null, 'A paper is folded in half 3 times, a single hole is punched through all layers, then it is fully unfolded. How many holes are there?', '[{"id": "oirnv-t-22-a", "label": "16"}, {"id": "oirnv-t-22-b", "label": "8"}, {"id": "oirnv-t-22-c", "label": "4"}, {"id": "oirnv-t-22-d", "label": "10"}]'::jsonb, 'oirnv-t-22-b', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-23', null, 'A 4 x 4 x 4 cube is painted on all outer faces and cut into 64 small cubes. How many small cubes have exactly two painted faces?', '[{"id": "oirnv-t-23-a", "label": "25"}, {"id": "oirnv-t-23-b", "label": "14"}, {"id": "oirnv-t-23-c", "label": "24"}, {"id": "oirnv-t-23-d", "label": "8"}]'::jsonb, 'oirnv-t-23-c', null, 'EliteCadet'),
  ('oir-nonverbal-test', 'oirnv-t-24', null, 'A shape gains one side each step: triangle (3), square (4), pentagon (5). How many sides does the next shape have?', '[{"id": "oirnv-t-24-a", "label": "8"}, {"id": "oirnv-t-24-b", "label": "6"}, {"id": "oirnv-t-24-c", "label": "7"}, {"id": "oirnv-t-24-d", "label": "5"}]'::jsonb, 'oirnv-t-24-b', null, 'EliteCadet')
on conflict (bank_slug, key) do nothing;

notify pgrst, 'reload schema';
