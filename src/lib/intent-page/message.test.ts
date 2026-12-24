import { expect, it } from "vitest";

import { readMessage } from "./message";

it.each([
  ["Evidence gathered", "MESSAGE", "Evidence gathered"],
  ['{"method":"GET","path":"/v1/a?b=c","body":""}', "GET", "GET /v1/a"],
  ['{"status":201,"body":"{\\"id\\":1}"}', "RESULT", "Returned 201"],
  [
    '{"method":"tools/call","params":{"name":"issues","arguments":{}}}',
    "tools/call",
    "Called issues",
  ],
  ['{"method":"tools/call","status":"success"}', "RESULT", "Returned success"],
  ['{"action":"approve","note":""}', "MESSAGE", "action: approve"],
  ["[1,2]", "MESSAGE", "[1,2]"],
])("reads %s", (message, method, description) => {
  expect(readMessage(message)).toMatchObject({ method, description });
});

it("opens up JSON that is packed inside a string", () => {
  expect(JSON.parse(readMessage('{"status":200,"body":"{\\"id\\":1}"}').json)).toEqual({
    status: 200,
    body: { id: 1 },
  });
});
