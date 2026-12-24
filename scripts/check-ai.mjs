import assert from "node:assert/strict";

for (const profileId of ["dyslexia", "adhd", "autism"]) {
  const response = await fetch("http://127.0.0.1:8787/api/adapt", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      profileId,
      text: "Matemática\n1. Uma caixa tem 12 lápis. Foram acrescentados 5 lápis. Quantos lápis há agora?",
      confirmedNoPersonalData: true,
    }),
    signal: AbortSignal.timeout(55000),
  });
  const data = await response.json();
  assert.equal(
    response.status,
    200,
    profileId + " HTTP " + response.status + " " + data.error?.code,
  );
  assert.equal(data.profile.id, profileId);
  assert.equal(data.activity.questions.length, 1);
  const text =
    JSON.stringify(data.activity.questions) +
    JSON.stringify(data.activity.passage) +
    JSON.stringify(data.activity.instructions);
  assert.match(text, /\b12\b/);
  assert.match(text, /\b5\b/);
  assert.doesNotMatch(text, /\b17\b/);
  console.log(profileId, "OK");
}
