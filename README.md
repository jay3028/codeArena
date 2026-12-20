# CodeArena

A coding interview preparation platform: study patterns, browse company-wise
question lists, track your progress, and solve problems in a local online judge
that runs C++ and Python in a locked-down Docker container.

![CodeArena's patterns page](docs/screenshot.jpg)

It is meant to run on your own machine. It has simple user accounts, but it is
**not hardened enough to host publicly**.

## How to run

The commands are for Windows PowerShell.

### What you need

| Tool | Why |
| --- | --- |
| [Node.js](https://nodejs.org) 22 or newer | Runs the server and the judge worker |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/), running | The database, the queue and the code sandbox |
| [Git](https://git-scm.com) | Cloning, and downloading the question data |

### First-time setup

1. Get the code:

   ```powershell
   git clone https://github.com/jay3028/codeArena.git
   cd codeArena
   ```

2. Download the two sandbox images. `gcc:14` takes about 2 GB on disk and
   `python:3.13-slim` under 200 MB.

   ```powershell
   docker pull gcc:14
   docker pull python:3.13-slim
   ```

3. Create the settings file and install the packages:

   ```powershell
   Copy-Item .env.example .env
   npm install
   ```

4. Download the company and pattern lists:

   ```powershell
   npm run data:import
   ```

5. Start the database and Redis, then load the 100 problems:

   ```powershell
   npm run services:up
   npm run seed
   ```

### Start CodeArena

You need two terminals, both in the project folder. In the first, start the web
server:

```powershell
npm run dev
```

In the second, start the judge worker:

```powershell
npm run worker
```

Then open <http://127.0.0.1:4000>.

### Next time

Start Docker Desktop, run `npm run services:up`, then start the server and the
worker as above. Stop the server and the worker with `Ctrl+C`, and the database
and Redis with:

```powershell
npm run services:down
```

### After pulling new changes

```powershell
npm install
npm run db:migrate
npm run seed
```

Run these while the database is up. Then restart the worker, which does not
reload by itself.

### If something goes wrong

| What you see | What to do |
| --- | --- |
| "Question data is missing" | Run `npm run data:import`, then reload the page |
| No problems in the arena | Run `npm run services:up`, then `npm run seed` |
| Run or Submit keeps waiting | Start `npm run worker`, or restart it after an update |
| The judge cannot process submissions | Check that Docker Desktop is running and both sandbox images are downloaded |
| Port 4000 is already in use | Change `PORT` in `.env` and open that port instead |

PostgreSQL is published on port **5433**, so it does not clash with a native
install on 5432. On macOS or Linux, use `cp .env.example .env` in step 3; those
systems have not been tested.

## Features

- Four sections: Today, Learn, Practice and Progress
- A DSA Learning Lab: lessons with step-by-step visualizations, code in four
  languages, dry runs and quizzes
- Study tools: spaced revision, flashcards, pattern recognition practice, a
  prerequisite-aware plan, a knowledge map and a daily challenge
- Problems from public company lists, with search and filters by difficulty,
  topic and status; titles open on LeetCode
- 16 coding patterns, each with a short guide and example problems
- Company pages with time periods and frequency scores
- 16 topic categories, solved marks, bookmarks and a progress dashboard
- A coding workspace: an editor with syntax colouring, Run on the samples or your
  own input, and resizable panels
- 100 judged problems across the curriculum, with filters by topic, difficulty
  and status
- A local judge with five verdicts, a sandbox for every run, and a queue with a
  separate worker
- Hidden test data is never returned by the API

Built with Node.js, TypeScript, Express, PostgreSQL, Redis with BullMQ, and
Docker. The web pages are plain HTML, CSS and JavaScript modules with no build
step. Fonts come from Google Fonts.

## Learning Lab

Each lesson runs its algorithm on your input and keeps every state, so you can
play, pause and step both ways while the matching line of C++, Java, Python or
JavaScript is highlighted.

**Ready now:** Binary Search, Bubble Sort, Reverse a Linked List, Valid
Parentheses, Inorder Traversal, Breadth-First Search and Climbing Stairs. The 26
module curriculum lists the other topics as "Planned": they are not written yet.
There is no code playground for the lessons and no AI tutor yet.

```powershell
npm run lab:check
```

The check compares each visualization with an independently computed answer, and
compiles and runs every listing in all four languages on several inputs. It needs
Docker with `gcc:14`, `python:3.13-slim` and:

```powershell
docker pull eclipse-temurin:21-jdk-alpine
```

To add a lesson, write a file like the others in `public/js/lab/lessons/`, add
it to `public/js/lab/curriculum.js`, and give `scripts/lab-check.mjs` a random
input for it. Mark the code lines a step refers to with `//@label` or
`#@label`.

## Study tools

Everything here is worked out in the browser from what you have done there.

| Tool | How it works |
| --- | --- |
| Revision | Solved problems return after a day, and lessons two days after you finish the visualization or the quiz; you rate how well you remembered and the gap grows or resets (based on SM-2) |
| Flashcards | 45 cards on complexity, concepts and interviews, with up to 10 new ones a day |
| Pattern recognition | 32 short scenarios; name which of the 16 patterns fits |
| Plan | Your goal's modules and their prerequisites, in order. A module's score is its finished lessons and its practice: a problem you mark is 1 point, one the local judge accepts is 3, and 10 points are full practice |
| Knowledge map | The same prerequisites drawn as a graph |
| Daily challenge | One unsolved Easy or Medium problem that at least ten companies list |

```powershell
npm run study:check
```

The check tests the scheduling rules, the prerequisite graph and the content's
structure. The card answers, scenarios and prerequisite choices were written for
this project and have not been independently reviewed.

Not built yet: hint levels, mock interview, solution comparison, mistake
analysis, weekly contests and Blind 75 or NeetCode tracks.

## Question data

`npm run data:import` downloads two public repositories into `data/` and builds
`public/data/` from them. Add `-- --update` to download them again.

- [liquidslr/leetcode-company-wise-problems](https://github.com/liquidslr/leetcode-company-wise-problems):
  company question lists
- [Chanda-Abdul's coding patterns](https://github.com/Chanda-Abdul/Several-Coding-Patterns-for-Solving-Data-Structures-and-Algorithms-Problems-during-Interviews):
  the pattern list and example problems

Neither repository has a licence, so their data is **not committed here**. Only
titles, difficulties, topics, links and frequencies are kept, never problem
statements. The pattern guides are written for this project. This project is not
affiliated with LeetCode or any company named.

Notes on the data:

- Company lists show what someone reported, not what a company will ask.
- The dataset's acceptance rate column looks wrong, so it is not shown.
- Some links may be LeetCode premium problems.

Solved marks and bookmarks are stored in your browser only, even when signed in. Clearing site data
erases them.

## Hero image

The home page shows `public/images/hero-developer.jpg` (or `.png`, `.webp`). The
picture used for this project was generated with Canva's image generator. Until
a file is there, the page shows a labelled placeholder.

## How it works

```mermaid
flowchart LR
  B[Browser] -->|submit and poll| A[API]
  A -->|save as PENDING| P[(PostgreSQL)]
  A -->|queue the submission id| R[(Redis)]
  R --> W[Judge worker]
  W -->|read tests, write verdict| P
  W -->|compile and run| S[Docker sandbox]
```

1. The API checks the submission, saves it, queues its id and replies at once.
2. The worker takes the job, compiles the code if it is C++, and runs it once
   per test, each time in a new container. Test input goes in through stdin.
3. It stops at the first failing test and saves the verdict.
4. The page polls until the status is `DONE`.

Design choices:

- **The database is the source of truth.** A queue job holds only an id, so a
  lost job can be created again from the database.
- **The API never runs user code.** Only the worker talks to the sandbox.
- **Compiling is sandboxed too**, because the compiler processes untrusted input.

## Accounts

Submitting needs an account; browsing, the lessons and Run do not. Create one
under **Sign in**. Each user sees only their own submissions, with the code, under
their name in the menu.

- Passwords are stored as salted scrypt hashes.
- Signing in sets a JWT in an `HttpOnly`, `SameSite=Strict` cookie that lasts 7
  days. It is signed with `JWT_SECRET`, or with a random secret kept in
  `.jwt-secret`.
- Signing out removes the cookie. A copied token stays valid until it expires.
- There is no password reset, account deletion or email.
- Solved marks, bookmarks, lesson progress, flashcard reviews and the goal are saved
  to the account a moment after each change, so they follow you to other browsers.
  Progress made while signed out is added to the account when you sign in. If two
  browsers changed it, both are kept (something un-marked in one comes back if the
  other still has it). Progress left in the browser by another account is not added.
  Signed out, it stays in the browser only.
- Submissions made before accounts existed belong to no one and are not listed.

## API

The server answers only to `127.0.0.1`, `localhost` and `[::1]`; a request under any
other host name gets `403`.

| Endpoint | Returns |
| --- | --- |
| `GET /problems` | All problems with their limits |
| `GET /problems/:id` | One problem with its statement and sample tests only |
| `POST /auth/register` | Creates an account and signs in (`201`) |
| `POST /auth/login` | Signs in |
| `POST /auth/logout` | Signs out (`204`) |
| `GET /auth/me` | The signed-in `user`, or `null` |
| `POST /submissions` | `202` and the new submission's `id`; sign-in needed |
| `GET /submissions` | Your latest 50 submissions; sign-in needed |
| `GET /submissions/stats` | Your finished submissions totalled by problem; sign-in needed |
| `GET /submissions/activity` | When your finished submissions were judged, and their verdicts, for the last 90 days; sign-in needed |
| `GET /submissions/:id` | Your submission: code, status, verdict, runtime, failing test number and message |
| `POST /runs` | `202` and the new run's `id` |
| `GET /runs/:id` | Status, then the compile error or what each input printed |

`/auth/register` and `/auth/login` take JSON with `username` and `password`.
A submission is JSON with `problem_id`, `language` (`cpp` or `python`) and `code`
(at most 64 KB). From PowerShell, keep the sign-in cookie in a session:

```powershell
$body = @{ username = "demo_user"; password = "demo-password-123" } | ConvertTo-Json
```

```powershell
Invoke-RestMethod http://127.0.0.1:4000/auth/register -Method Post -ContentType 'application/json' -Body $body -SessionVariable me
```

```powershell
Invoke-RestMethod http://127.0.0.1:4000/submissions -Method Post -ContentType 'application/json' -WebSession $me -Body '{"problem_id":1,"language":"python","code":"a,b=map(int,input().split())\nprint(a+b)"}'
```

```powershell
Invoke-RestMethod http://127.0.0.1:4000/submissions -WebSession $me
```

## Run

`POST /runs` takes `problem_id`, `language`, `code` and `inputs` (1 to 5 texts, 64 KB
together). The code runs in the same sandbox, with the problem's limits, on those
inputs only, and what it prints is returned: up to 16 KB each of output and error
output. This is safe only because hidden tests are never involved; a run reads
nothing but the limits from the database. Runs have their own queue, are not
saved to the database, and are forgotten ten minutes after they end.

| Setting | Default | When exceeded |
| --- | --- | --- |
| `RUN_RATE_PER_MINUTE` | 30 per client address | `429` |
| `MAX_PENDING_RUNS` | 20 unfinished runs | `503` |

**After updating, restart `npm run worker`.** It does not reload by itself, and a
worker started before Run existed leaves runs waiting.

## Verdicts

Checks are applied in this order, so that partial output from a killed or crashed
program is not reported as a wrong answer:

| Condition | Verdict |
| --- | --- |
| C++ does not compile | Compilation Error, with the compiler message |
| Over the time limit | Time Limit Exceeded |
| Over the memory or output limit, or a non-zero exit | Runtime Error |
| Output differs | Wrong Answer |
| Every test passes | Accepted |

- There is no separate Memory Limit Exceeded verdict. It is a Runtime Error with
  the message "Memory limit exceeded".
- Python has no compile step, so a Python syntax error is a Runtime Error.
- Output comparison ignores CRLF line endings, trailing spaces and trailing blank
  lines.
- A program's own error output is never returned, because it could print hidden
  test input there.

## Sandbox

Every compile and every run gets a new container, removed afterwards:

| Protection | Setting |
| --- | --- |
| Network | none |
| Filesystem | read-only, except a small temporary `/tmp` |
| User | unprivileged, all capabilities dropped, no new privileges |
| CPU and processes | 1 CPU, at most 64 processes |
| Memory and time | per problem (default 256 MB and 2 s) |
| Output | 1 MB per run |

The compile step has its own limits (20 s, 512 MB) and can also write to the
folder that receives the binary.

Run time comes from Docker's start and finish timestamps, so it includes
container overhead (150 to 190 ms measured). A program is therefore timed out
only when it passes its limit by more than 500 ms: one slightly over its limit can
still pass, and an accepted `runtime_ms` can be a little above the limit.

## Queue, limits and recovery

The worker judges two submissions at a time; set `WORKER_CONCURRENCY` to change
that. `status` goes from `PENDING` to `RUNNING` to `DONE`.

- Every 15 seconds the worker queues again any unfinished submission that has no
  job, for example after Redis was down.
- A job whose worker was killed is picked up again after about a minute.
- A worker removes containers and temporary folders left by a killed one once
  they are more than 5 minutes old.
- If the judge itself fails on a submission 5 times, it becomes `FAILED`, with no
  verdict. Failures while Docker or a sandbox image is unavailable do not count.

| Setting | Default | When exceeded |
| --- | --- | --- |
| `SUBMIT_RATE_PER_MINUTE` | 30 per user | `429` |
| `AUTH_RATE_PER_MINUTE` | 10 sign-ins and sign-ups per client address | `429` |
| `MAX_PENDING_SUBMISSIONS` | 500 unfinished submissions | `503` |

Rate limits are held in the API process, so they reset on restart. On a local
machine everyone shares one client address.

## Testing

| Command | What it checks | Needs |
| --- | --- | --- |
| `npm run typecheck` | Types | nothing |
| `npm run study:check` | Study tool rules and content | nothing |
| `npm run analytics:check` | How weak and strong topics are scored | nothing |
| `npm run progress:check` | How progress from two browsers is combined | nothing |
| `npm run workspace:check` | The editor's key handling and bracket matching | nothing |
| `npm run problems:check` | Problem solutions against their samples and brute force | nothing |
| `npm run lab:check` | Lesson visualizations and code listings | Docker |
| `npm run sandbox:check` | Each sandbox limit holds | Docker |
| `npm run judge:check` | Verdicts for correct and bad programs | Docker, seeded database |
| `npm run e2e:check` | API, queue, worker and recovery | Docker, seeded database, your own worker stopped |

`e2e:check` also sends hostile programs through the whole system: fork bombs,
endless loop and sleep, memory bomb, network connection, file writes, killing or
freezing the parent process, output flood and compile bomb. None is accepted, and
a normal submission still passes afterwards.

GitHub Actions (`.github/workflows/check.yml`) runs `typecheck`, `study:check`,
`workspace:check`, `problems:check` and `lab:check` on each push and pull
request. The comparisons with the imported
question data are skipped there, because that data is not in git.

Measured on one Windows 11 development machine with Docker Desktop, concurrency 2:

| Measurement | Result |
| --- | --- |
| Submit to verdict, one test run (crash, compile error) | about 1.1 s |
| Submit to verdict, infinite loop (2 s limit) | about 5.3 s |
| Submit to verdict, correct solution with 7 tests | 8 to 9 s |
| 25 submissions at once, 7 tests each | all taken in under 0.1 s, judged in 110 s |

Most of that time is creating and removing a container for every test.

## Pages

| Address | Page |
| --- | --- |
| `#/` | Home: where to start and where you stopped |
| `#/study`, `#/study/revise` | Today and revision |
| `#/learn`, `#/learn/<lesson>` | Learning Lab and lessons |
| `#/study/plan`, `#/study/map` | Your plan, as a list or a map |
| `#/patterns`, `#/study/flashcards` | Pattern guides and flashcards |
| `#/practice`, `#/study/patterns` | Practice, including pattern recognition |
| `#/arena` | The local judge |
| `#/problems`, `#/category/<name>` | Problem lists |
| `#/companies`, `#/company/<name>` | Company question lists |
| `#/dashboard` | Your progress |
| `#/analytics` | Weak and strong topics, and what to work on next |

Old `#/roadmaps` addresses lead to the plan or the company page.

## Known limits

- Containers share the host kernel. This has not had an independent security
  audit; a public deployment would need a stronger boundary such as gVisor or a
  microVM, plus authentication.
- Developed and tested on Windows 11. It has not been tested on Linux or macOS.
- Judging is slow for problems with many tests.
- Answers are compared as text, so problems with several valid answers are not
  supported.
- The editor is small and written for this project: no autocomplete, and it
  colours neither block comments nor multi-line strings correctly.
- Progress is not synced between browsers or devices; only submissions are saved
  to the account.
- Companies are shown with letter badges, not their logos.

## Problems

There are 100. The first five, with typed-out tests, are in `src/seed-data.ts`. The
rest are in `src/problems/`: each has a statement written for this project,
hand-written samples and a reference solution that produces the expected outputs
of the hidden tests when seeding. After editing, run `npm run problems:check`, which
holds each solution to its samples and most to a brute-force solution on random
inputs, and add the problem to `public/js/study/judged.js`. Then run
`npm run seed` again: problems are matched by title and their tests replaced.
Renaming or removing a problem there does not delete the old database row.

The file includes the hidden tests, so anyone who can read this repository can
read them. That is acceptable for a demo, not for a real contest.

## Schema changes

`db/schema.sql` runs only when the database volume is first created. Changes for
an existing database are in `db/migrations`. Apply them with:

```powershell
npm run db:migrate
```

To start again from nothing instead, recreate the volume. **This deletes all
local data.**

```powershell
docker compose down -v
```
