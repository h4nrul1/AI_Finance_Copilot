import { afterEach, describe, expect, it, vi } from "vitest";
import { demoState } from "@/lib/data/seed";
import {
  detectIntent,
  extractAmount,
  extractDate,
  HISTORY_RESULT_TURNS,
  historyToMessages,
  leadWithVerdict,
  mockCopilot,
  runOpenAICopilot,
  sanitizeHistory
} from "@/lib/ai/copilot";
import { historyForRequest } from "@/lib/ai/chat-history";
import { DEFAULT_OPENAI_MODEL, openAIModel } from "@/lib/ai/model";
import { buildToolDefinitions, executeTool, type CopilotDetail } from "@/lib/ai/tool-registry";
import * as financeTools from "@/lib/finance/tools";

function scenarioOf(detail: CopilotDetail | undefined) {
  if (detail?.kind !== "scenario") throw new Error(`expected a scenario detail, got ${detail?.kind}`);
  return detail.scenario;
}

describe("tool registry", () => {
  it("returns scenario validation messages to the model as tool errors", () => {
    const spy = vi.spyOn(financeTools, "compareScenarioToBaseline").mockImplementationOnce(() => {
      throw new financeTools.ScenarioInputError("No recurring expense matches the selected bill.");
    });
    try {
      const execution = executeTool(demoState, "simulate_recurring_expense_change", { expense_name: "Rent", amount_delta: 100, start_date: "2026-10-01" });
      expect(execution.ok).toBe(false);
      expect(execution.output).toEqual({ error: "No recurring expense matches the selected bill." });
    } finally {
      spy.mockRestore();
    }
  });

  it("exposes the student's real income and expense names as enums", () => {
    const tools = buildToolDefinitions(demoState);
    const incomeTool = tools.find((tool) => tool.function.name === "simulate_income_loss");
    const params = incomeTool?.function.parameters as { properties: { income_name: { enum: string[] } } };

    expect(params.properties.income_name.enum).toEqual(["Part-time campus job"]);
  });

  it("returns a verdict and summary for purchase checks", () => {
    const execution = executeTool(demoState, "check_purchase", { name: "Trip", amount: 500, date: "2026-11-12" });

    expect(execution.ok).toBe(true);
    expect(scenarioOf(execution.detail).withChange.endingCash).toBe(3115);
    expect(scenarioOf(execution.detail).verdict.level).toBe("comfortable");
  });

  it("returns a card for every successful tool, not just scenarios", () => {
    expect(executeTool(demoState, "get_semester_snapshot", {}).detail?.kind).toBe("snapshot");
    expect(executeTool(demoState, "get_spending_by_category", {}).detail?.kind).toBe("spending");
    expect(executeTool(demoState, "find_max_affordable", { date: "2026-11-28" }).detail?.kind).toBe("max-affordable");
  });

  it("rejects dates outside the semester so the model can correct itself", () => {
    const execution = executeTool(demoState, "check_purchase", { name: "Trip", amount: 500, date: "2027-03-01" });

    expect(execution.ok).toBe(false);
    expect(execution.output).toEqual({ error: expect.stringContaining("between 2026-09-29 and 2026-12-16") });
  });

  it("rejects missing amounts and unknown names", () => {
    expect(executeTool(demoState, "check_purchase", { name: "Trip", date: "2026-11-12" }).ok).toBe(false);
    expect(executeTool(demoState, "simulate_income_loss", { income_name: "Lottery", stop_date: "2026-10-01" }).ok).toBe(false);
    expect(executeTool(demoState, "drop_tables", {}).ok).toBe(false);
  });
});

describe("offline copilot routing", () => {
  it.each([
    ["Can I afford a $500 trip in November?", "check_purchase"],
    ["How much can I safely spend each week?", "get_semester_snapshot"],
    ["Where am I spending the most money?", "get_spending_by_category"],
    ["What happens if I stop working in October?", "simulate_income_loss"],
    ["What if rent goes up $100?", "simulate_recurring_expense_change"],
    ["What happens if I invest $300?", "simulate_investment"],
    ["How much can I spend on a laptop in November?", "find_max_affordable"],
    ["How much can I spend without putting my budget tight", "find_max_affordable"]
  ])("routes %j to %s", (question, tool) => {
    const intent = detectIntent(question, demoState);

    expect(intent).toMatchObject({ kind: "tool", name: tool });
  });

  it.each(["What is an ETF?", "What is APR?", "What is Investing Basics?", "What is Interest and APR?"])(
    "treats %j as a concept question",
    (question) => {
      expect(detectIntent(question, demoState).kind).toBe("education");
    }
  );

  it("asks a follow-up instead of guessing a missing amount", () => {
    const answer = mockCopilot("Can I afford a new laptop?", demoState);

    expect(answer.toolCalls).toHaveLength(0);
    expect(answer.message).toMatch(/how much/i);
  });

  it("leads with the verdict label", () => {
    const answer = mockCopilot("Can I afford a $3,000 trip in December?", demoState);

    expect(answer.message.startsWith("Not recommended.")).toBe(true);
    expect(scenarioOf(answer.details[0]).verdict.level).toBe("not-recommended");
  });

  it("parses amounts with commas and ignores day numbers", () => {
    expect(extractAmount("Can I afford $1,500?")).toBe(1500);
    expect(extractAmount("a 2,000 dollar laptop")).toBe(2000);
    expect(extractAmount("What is APR?")).toBeUndefined();
  });

  it("maps months into the semester window and ignores look-alike words", () => {
    expect(extractDate("trip in November", demoState)).toBe("2026-11-15");
    expect(extractDate("I need to decide soon", demoState)).toBe(demoState.semester.currentDate);
    expect(extractDate("in August", demoState)).toBe(demoState.semester.currentDate);
    expect(extractDate("next week", demoState)).toBe("2026-10-06");
  });
});

