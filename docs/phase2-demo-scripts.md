# EliteCadet — Phase 2 Demo Video Scripts

**Product name everywhere: EliteCadet.** Say "EliteCadet", never "SSB Academy". If the signed-in sidebar shows "SSB Path", the line in Video 1, Scene 6 covers it.

Two videos, **under 5 minutes each** (about 600–650 spoken words). Speak slowly; pause on each screen for 2–3 seconds.
Live site: **elite-cadet-ssb.vercel.app** · Report: **elitecadet-report.vercel.app**

**Before recording:**
- Log in to the test student, mentor and academy accounts in three separate browser windows.
- Open VS Code on the repo.
- Close Slack and WhatsApp and turn off notifications.
- Show only what works on the live site. Anything marked *(not live yet)* below is described, not clicked.

---

## VIDEO 1 — What EliteCadet is and how it is built (≈4:30)

### Scene 1 · Introduction (0:00–0:20)
**[Camera on, face visible]**

"Hello, I'm Mani Kumar. With my teammates Gaurav, Ekta Kumari and Shalini Priya, I'm building **EliteCadet**, an online preparation platform for students preparing for the Services Selection Board, the SSB interview."

### Scene 2 · The problem (0:20–0:55)
**[Switch to the landing page, top section]**

"SSB is a five-day process: screening, psychology tests like TAT, WAT and SRT, a personal interview, GTO group tasks and a conference.

Today a student prepares for this across scattered places: YouTube, PDFs, WhatsApp groups and a coaching class. There's no single place to practise, get feedback and see whether they're improving. Academies track batches in spreadsheets, and mentors rebuild each student's history before every session.

EliteCadet brings that into one place, for three users: **students, mentors and academies**, plus a Super Admin who runs the platform."

### Scene 3 · Landing page (0:55–1:25)
**[Scroll slowly through the landing page]**

"This is the public landing page. It explains the preparation journey, the three roles, and how an academy can request a demo.

A student can sign up here. Mentors and other students join by invitation from their academy, so no one can give themselves a role they shouldn't have."

### Scene 4 · Frontend (1:25–2:15)
**[VS Code: open `app/`, then `components/`]**

"Technically, the frontend is **Next.js with the App Router, React and TypeScript**, styled with **Tailwind CSS and shadcn/ui**.

Each role has its own section: `app/student`, `app/mentor`, `app/academy` and `app/admin`. Public pages like login and signup live in `app/(public)`.

**[Open `components/ui/page-section.tsx`]**

All screens are built from one set of shared components, like this `PageSection`, so every role sees the same design. In our next update, the one you'll see in video 2's plans, each role gets at most five tabs and the home screen shows only today's next steps."

### Scene 5 · Backend and security (2:15–3:20)
**[VS Code: `lib/server/`, then `supabase/migrations/`]**

"The backend logic is in `lib/server`. There's one folder per area: users, academies, sessions, assessments, readiness, roadmap and more. Pages never talk to the database directly; they go through these services.

The data lives in **PostgreSQL on Supabase**. We have 44 database migrations defining students, mentors, academies, batches, sessions, assessments and progress.

**[Open `lib/server/permissions/rbac.ts`]**

Security is checked in two layers. First, before a page loads, the server checks the user's role. A student can't open a mentor page; they get a 'no access' screen. Second, the database has **row-level security**: a mentor in Academy A can't read a student from Academy B, even by changing the ID in the address bar.

**[Open `worker/src/`]**

AI feedback runs in a **separate worker**. The website puts a job in a queue, and the worker sends it to Anthropic's Claude model, checks the answer with safety rules, and saves it. The AI key never reaches the browser, and the AI is never allowed to say 'you will be selected'. It only gives preparation feedback."

### Scene 6 · Core workflow (3:20–4:15)
**[Browser: academy → mentor → student windows]**

"Here's the core loop. One note: inside the app the sidebar still shows our earlier working name, **SSB Path**. The product is **EliteCadet**, and the next update changes that label.

**[Academy window]** The academy admin creates a batch, adds students and invites a mentor with a link.

**[Mentor window]** The mentor sees only their own batches, schedules a video session and creates an assessment.

