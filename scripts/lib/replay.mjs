// Logic of agent/replay.mjs, tested in test/scripts/replay.test.mjs.
import { apply } from "../../src/core/apply.ts";

// Plays until the rules refuse something. `lines`: one for each command, with the events it caused
export function playReplay(rules, { from, commands }) {
  let state = from;
  const lines = [];
  for (const [index, command] of commands.entries()) {
    const { type, ...values } = command;
    const said = `${index + 1}. ${type} ${JSON.stringify(values)}`;
    const result = apply(rules, state, command);
    if (!result.ok) return { state, lines, refused: `${said}: ${result.reason}` };
    lines.push(`${said}: ${result.events.map((event) => event.type).join(", ")}`);
    state = result.state;
  }
  return { state, lines, refused: null };
}

// Path and both values of the first place where two states differ, null if they are the same
export function firstDifference(expected, actual, path = "state") {
  if (Object.is(expected, actual)) return null;
  const both = [expected, actual];
  if (both.every((value) => typeof value === "object" && value !== null)) {
    for (const key of new Set(both.flatMap(Object.keys))) {
      const found = firstDifference(expected[key], actual[key], `${path}.${key}`);
      if (found) return found;
    }
    return null;
  }
  return `${path}: saved ${JSON.stringify(expected)}, replayed ${JSON.stringify(actual)}`;
}
