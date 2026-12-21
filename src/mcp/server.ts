import readline from 'node:readline';
import { bucketItems } from '../core/bucketing.js';
import { loadConfig, loadLastAudit } from '../core/config.js';
import { answerLocally, buildAiContextMarkdown } from '../core/qa.js';
import { scheduler } from '../core/scheduler.js';
import type { AuditResult } from '../core/types.js';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const MCP_TOOLS = [
  {
    name: 'daybreak_daily_brief',
    description:
      'Get the user’s structured daily work status from Daybreak (completed today, unfinished today, actively in progress, overdue backlog, and upcoming radar).',
    inputSchema: {
      type: 'object',
      properties: {
        refresh: {
          type: 'boolean',
          description: 'When true (default if snapshot is stale > 5m), syncs connected Notion/Sheet/iCal/JSON sources first.'
        }
      }
    }
  },
  {
    name: 'daybreak_ask',
    description:
      'Ask Daybreak about today’s work progress, such as "Hari ini apa yang sudah?", "Hari ini apa yang belum?", "Hari ini apa yang kukerjakan?", or "Apa pekerjaan yang tertinggal?".',
    inputSchema: {
      type: 'object',
      properties: {
        question: {
          type: 'string',
          description: 'Question in Indonesian or English (or shortcut ID: done_today, todo_today, in_progress, overdue, priorities).'
        },
        refresh: {
          type: 'boolean',
          description: 'Force refresh from sources before answering.'
        }
      },
      required: ['question']
    }
  },
  {
    name: 'daybreak_sync',
    description: 'Sync all enabled Daybreak sources immediately and optionally dispatch notifications.',
    inputSchema: {
      type: 'object',
      properties: {
        notify: {
          type: 'boolean',
          description: 'Also send WhatsApp/Telegram/Desktop notifications after syncing.'
        }
      }
    }
  }
];

async function resolveAudit(forceOrStale?: boolean): Promise<AuditResult> {
  const cached = loadLastAudit();
  if (forceOrStale === false) {
    return cached ?? bucketItems([], [], loadConfig(), new Date());
  }
  const isStale = !cached || Date.now() - Date.parse(cached.generatedAt) > 5 * 60_000;
  if (forceOrStale === true || isStale) {
    const res = await scheduler.runSync({ notify: false });
    return res.audit;
  }
  return cached;
}

export async function handleMcpRequest(req: JsonRpcRequest): Promise<Record<string, unknown> | null> {
  const id = req.id;
  const method = req.method ?? '';
  const params = req.params ?? {};

  // Notifications have no id -> no response emitted
  if (id === undefined || id === null) {
    return null;
  }

  if (method === 'initialize') {
    const clientProtocol =
      typeof params.protocolVersion === 'string' && params.protocolVersion
        ? params.protocolVersion
        : '2024-11-05';
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: clientProtocol,
        capabilities: { tools: {} },
        serverInfo: { name: 'daybreak-pa', version: '0.1.0' }
      }
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
  }

  if (method === 'tools/call') {
    const toolName = String(params.name || '');
    const args = (params.arguments && typeof params.arguments === 'object'
      ? params.arguments
      : {}) as Record<string, unknown>;

    try {
      const config = loadConfig();

      if (toolName === 'daybreak_daily_brief') {
        const audit = await resolveAudit(
          typeof args.refresh === 'boolean' ? args.refresh : undefined
        );
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: buildAiContextMarkdown(audit, config) }]
          }
        };
      }

      if (toolName === 'daybreak_ask') {
        const question = String(args.question || 'overview');
        const audit = await resolveAudit(
          typeof args.refresh === 'boolean' ? args.refresh : undefined
        );
        const local = answerLocally(audit, question, config.language);
        const context = buildAiContextMarkdown(audit, config);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: `${local.answer}\n\n---\n${context}`
              }
            ]
          }
        };
      }

      if (toolName === 'daybreak_sync') {
        const res = await scheduler.runSync({ notify: Boolean(args.notify) });
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: buildAiContextMarkdown(res.audit, config) }]
          }
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` }
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : String(err) }]
        }
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` }
  };
}

export function startMcpServer(): void {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity
  });

  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed) as JsonRpcRequest;
      const response = await handleMcpRequest(msg);
      if (response) {
        process.stdout.write(JSON.stringify(response) + '\n');
      }
    } catch (err) {
      const parseErr = {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32700,
          message: `Parse error: ${err instanceof Error ? err.message : String(err)}`
        }
      };
      process.stdout.write(JSON.stringify(parseErr) + '\n');
    }
  });

  rl.on('close', () => {
    process.exit(0);
  });
}
