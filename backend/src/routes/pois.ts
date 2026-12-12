import { Router } from 'express';
import type { PoiGroup } from '../../../shared/questions.ts';
import { searchPois, summarizePoi } from '../geodata/index.ts';

const POI_GROUPS: readonly string[] = ['sight', 'historic', 'school', 'food', 'transport'] satisfies PoiGroup[];
const MIN_QUERY_LENGTH = 2;

export const poisRouter = Router();

/** Suche für Fragen mit Ortsauswahl: GET /api/pois?q=Central&group=food */
poisRouter.get('/', (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const group = typeof req.query.group === 'string' && POI_GROUPS.includes(req.query.group)
    ? (req.query.group as PoiGroup)
    : undefined;

  if (query.length < MIN_QUERY_LENGTH) {
    res.json([]);
    return;
  }
  res.json(searchPois(query, group).map(summarizePoi));
});
