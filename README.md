# CodeArena

An online judge that runs submitted C++ and Python code in a Docker sandbox.
Currently at **Phase 7** (web page): you can submit code to the API, a separate
worker judges it in the sandbox, and you poll for the verdict. It has a web page
but no user accounts, and it is meant to run on your own machine only.

## Run locally

Needs Node.js 22 or newer and Docker Desktop (running). Download the two sandbox
images first (see [Sandbox](#sandbox)).

```powershell
Copy-Item .env.example .env
npm install
npm run services:up
npm run seed
npm run dev
```

Then start the worker in a second terminal. Without it, submissions stay
`PENDING`.

```powershell
npm run worker
```

Open `http://127.0.0.1:4000` in a browser to pick a problem, write C++ or
Python, submit it and see the verdict. The page is plain HTML, CSS and
JavaScript in `public/`, with no build step. The editor has line numbers and
auto-indent but no syntax highlighting.

The API is on the same address:

| Endpoint | Returns |
| --- | --- |
| `GET /problems` | All problems with their limits |
| `GET /problems/:id` | One problem with its statement and sample tests only |
| `POST /submissions` | `202` and the new submission's `id` |
| `GET /submissions/:id` | Status, verdict, runtime, failing test number and message |

A submission is JSON with `problem_id`, `language` (`cpp` or `python`) and `code`
(at most 64 KB):

```powershell
Invoke-RestMethod http://127.0.0.1:4000/submissions -Method Post -ContentType 'application/json' -Body '{"problem_id":1,"language":"python","code":"a,b=map(int,input().split())
print(a+b)"}'
```

```powershell
Invoke-RestMethod http://127.0.0.1:4000/submissions/1
```

PostgreSQL is published on port **5433**, so it does not clash with a native
install on 5432.

## Problems

Problems and their tests live in `src/seed-data.ts`. After editing it, run
`npm run seed` again: problems are matched by title and their tests replaced.
Renaming or removing a problem there does not delete the old database row.

The file includes the hidden tests, so anyone who can read this repository can
read them. That is acceptable for a demo, not for a real contest.

## Sandbox

The sandbox needs two images, downloaded once. `gcc:14` takes about 2 GB on disk
and `python:3.13-slim` under 200 MB:

```powershell
docker pull gcc:14
```

```powershell
docker pull python:3.13-slim
```

```powershell
npm run sandbox:demo
```

```powershell
npm run sandbox:check
```

The demo runs one hardcoded program. The check runs deliberately bad programs
and confirms the limits hold.

The compile step and every run each get a new container with no network, an
unprivileged user, no capabilities, one CPU, at most 64 processes, and memory,
time, file-size and output limits. The filesystem is read-only: a run can write
only to a small `/tmp` that is destroyed with the container, and the compile step
also to the folder that receives the binary.

Known limits: containers share the host kernel, so this is for local use only.
Run time is taken from Docker's start and finish timestamps, so it includes
container overhead (150 to 190 ms measured). A program is therefore timed out
only when it passes its limit by more than 500 ms, which means one that runs
slightly over its limit can still pass. An accepted `runtime_ms` can be a little
above the limit.

Ctrl+C on the worker was tested on Windows. The protection for Linux and macOS
has not been tested.

## Judging

With the database running and seeded, judge a file against a problem id:

```powershell
npm run judge -- 1 solution.py
```

```powershell
npm run judge:check
```

The check judges correct and deliberately bad programs and confirms each
verdict.

Tests run in order and stop at the first failure. Checks are applied in this
order:

| Condition | Verdict |
| --- | --- |
| C++ does not compile | Compilation Error, with the compiler message |
| Over the time limit | Time Limit Exceeded |
| Over the memory or output limit, or a non-zero exit | Runtime Error |
| Output differs | Wrong Answer |
| Every test passes | Accepted |

There is no separate Memory Limit Exceeded verdict: it is a Runtime Error with
the message "Memory limit exceeded". Python has no compile step, so a Python
syntax error is a Runtime Error. Output comparison ignores CRLF line endings,
trailing spaces and trailing blank lines. A program's own error output is never
returned, because it could print hidden test input there.

## Queue and worker

The worker judges two submissions at a time; set `WORKER_CONCURRENCY` to change
that. `status` goes from `PENDING` to `RUNNING` to `DONE`. If the judge itself fails
on a submission 5 times, it becomes `FAILED`, with no verdict. Failures while
Docker or a sandbox image is unavailable are not counted.

Every 15 seconds the worker queues again any unfinished submission that has no
job. That covers Redis being down at submit time and jobs that failed for
infrastructure reasons, such as Docker being stopped. A job whose worker was
killed is picked up again by the queue after about a minute.

```powershell
npm run e2e:check
```

Stop your own worker before running this check. It starts its own API and worker.

Measured on one Windows 11 development machine with Docker Desktop, concurrency 2:

| Measurement | Result |
| --- | --- |
| Submit to verdict, one test run (crash, compile error) | about 1.1 s |
| Submit to verdict, infinite loop (2 s limit) | about 4.7 s |
| Submit to verdict, correct solution with 7 tests | 6 to 8 s |
| 25 submissions at once, 7 tests each | accepted in 69 ms, all judged in 102 s |

Most of that time is creating and removing a container for every test.

## Limits and cleanup

| Setting | Default | When exceeded |
| --- | --- | --- |
| `SUBMIT_RATE_PER_MINUTE` | 30 per client address | `429` |
| `MAX_PENDING_SUBMISSIONS` | 500 unfinished submissions | `503` |

The rate limit is held in the API process, so it resets on restart. Without user
accounts it counts by network address, which on a local machine means everyone
shares one limit.

A killed worker can leave a container and a temporary folder behind. A running
worker removes those once they are more than 5 minutes old.

## Tested against

`npm run e2e:check` sends these through the API, queue and worker: fork bombs in
C++ and Python, infinite loop, endless sleep, memory bomb, network connection,
file writes, a program that kills or freezes its parent process, output flood and
compile bomb. None is accepted, a normal submission still passes afterwards, and
no containers or folders are left.

This is not a security audit. A public deployment needs a stronger boundary such
as gVisor or a microVM, plus authentication.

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
