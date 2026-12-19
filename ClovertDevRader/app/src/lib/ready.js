// The "Ready" rule for a video, in one place (mirrored on the dev server in scripts/lib/records-api.mjs
// and in scripts/validate.mjs). A video is READY when:
//   1. its topic has reached the level the video requires (level_current >= level_required), and
//   2. all five readiness checks pass (TP-03), and
//   3. no open critical gap blocks its topic or the video (BR-04).
// Exception (ARCHITECTURE §2.2, TP-04): a video framed as an investigation ("learning in public") may go out
// before the level is reached, and may skip "verify the result"; it must still pass the other four checks.
export const READY_CHECKS = [['problem', 'Explain the problem'], ['concepts', 'Explain the concepts accurately'], ['demo', 'Demonstrate it'], ['verified', 'Verify the result'], ['limits', 'Name the limitations']];
export const STAGES = [
  ['idea', 'Idea', 'Pick the topic, hook and series; the brief lives in the Idea bank.'],
  ['scripting', 'Script', 'Write the outline or script; for a Short, the 3-second hook and the beats.'],
  ['recording', 'Record', 'Record screen and voice following the shot list.'],
  ['editing', 'Edit', 'Cut, captions, thumbnail; then work through the readiness checks.'],
  ['ready', 'Ready', 'Every condition below is met: it can be published or scheduled.'],
  ['published', 'Published', 'Out, with its date and link; listed in the Published archive.'],
];

export const isInvestigation = (v) => /investigation/i.test(v?.framing ?? '');

export function readiness(v, topic, gaps = []) {
  const inv = isInvestigation(v);
  const level = topic?.level_current ?? 0;
  const conds = [
    { key: 'level', text: `Topic at level ${v.level_required} or above (now ${level ? `L${level}` : 'no level yet'})`, ok: level >= (v.level_required ?? 0), waived: inv },
    ...READY_CHECKS.map(([k, text]) => ({ key: k, text, ok: v.readiness_checks?.[k] === true, waived: inv && k === 'verified' })),
  ];
  const blocking = gaps.filter((g) => g.status === 'open' && g.severity === 'critical' && [v.topic, v.slug].includes(g.source));
  conds.push({ key: 'gaps', text: blocking.length ? `No open critical gap (${blocking.length} open)` : 'No open critical gap', ok: !blocking.length, waived: false, gaps: blocking });
  const unmet = conds.filter((c) => !c.ok && !c.waived);
  return { ready: unmet.length === 0, unmet, conds, investigation: inv, blocking };
}
