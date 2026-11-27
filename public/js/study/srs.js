// Spaced repetition, after the SM-2 method: an item you remember comes back
// after a longer gap each time; one you forget comes back today.
// No page code here: the check script uses it too.

export const GRADES = [
  ["again", "Forgot"],
  ["hard", "Hard"],
  ["good", "Good"],
  ["easy", "Easy"],
];

/** Days since 1970 in this computer's time zone. */
export const dayNumber = (time = Date.now()) =>
  Math.floor((time - new Date(time).getTimezoneOffset() * 60_000) / 86_400_000);

export const fresh = (due) => ({ reps: 0, interval: 0, ease: 2.5, due, lapses: 0 });

export function review(card, grade, today) {
  let { reps, interval, ease, lapses } = card;
  if (grade === "again") {
    reps = 0;
    interval = 0;
    ease -= 0.2;
    lapses++;
  } else {
    if (grade === "hard") {
      interval = interval ? Math.max(interval + 1, Math.round(interval * 1.2)) : 1;
      ease -= 0.15;
    } else if (grade === "good") {
      interval = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(interval * ease);
    } else {
      interval = reps === 0 ? 4 : Math.round(Math.max(interval, 1) * ease * 1.3);
      ease += 0.15;
    }
    reps++;
  }
  interval = Math.min(interval, 365);
  return { reps, interval, ease: Math.round(Math.max(1.3, ease) * 100) / 100, due: today + interval, lapses };
}

export const gapText = (days) =>
  days === 0 ? "today" : days === 1 ? "1 day" : days < 60 ? `${days} days` : `${Math.round(days / 30)} months`;
