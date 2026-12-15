import { useState, useCallback } from "react";
import { api } from "../api/client";
import type { Message, Source, ResponseMetrics } from "../api/client";

const THINK_RE = /__THINK__([\s\S]*?)__ENDTHINK__/g;
const THOUGHT_RE = /__THOUGHT__([\s\S]*?)__ENDTHOUGHT__/g;
const PARTIAL_MARKER_RE = /__(?:THINK|THOUGHT)__[\s\S]*$/;
const PARTIAL_PREFIX_RE = /_(?:_(?:T(?:H(?:I(?:N(?:K)?)?|O(?:U(?:G(?:H(?:T)?)?)?)?)?)?)?)?$/;
const SOURCES_RE = /\n\nSources:\n([\s\S]+)$/;
const SOURCE_LINE_RE = /^- \[(\d+)\] (.+?)(?: \[(.+?)\])?(?:, chunk (\d+))?: (.+)$/;

function parseThinkingAndThoughts(raw: string): {
  thinking: string[];
  thoughts: string;
  clean: string;
} {
  const thinking: string[] = [];
  const thoughtParts: string[] = [];

  let text = raw.replace(THINK_RE, (_match, inner: string) => {
    const step = inner.trim();
    if (step) thinking.push(step);
    return "";
  });

  text = text.replace(THOUGHT_RE, (_match, inner: string) => {
    if (inner) thoughtParts.push(inner);
    return "";
  });

  // While streaming, if a __THOUGHT__ or __THINK__ block is still open,
  // stream partial thought text into the thinking drawer instead of leaking markers into the answer.
  const openThoughtIdx = text.lastIndexOf("__THOUGHT__");
  if (openThoughtIdx !== -1) {
    const partialThought = text.slice(openThoughtIdx + "__THOUGHT__".length);
    if (partialThought) thoughtParts.push(partialThought);
    text = text.slice(0, openThoughtIdx);
  }

  text = text.replace(PARTIAL_MARKER_RE, "");
  text = text.replace(PARTIAL_PREFIX_RE, "");

  return {
    thinking,
    thoughts: thoughtParts.join("").trim(),
    clean: text.trim(),
  };
}

function parseSources(raw: string): { content: string; sources?: Source[] } {
  const match = raw.match(SOURCES_RE);
  if (!match) return { content: raw.trim() };

  const sourceLines = match[1]
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("- ["));

  const sources = sourceLines
    .map((line): Source | null => {
      const parsed = line.match(SOURCE_LINE_RE);
      if (!parsed) return null;
      const source: Source = {
        file: parsed[2].trim(),
        chunk_index: Number(parsed[4] ?? 0),
        excerpt: parsed[5].trim(),
      };
      if (parsed[3]?.trim()) {
        source.source_type = parsed[3].trim();
      }
      return source;
    })
    .filter((source): source is Source => source !== null);

  if (!sources.length) return { content: raw.trim() };
  return { content: raw.slice(0, raw.length - match[0].length).trim(), sources };
}

function parseAssistantMessage(raw: string, thinkingSeconds?: number): Message {
  const parsed = parseThinkingAndThoughts(raw);
  const parsedSources = parseSources(parsed.clean);
  return {
    role: "assistant",
    content: parsedSources.content,
    thinking: parsed.thinking.length > 0 ? parsed.thinking : undefined,
    thoughts: parsed.thoughts || undefined,
    thinkingSeconds,
    sources: parsedSources.sources,
  };
}

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const send = useCallback(
    async (text: string, model?: string) => {
      const userMsg: Message = { role: "user", content: text };
      setMessages((prev) => [...prev, userMsg]);
      setStreaming(true);

      let rawContent = "";
      const startedAt = performance.now();
      let recordedThinkingSeconds: number | undefined;

      const assistantMsg: Message = { role: "assistant", content: "", thinking: [] };
      setMessages((prev) => [...prev, assistantMsg]);

      try {
        const { reader, conversationId: cid, framed } = await api.chat(text, conversationId, model);
        setConversationId(cid);

        const decoder = new TextDecoder();
        let buffer = "";
        let metrics: ResponseMetrics | undefined;
        while (true) {
          const { done, value } = await reader.read();
          const piece = decoder.decode(value, { stream: !done });
          if (framed) {
            buffer += piece;
            const lines = buffer.split("\n");
            buffer = done ? "" : lines.pop()!;
            for (const line of lines) {
              if (!line.trim()) continue;
              const frame = JSON.parse(line);
              if (frame.metrics) metrics = { ...frame.metrics, clientMs: performance.now() - startedAt };
              else rawContent += frame.delta ?? "";
            }
          } else rawContent += piece;
          if (done && framed && !metrics) throw new Error("Response stream interrupted");

          const preview = parseAssistantMessage(rawContent, recordedThinkingSeconds);
          preview.metrics = metrics;
          if (
            recordedThinkingSeconds === undefined &&
            preview.content.length > 0 &&
            (preview.thoughts || (preview.thinking && preview.thinking.length > 0))
          ) {
            recordedThinkingSeconds = Math.max(
              0.1,
              Math.round(((performance.now() - startedAt) / 1000) * 10) / 10
            );
            preview.thinkingSeconds = recordedThinkingSeconds;
          }

          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = preview;
            return copy;
          });
          if (done) break;
        }
      } catch (err) {
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = {
            role: "assistant",
            content: `Error: ${err instanceof Error ? err.message : "Unknown error"}`,
          };
          return copy;
        });
      } finally {
        setStreaming(false);
      }
    },
    [conversationId]
  );

  const clearMessages = useCallback(() => {
    setMessages([]);
    setConversationId(null);
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    try {
      const conv = await api.conversations.get(id);
      setConversationId(conv.id);
      const parsed = (conv.messages || []).map((msg) => {
        if (msg.role === "assistant" && !msg.thinking && !msg.thoughts) {
          return parseAssistantMessage(msg.content);
        }
        return msg;
      });
      setMessages(parsed);
    } catch {
      // conversation may have been deleted
    }
  }, []);

  return { messages, streaming, conversationId, send, clearMessages, loadConversation, setConversationId };
}
