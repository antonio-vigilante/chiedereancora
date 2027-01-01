// Raccoglie i contenuti del sito al momento della pubblicazione.
import sitoGrezzo from '../../contenuti/sito.json?raw';
import bibGrezza from '../../contenuti/bibliografia.bib?raw';
import { archivio } from './bib.js';
import { TIPI, inArchivio, leggiLezione, oggi, scaduto } from './lezione.js';
import { cartellaDi, rendi, rendiRisorse } from './rendi.js';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
/** Indirizzo interno, valido anche quando il sito sta in una sottocartella */
export const via = (p) => base + p;
export const risolvi = (src) => (src.startsWith('/') ? via(src) : /^(https?:|data:)/.test(src) ? src : via(`/${cartellaDi(src)}/${src}`));

export const sito = JSON.parse(sitoGrezzo);
export const bib = archivio(bibGrezza);
export const grezzi = { sito: sitoGrezzo, bib: bibGrezza };

const file = import.meta.glob('../../contenuti/lezioni/*.md', { query: '?raw', import: 'default', eager: true });
export const lezioni = Object.entries(file)
  .map(([p, s]) => ({ ...leggiLezione(s, p.split('/').pop().replace(/\.md$/, '')), sorgente: s }))
  .filter((l) => !l.bozza || import.meta.env.DEV)
  .sort((a, b) => a.ordine - b.ordine || a.titolo.localeCompare(b.titolo, 'it'))
  .map((l) => {
    const r = rendi(l.testo, { bib, risolvi, approfondimenti: l.approfondimenti });
    for (const k of r.mancanti) console.warn(`[bibliografia] «${l.id}» cita @${k}, che non è in bibliografia.bib`);
    return { ...l, ...r };
  });

/** Le pagine Info e Risorse: nei siti già in uso questi campi possono mancare */
export const info = rendi(sito.info || '', { bib, risolvi });
for (const k of info.mancanti) console.warn(`[bibliografia] la pagina Info cita @${k}, che non è in bibliografia.bib`);
export const risorse = rendiRisorse(sito.risorse || [], { bib, risolvi });

const noti = new Set(sito.percorsi.map((p) => p.id));
const perData = (a, b) => b.data.localeCompare(a.data) || a.titolo.localeCompare(b.titolo, 'it');
const ora = oggi();

/** Tutti i percorsi che contengono qualcosa, anche archiviati: le loro pagine restano raggiungibili.
    Solo le lezioni hanno un numero, e chi è in archivio per conto suo non conta. */
export const tuttiPercorsi = [...sito.percorsi, { id: '', titolo: 'Altri materiali', colore: 'giallo' }]
  .map((p) => ({ ...p, suoi: lezioni.filter((l) => (p.id ? l.percorso === p.id : !noti.has(l.percorso))) }))
  .filter((p) => p.suoi.length)
  .map((p) => {
    let n = 0;
    return {
      ...p,
      via: via(`/percorsi/${p.id || 'altre-lezioni'}/`),
      lezioni: p.suoi.filter((l) => !l.archiviato && !scaduto(l, ora)).map((l) => ({ ...l, n: l.tipo === 'lezione' ? ++n : 0 })),
    };
  });
export const percorsi = tuttiPercorsi.filter((p) => !p.archiviato && p.lezioni.length);

/** Gli avvisi aprono la home senza doverli scegliere, dal più recente */
export const avvisi = percorsi.flatMap((p) => p.lezioni.filter((l) => l.tipo === 'avviso').map((l) => ({ ...l, p }))).sort(perData);

/** Archivio, per tipo. Un avviso con la scadenza c'è già, nascosto (`dopo`): lo scopre il browser quando viene il giorno */
const dopo = (l) => (inArchivio(l, sito.percorsi, ora) ? '' : l.fino);
const primo = (elenco) => (elenco.some((x) => !x.dopo) ? '' : elenco.map((x) => x.dopo).sort()[0]);
export const archivioTesti = Object.entries(TIPI).map(([tipo, [, titolo]]) => {
  const testi = tuttiPercorsi.flatMap((p) => p.suoi.map((l) => ({ ...l, p, dopo: dopo(l) })))
    .filter((l) => l.tipo === tipo && (inArchivio(l, sito.percorsi, ora) || (tipo === 'avviso' && l.fino))).sort(perData);
  return { titolo, testi, dopo: primo(testi) };
}).filter((g) => g.testi.length);
/** Da quando l'archivio contiene qualcosa: '' se già adesso */
export const archivioDa = primo(archivioTesti);

/** Menu: classe → disciplina → percorsi, nell'ordine in cui compaiono in sito.json */
export const classi = [];
for (const p of percorsi) {
  const trova = (elenco, nome) => {
    let x = elenco.find((y) => y.nome === nome);
    if (!x) elenco.push((x = { nome, discipline: [], percorsi: [] }));
    return x;
  };
  trova(trova(classi, (p.classe || '').trim()).discipline, (p.disciplina || '').trim()).percorsi.push(p);
}
export const dove = (p) => [p.classe, p.disciplina].filter(Boolean).join(', ');

/** I testi scelti per la home, le lezioni con il loro numero nel percorso */
const inHome = new Set(sito.home || []);
export const home = percorsi
  .map((p) => ({ ...p, lezioni: p.lezioni.filter((l) => l.tipo !== 'avviso' && inHome.has(l.id)) }))
  .filter((p) => p.lezioni.length);
