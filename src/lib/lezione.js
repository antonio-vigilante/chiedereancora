// Lettura e scrittura del file di un testo: intestazione YAML + testo. Si chiama «lezione» qualunque sia il tipo.
import { parse, stringify } from 'yaml';

export const COLORI = {
  giallo: 'Giallo', verde: 'Verde', azzurro: 'Azzurro', rosa: 'Rosa', arancio: 'Arancio', lilla: 'Lilla',
};

/** I tipi di testo, al singolare e al plurale. Un file che non lo dice è una lezione */
export const TIPI = {
  lezione: ['Lezione', 'Lezioni'], riflessione: ['Riflessione', 'Riflessioni'], scheda: ['Scheda', 'Schede'],
  segnalazione: ['Segnalazione', 'Segnalazioni'], avviso: ['Avviso', 'Avvisi'],
};

/** La data di oggi in Italia, anche quando il sito si costruisce altrove */
export const oggi = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date());
const giorno = (d) => (d ? String(d instanceof Date ? d.toISOString().slice(0, 10) : d) : '');
const eGiorno = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
export const dataEstesa = (s) => (eGiorno(s) ? new Intl.DateTimeFormat('it-IT', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(s)) : s);

/** Un avviso si vede fino al giorno indicato compreso, poi passa da solo in archivio */
export const scaduto = (l, ora = oggi()) => l.tipo === 'avviso' && !!l.fino && l.fino < ora;
export const inArchivio = (l, percorsi, ora) => l.archiviato || scaduto(l, ora) || percorsi.some((p) => p.id === l.percorso && p.archiviato);

export function leggiLezione(sorgente, id = '') {
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(sorgente);
  let d = {};
  if (m) {
    try { d = parse(m[1]) || {}; }
    catch (e) { throw new Error(`L'intestazione della lezione «${id}» non si legge: ${e.message}`); }
  }
  const { titolo, tipo, percorso, ordine, data, sommario, obiettivi, approfondimenti, bozza, fino, archiviato, ...altro } = d;
  return {
    id,
    titolo: String(titolo ?? id),
    tipo: Object.hasOwn(TIPI, String(tipo).toLowerCase()) ? String(tipo).toLowerCase() : 'lezione',
    percorso: String(percorso ?? ''),
    ordine: Number(ordine) || 0,
    data: giorno(data),
    fino: eGiorno(giorno(fino)) ? giorno(fino) : '',
    sommario: String(sommario ?? ''),
    obiettivi: (Array.isArray(obiettivi) ? obiettivi : obiettivi ? [obiettivi] : []).map(String),
    approfondimenti: (Array.isArray(approfondimenti) ? approfondimenti : []).filter((a) => a && typeof a === 'object')
      .map((a) => (a.opera ? { opera: String(a.opera), nota: String(a.nota ?? '') } : { titolo: String(a.titolo ?? ''), url: String(a.url ?? ''), nota: String(a.nota ?? '') })),
    bozza: bozza === true,
    archiviato: archiviato === true,
    altro,
    testo: (m ? m[2] : sorgente).replace(/\r\n/g, '\n').replace(/^\n+/, ''),
  };
}

export function scriviLezione(l) {
  const d = { titolo: l.titolo };
  if (l.tipo && l.tipo !== 'lezione') d.tipo = l.tipo;
  Object.assign(d, { percorso: l.percorso, ordine: l.ordine });
  if (l.data) d.data = l.data;
  if (l.fino && l.tipo === 'avviso') d.fino = l.fino;
  if (l.sommario) d.sommario = l.sommario;
  if (l.obiettivi?.length) d.obiettivi = l.obiettivi;
  if (l.approfondimenti?.length)
    d.approfondimenti = l.approfondimenti.map((a) => Object.fromEntries(Object.entries(a).filter(([, v]) => v)));
  if (l.bozza) d.bozza = true;
  if (l.archiviato) d.archiviato = true;
  return `---\n${stringify({ ...d, ...l.altro }, { lineWidth: 0 })}---\n\n${l.testo.trim()}\n`;
}
