import assert from "node:assert/strict";
import { it } from "node:test";
import { processEach } from "./process-each";

it("continúa en orden después de un fallo y lo informa", async () => {
  const done: string[] = [];
  const failure = new Error("rechazado");
  const failures = await processEach(["a", "b", "c"], async (item) => {
    if (item === "b") throw failure;
    done.push(item);
  });
  assert.deepEqual(done, ["a", "c"]);
  assert.deepEqual(failures, [failure]);
});
