import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { reduceWorkout } from "./public/model.js";
const files = new Map(
  ["index.html", "app.js", "style.css", "model.js", "icon.svg"].map((name) => [
    "/" + name,
    readFileSync(new URL("./public/" + name, import.meta.url)),
  ]),
);
const random = () => randomBytes(32).toString("hex");
export function app(env = process.env, request = fetch) {
  const origin = env.ORIGIN || env.RENDER_EXTERNAL_URL || "http://localhost:3000";
  const secure = origin.startsWith("https://");
  if (
    new URL(origin).origin !== origin ||
    (!secure && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))
  )
    throw Error("Invalid ORIGIN");
  const { HEVY_CLIENT_ID: client_id, HEVY_CLIENT_SECRET: client_secret } = env;
  const ready = !!(
    client_id &&
    client_secret &&
    (!secure || (env.OPERATOR && env.CONTACT))
  );
  const sessions = new Map();
  const callback = origin + "/oauth/callback";
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", req.url.startsWith("/oauth/") ? "no-referrer" : "same-origin");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'",
    );
    function send(status, data) {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    }
    function go(url) {
      res.writeHead(303, { Location: url });
      res.end();
    }
    function cookie(id, ttl) {
      res.setHeader(
        "Set-Cookie",
        "encore=" +
          id +
          "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
          ttl +
          (secure ? "; Secure" : ""),
      );
    }
    try {
      const { pathname: path, searchParams: q } = new URL(req.url, origin);
      const sid = req.headers.cookie?.match(
        /(?:^|; *)encore=([a-f0-9]{64})(?:;|$)/,
      )?.[1];
      let s = sessions.get(sid);
      if (s?.until <= Date.now()) {
        sessions.delete(sid);
        s = null;
      }
      if (req.method === "POST" && req.headers.origin !== origin)
        return send(403, {});
      if (req.method === "POST" && path === "/logout") {
        sessions.delete(sid);
        cookie("", 0);
        return send(200, {});
      }
      if (req.method === "POST" && path === "/connect") {
        if (!ready || sessions.size >= 2000) return send(503, {});
        sessions.delete(sid);
        const id = random(),
          state = random();
        sessions.set(id, { state, until: Date.now() + 600000 });
        cookie(id, 600);
        return send(200, {url: "https://hevy.com/oauth/authorize?" +
            new URLSearchParams({ client_id, redirect_uri: callback, state })});
      }
      if (req.method !== "GET") return send(405, {});
      if (path === "/oauth/callback") {
        if (!s?.state || q.get("state") !== s.state) return go("/?error=state");
        sessions.delete(sid);
        cookie("", 0);
        if (!q.get("code")) return go("/?error=cancel");
        const r = await request("https://hevy.com/api/token", {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(12000),
          body: new URLSearchParams({
            client_id,
            client_secret,
            grant_type: "authorization_code",
            code: q.get("code"),
          }),
        });
        if (!r.ok) return go("/?error=token");
        const t = await r.json();
        if (!t.access_token) return go("/?error=token");
        const id = random(),
          ttl = Math.min(1800, Number(t.expires_in) || 1800);
        sessions.set(id, {
          token: t.access_token,
          until: Date.now() + ttl * 1000,
        });
        cookie(id, ttl);
        return go("/");
      }
      if (path === "/status")
        return send(200, {
          ready,
          connected: !!s?.token,
          until: s?.token ? s.until : 0,
          operator: env.OPERATOR,
          contact: env.CONTACT,
        });
      if (path === "/history") {
        if (!s?.token) return send(401, {});
        const page = Number(q.get("page"));
        if (!Number.isInteger(page) || page < 1 || page > 30)
          return send(400, {});
        if (s.busy || s.next > Date.now()) return send(429, {});
        s.busy = true;
        try {
          const r = await request(
            "https://api.hevyapp.com/v1/workouts?page=" + page + "&pageSize=10",
            {
              headers: { Authorization: "Bearer " + s.token },
              redirect: "error",
              signal: AbortSignal.timeout(15000),
            },
          );
          if (!r.ok) {
            if ([401, 403].includes(r.status)) sessions.delete(sid);
            if (r.status === 429) s.next = Date.now() + 60000;
            return send(r.status, {});
          }
          const data = await r.json();
          if (!sessions.has(sid)) return send(401, {});
          return send(200, {
            pages: data.page_count,
            rows: data.workouts.map(reduceWorkout).filter(Boolean),
          });
        } finally {
          s.busy = false;
        }
      }
      const name = path === "/" ? "/index.html" : path;
      if (!files.has(name)) return send(404, {});
      res.setHeader(
        "Content-Type",
        {
          html: "text/html",
          js: "text/javascript",
          css: "text/css",
          svg: "image/svg+xml",
        }[name.split(".").pop()] + "; charset=utf-8",
      );
      res.end(files.get(name));
    } catch {
      if (req.url.startsWith("/oauth/callback")) return go("/?error=token");
      send(502, {});
    }
  });
  const timer = setInterval(() => {
    for (const [id, s] of sessions)
      if (s.until <= Date.now()) sessions.delete(id);
  }, 15000);
  timer.unref();
  server.on("close", () => clearInterval(timer));
  return server;
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const port = Number(process.env.PORT || 3000);
  app().listen(
    port,
    (process.env.ORIGIN || process.env.RENDER_EXTERNAL_URL)?.startsWith("https://") ? "0.0.0.0" : "127.0.0.1",
    () =>
      console.log(
        "Encore · " + ((process.env.ORIGIN || process.env.RENDER_EXTERNAL_URL) || "http://localhost:3000"),
      ),
  );
}
