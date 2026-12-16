import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import handler from "../api/trip.mjs";
const uid = () => crypto.randomUUID();
test("server checks passwords, roles, revisions, revocation and retries", async (ctx) => {
  const dir = mkdtempSync(tmpdir() + "/tt-");
  delete process.env.DATABASE_URL;
  delete process.env.VERCEL;
  process.env.DATA_DIR = dir;
  ctx.after(() => rmSync(dir, { recursive: true, force: true }));
  const key = (process.env.CREATE_KEY = uid()),
    pass = uid(),
    id = uid();
  async function send(body, cookie = "", expected = 200) {
    const req = {
      headers: {
        cookie,
        "x-triptogether": "1",
        "content-type": "application/json",
      },
      method: "POST",
      body: { id, ...body },
      socket: {},
    };
    const res = {
      statusCode: 200,
      setHeader(k, v) {
        if (k === "Set-Cookie") this.cookie = v.split(";")[0];
      },
      end(s) {
        this.data = JSON.parse(s);
      },
    };
    await handler(req, res);
    assert.equal(res.statusCode, expected);
    return { ...res.data, cookie: res.cookie };
  }
  const trip = {
    id,
    place: "",
    title: "Test",
    people: [{ id: uid(), name: "A" }],
    lines: [],
    start: "2027-01-01",
    end: "2027-01-02",
    base: "USD",
  };
  const own = await send({ op: "create", trip, key, pass });
  await send(
    { op: "join", name: "A", invite: own.viewer, pass: "wrong" },
    "",
    403,
  );
  const viewer = await send({
    op: "join",
    name: "V",
    invite: own.viewer,
    pass,
  });
  assert.ok(!viewer.member && !viewer.recovery);
  const member = await send({
    op: "join",
    name: "B",
    invite: own.member,
    pass,
  });
  const write = {
    op: "put",
    request: uid(),
    line: { kind: "task", title: "Test", date: trip.start, id: uid() },
  };
  await send(write, viewer.cookie, 403);
  await send({ op: "rotate", pass }, member.cookie, 403);
  await send(write, member.cookie);
  assert.equal((await send(write, member.cookie)).trip.lines.length, 1);
  await send({ ...write, request: uid() }, member.cookie, 409);
  await send({ op: "revoke", who: member.who }, own.cookie);
  await send({ op: "read" }, member.cookie, 401);
  await send({ op: "recover", code: member.recovery }, "", 403);
  await send({ op: "read", id: uid() }, own.cookie, 404);
  const restored = await send({ op: "recover", code: own.recovery });
  await send({ op: "read" }, own.cookie, 401);
  await send({ op: "rotate", pass: uid() }, restored.cookie);
  await send({ op: "read" }, viewer.cookie, 401);
});
