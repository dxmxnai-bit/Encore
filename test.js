import test from "node:test";
import assert from "node:assert/strict";
import { app } from "./server.js";
import { find, reduceWorkout } from "./public/model.js";
const sample = {
  id: "a",
  title: "Legs",
  start_time: "2026-03-01T10:00:00Z",
  end_time: "2026-03-01T10:35:00Z",
  exercises: [
    {
      title: "Squat",
      exercise_template_id: "q",
      sets: [{ type: "normal", weight_kg: 50 }],
    },
  ],
};
const a = reduceWorkout(sample);
test("duration and minimisation", () => {
  assert.equal(reduceWorkout({ ...sample, end_time: sample.start_time }), null);
  assert.equal(a.ms, 2100000);
  assert(!JSON.stringify(a).includes("weight"));
});
test("overruns remain in denominator", () => {
  const rows = [a, { ...a, ms: a.ms + 1000 }];
  const [g] = find(rows, 35, "q");
  assert.equal(g.all.length, 2);
  assert.equal(g.fits.length, 1);
  assert.equal(find(rows, 34, "q").length, 0);
  assert.equal(find(rows, 35, "z").length, 0);
});
test("separate set types", () =>
  assert.equal(
    find([a, { ...a, items: [{ ...a.items[0], types: ["warmup"] }] }], 35)
      .length,
    2,
  ));
test("OAuth, session isolation, history, logout", async (t) => {
  const origin = "http://localhost:3000";
  const svr = app(
    { HEVY_CLIENT_ID: "test", HEVY_CLIENT_SECRET: "fixture", ORIGIN: origin },
    async (url, o) => {
      if (url === "https://hevy.com/api/token") {
        assert.equal(o.body.get("code"), "example");
        return Response.json({ access_token: "mock" });
      }
      assert.equal(o.headers.Authorization, "Bearer mock");
      assert.equal(
        url,
        "https://api.hevyapp.com/v1/workouts?page=1&pageSize=10",
      );
      return Response.json({ page_count: 1, workouts: [sample] });
    },
  );
  await new Promise((r) => svr.listen(0, "127.0.0.1", r));
  t.after(() => svr.close());
  let cookie = "";
  const get = (p, method = "GET") =>
    fetch("http://127.0.0.1:" + svr.address().port + p, {
      method,
      headers: { cookie, origin },
      redirect: "manual",
    });
  const start = await get("/connect", "POST");
  const state = new URL((await start.json()).url).searchParams.get(
    "state",
  );
  cookie = start.headers.get("set-cookie").split(";")[0];
  assert.equal(
    (await get("/oauth/callback?state=bad")).headers.get("location"),
    "/?error=state",
  );
  const cb = "/oauth/callback?state=" + state + "&code=example";
  const r = await get(cb);
  assert.equal((await get(cb)).headers.get("location"), "/?error=state");
  assert.equal((await get("/history?page=1")).status, 401);
  cookie = r.headers.get("set-cookie").split(";")[0];
  assert.equal((await get("/history?page=31")).status, 400);
  assert.deepEqual((await (await get("/history?page=1")).json()).rows, [a]);
  await get("/logout", "POST");
  assert.equal((await get("/history?page=1")).status, 401);
});
