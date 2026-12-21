import type { DaybreakConfig, NormalizedItem, SourceStatus } from '../core/types.js';
import { fetchDemoItems } from './demo.js';
import { fetchGoogleSheetItems } from './google-sheet.js';
import { fetchIcalItems } from './ical.js';
import { fetchJsonItems } from './json-link.js';
import { fetchNotionItems } from './notion.js';

export async function fetchAllConnectors(
  config: DaybreakConfig
): Promise<{ items: NormalizedItem[]; sourceStatuses: SourceStatus[] }> {
  const active = config.connectors.filter((c) => c.enabled);
  const results = await Promise.all(
    active.map(async (connector) => {
      try {
        let items: NormalizedItem[] = [];
        if (connector.type === 'notion') {
          items = await fetchNotionItems(connector, config.notionToken, config.timezone);
        } else if (connector.type === 'google-sheet') {
          items = await fetchGoogleSheetItems(connector, config.timezone);
        } else if (connector.type === 'ical') {
          items = await fetchIcalItems(connector, config.timezone);
        } else if (connector.type === 'json') {
          items = await fetchJsonItems(connector, config.timezone);
        } else if (connector.type === 'demo') {
          items = fetchDemoItems(connector, config.timezone, config.language);
        }
        return {
          items,
          status: {
            id: connector.id,
            name: connector.name,
            type: connector.type,
            ok: true,
            count: items.length
          } satisfies SourceStatus
        };
      } catch (err) {
        return {
          items: [] as NormalizedItem[],
          status: {
            id: connector.id,
            name: connector.name,
            type: connector.type,
            ok: false,
            count: 0,
            error: err instanceof Error ? err.message : String(err)
          } satisfies SourceStatus
        };
      }
    })
  );

  return {
    items: results.flatMap((r) => r.items),
    sourceStatuses: results.map((r) => r.status)
  };
}
