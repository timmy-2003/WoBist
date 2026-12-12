// Antwortformat der Overpass-API mit `[out:json]` und `out center;`

export type OverpassElement = {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number; // nur bei Nodes
  lon?: number;
  center?: { lat: number; lon: number }; // bei Ways und Relations
  tags?: Record<string, string>;
};

export type OverpassResponse = {
  elements: OverpassElement[];
  remark?: string; // Overpass meldet Laufzeitfehler (z. B. Timeout) hier, trotz HTTP 200
  [key: string]: unknown;
};

// Prüft, ob eine Overpass-Antwort vollständig ist. Overpass liefert bei Timeouts oder
// Speicherfehlern HTTP 200 mit einem `remark` und nur einem Teil der Elemente.
export function assertCompleteResponse(data: unknown): asserts data is OverpassResponse {
  if (typeof data !== 'object' || data === null) {
    throw new Error('Overpass-Antwort ist kein JSON-Objekt');
  }
  const { remark, elements } = data as Partial<OverpassResponse>;
  if (remark) {
    throw new Error(`Overpass meldet einen Fehler: ${remark}`);
  }
  if (!Array.isArray(elements) || elements.length === 0) {
    throw new Error('Overpass-Antwort enthält keine Elemente');
  }
}

const TYPE_ORDER: Record<OverpassElement['type'], number> = { node: 0, way: 1, relation: 2 };

// Gültiges JSON mit stabiler Reihenfolge und einem Element pro Zeile, damit Git-Diffs bei Updates lesbar bleiben.
export function formatOverpassJson(data: OverpassResponse): string {
  const { elements, ...head } = data;
  const sorted = [...elements].sort((a, b) => TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || a.id - b.id);
  const headJson = JSON.stringify(head);
  const prefix = headJson === '{}' ? '{' : `${headJson.slice(0, -1)},`;
  return `${prefix}"elements":[\n${sorted.map((el) => JSON.stringify(el)).join(',\n')}\n]}\n`;
}