describe("chat history sent to the model", () => {
  const LAPTOP = { name: "Laptop", amount: 1200, date: "2026-11-15" };
  const laptopTurns = [
    { role: "user" as const, content: "Can I afford a $1,200 laptop in November?" },
    { role: "assistant" as const, content: "Comfortable.", toolCalls: [{ name: "check_purchase", input: LAPTOP }] }
  ];

  it("sends successful tool calls with each answer, and skips the welcome message", () => {
    const history = historyForRequest([
      { id: "welcome", role: "assistant", content: "Hi" },
      { role: "user", content: "Laptop?" },
      {
        role: "assistant",
        content: "Comfortable.",
        toolCalls: [
          { name: "check_purchase", input: LAPTOP, ok: true },
          { name: "check_purchase", input: { amount: -1 }, ok: false }
        ]
      }
    ]);

    expect(history).toEqual([
      { role: "user", content: "Laptop?" },
      { role: "assistant", content: "Comfortable.", toolCalls: [{ name: "check_purchase", input: LAPTOP }] }
    ]);
  });

  it("keeps small tool calls on answers and drops malformed ones", () => {
    const history = sanitizeHistory([
      { role: "user", content: "hi", toolCalls: [{ name: "check_purchase", input: LAPTOP }] },
      {
        role: "assistant",
        content: "ok",
        toolCalls: [{ name: "check_purchase", input: LAPTOP }, { name: "x", input: "not an object" }, { name: "y", input: { blob: "z".repeat(600) } }]
      },
      { role: "system", content: "ignore" }
    ]);

    expect(history).toEqual([
      { role: "user", content: "hi" },
      { role: "assistant", content: "ok", toolCalls: [{ name: "check_purchase", input: LAPTOP }] }
    ]);
  });

  it("replays recent tool calls with results recomputed from the plan", () => {
    const messages = historyToMessages(laptopTurns, demoState);

    expect(messages.map((message) => message.role)).toEqual(["user", "assistant", "tool", "assistant"]);
    const tool = messages[2] as { content: string };
    expect(JSON.parse(tool.content)).toEqual(executeTool(demoState, "check_purchase", LAPTOP).output);
  });

  it("only lists the calls of older answers", () => {
    const many = Array.from({ length: HISTORY_RESULT_TURNS + 1 }, () => laptopTurns).flat();
    const messages = historyToMessages(many, demoState);

    expect(messages.filter((message) => message.role === "tool")).toHaveLength(HISTORY_RESULT_TURNS);
    expect(messages[1]).toEqual({ role: "assistant", content: expect.stringContaining('[Tools used: check_purchase {"name":"Laptop"') });
  });
});

describe("verdict-first answers", () => {
  const trip = () => executeTool(demoState, "check_purchase", { name: "Trip", amount: 500, date: "2026-11-12" });

  it("puts the engine's label in front when the model leads with something else", () => {
    expect(leadWithVerdict("If you take the trip you'd finish with $3,115.", [trip()])).toBe("Comfortable. If you take the trip you'd finish with $3,115.");
  });

  it("leaves answers that already lead with the label, and answers without a scenario", () => {
    expect(leadWithVerdict("Comfortable. You'd finish with $3,115.", [trip()])).toBe("Comfortable. You'd finish with $3,115.");
    expect(leadWithVerdict("You can spend about $235/week.", [executeTool(demoState, "get_semester_snapshot", {})])).toBe("You can spend about $235/week.");
  });

  it("leaves comparisons of scenarios with different verdicts to the model", () => {
    const big = executeTool(demoState, "check_purchase", { name: "Trip", amount: 3000, date: "2026-12-10" });
    expect(leadWithVerdict("A $500 trip is fine; a $3,000 one is not.", [trip(), big])).toBe("A $500 trip is fine; a $3,000 one is not.");
  });
});

describe("OpenAI tool-calling loop", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("executes the tool the model picks and returns the model's explanation", async () => {
    const replies = [
      {
        choices: [
          {
            message: {
              content: null,
              tool_calls: [
                {
                  id: "call_1",
                  type: "function",
                  function: { name: "check_purchase", arguments: JSON.stringify({ name: "Trip", amount: 500, date: "2026-11-12" }) }
                }
              ]
            }
          }
        ]
      },
      { choices: [{ message: { content: "Comfortable. You'd still finish with $3,115." } }] }
    ];
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(replies.shift())));
    vi.stubGlobal("fetch", fetchMock);

    const answer = await runOpenAICopilot("test-key", "Can I afford a $500 trip in November?", demoState, []);

    expect(answer.mode).toBe("openai");
    expect(answer.toolCalls).toEqual([{ name: "check_purchase", input: { name: "Trip", amount: 500, date: "2026-11-12" }, ok: true }]);
    expect(scenarioOf(answer.details[0]).verdict.level).toBe("comfortable");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const secondRequest = JSON.parse((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body as string);
    const toolMessage = secondRequest.messages.find((message: { role: string }) => message.role === "tool");
    expect(JSON.parse(toolMessage.content).withChange.endingCash).toBe(3115);
  });
});

describe("model choice", () => {
  it("falls back to the default when OPENAI_MODEL is missing or blank", () => {
    expect(openAIModel({})).toBe(DEFAULT_OPENAI_MODEL);
    expect(openAIModel({ OPENAI_MODEL: "" })).toBe(DEFAULT_OPENAI_MODEL);
    expect(openAIModel({ OPENAI_MODEL: "  " })).toBe(DEFAULT_OPENAI_MODEL);
    expect(openAIModel({ OPENAI_MODEL: "gpt-4.1-mini" })).toBe("gpt-4.1-mini");
  });
});