**[Student window]** The student sees today's steps on Home, takes a timed psychology test, joins the session, and sees their readiness and roadmap.

Everything the student does is saved, so the mentor and the academy see real progress, not numbers someone typed in."

### Scene 7 · Transition (4:15–4:30)
**[Back to the student Home screen]**

"That's what EliteCadet is and how it's built. In the next video I'll show exactly what is live today, what isn't yet, and what we learned from talking to an academy about price."

---

## VIDEO 2 — Current status, honest gaps and what's next (≈4:45)

### Scene 1 · Return to the app (0:00–0:15)
**[Live site open in the browser]**

"Welcome back. In this video: what works today on the live site, what doesn't yet, and what we're changing based on real feedback."

### Scene 2 · What works today (0:15–1:50)
**[Click through each feature as you say it]**

"Live on **elite-cadet-ssb.vercel.app** today:

1. **Sign up, login and role-based access.** Each role lands on its own workspace, and wrong-role pages are blocked by the server.
2. **Academy management:** batches, adding students, and inviting mentors.
3. **Mentor workspace:** their mentees, assessments and session scheduling.
4. **Timed psychology practice:** TAT, WAT and SRT, with the clock running like the real test.
5. **Readiness and roadmap:** the student sees which areas need work and a step-by-step plan.
6. **Video sessions** between mentor and batch.
7. **Resources and library** for study material.

**[Briefly show the report site]**

We've written **1,059 automated app tests, 466 database and security checks and 74 tests for the AI service**, and they all pass. These count tests, not users."

### Scene 3 · Honest gaps (1:50–3:10)
**[Show VS Code or the report's 'Next' section]**

"Now the gaps, honestly.

**First, no real students have used it yet.** Everything you've seen uses test accounts. Getting real usage is our most important next step.

**Second, AI feedback is built and tested, but not switched on** on the live site. It needs a paid AI account and a running worker. We'll turn it on for the first pilot batch, then check its quality with a mentor before students rely on it.

**Third, some features are built but not deployed yet:** lessons, the AI Mentor chat, Lecturette, GTO planning, Group Discussion, mentor review of AI feedback, and guardian consent for students under 18. They're in our code but not on the live site.

**Fourth, GTO and group tasks are physical.** Online we can only cover the planning and thinking part, and we say that clearly to students.

**Fifth, scale.** The platform runs on free and entry-level plans today. We haven't tested it with hundreds of students at once."

### Scene 4 · What we learned from an academy (3:10–4:05)
**[Show the pricing document or the mentor workspace]**

"On 15 November we met **Lt Col Ganesh Babu**, who runs his own SSB academy, and named a price: **₹8,000 per student for a 15-day online programme, with 40% to the mentor.**

He didn't agree, and his reasons changed our plan:
- A 40% share is too little for an experienced mentor who already charges about ₹15,500 a month. He suggested a **joining fee plus a per-candidate share** instead.
- Our idea of a final offline week would disrupt academies' own curriculum, so **we're dropping it** and staying online.
- Mentors entering data by hand won't work for 100 students, so **progress tracking must be automatic**. Most of it already is.
- Mentors need clarity on **who owns their tests and recordings**, so we're writing a mentor agreement."

### Scene 5 · Next priorities (4:05–4:30)
**[Student Home → Progress]**

"Our next priorities:
1. Deploy the features already built and switch on AI feedback for one pilot batch.
2. Get real students using it, and log every place they get stuck.
3. Go back to academies with a monthly price per academy, not only a revenue share.

We want fewer features that work reliably, not more."

### Scene 6 · Close (4:30–4:45)
**[Camera on, face visible]**

"EliteCadet aims to make SSB preparation structured, measurable and accessible to students outside the big coaching hubs. We know there's work left, and we're building it with real academies. Thank you for watching."

---

### Recording checklist
- [ ] Each video under 5:00. Trim pauses if needed.
- [ ] Never click a feature marked *(not live)*; only mention it.
- [ ] Don't show `.env` files, keys or the Supabase dashboard on screen.
- [ ] Upload as two Looms or unlisted videos and add the links to `00_README`.
