// @ts-check
// Verknüpfung zwischen Entscheidungen und Bild: Fährt man über eine Entscheidung (in Gliederung, Fragekarte oder
// Steckbrief) oder über einen Teil der Skizze, leuchten alle Stellen derselben Entscheidung auf. Jede solche Stelle trägt
// `data-entscheidung`. Teile der Skizze und Einträge der Gliederung zeigen dazu einen Tooltip. Ein Klick auf eine Stelle
// meldet ihre Entscheidung; was er bewirkt, entscheidet studio.js.
import { h } from './element.js';

/** @typedef {{ titel: string, zusatz?: string }} Tooltip */

/** Abstand des Tooltips zum Zeiger. */
const ABSTAND = 14;

/**
 * Hängt die Verknüpfung an die Bereiche der Seite und liefert die Funktion, die Hervorhebung und Anklickbarkeit nach
 * jedem Neuzeichnen erneuert.
 * @param {{ bereiche: HTMLElement[], dock: HTMLElement, tooltip: HTMLElement }} orte
 * @param {{
 *   kartenEntscheidung: () => string | null,
 *   anklickbar: (id: string) => boolean,
 *   anklicken: (id: string) => void,
 *   tooltip: (ziel: Element) => Tooltip | null,
 * }} was
 */
export function verknuepfen(orte, was) {
  /** @type {{ art: 'karte' } | { art: 'entscheidung', id: string } | null} Wo der Zeiger gerade steht. */
  let zeiger = null;

  function auffrischen() {
    const id = zeiger?.art === 'karte' ? was.kartenEntscheidung() : (zeiger?.id ?? null);
    for (const bereich of orte.bereiche) {
      for (const el of bereich.querySelectorAll('[data-entscheidung]')) {
        const eigene = /** @type {string} */ (el.getAttribute('data-entscheidung'));
        el.toggleAttribute('data-hervorgehoben', eigene === id);
        el.toggleAttribute('data-anklickbar', was.anklickbar(eigene));
      }
    }
  }

  /** @param {typeof zeiger} neu */
  function zeigen(neu) {
    const gleich = neu?.art === zeiger?.art && (neu?.art !== 'entscheidung' || neu.id === /** @type {{ id: string }} */ (zeiger).id);
    if (gleich) return;
    zeiger = neu;
    auffrischen();
  }

  /** Die Entscheidung der Stelle, auf die ein Ereignis zielt; null außerhalb jeder Stelle. @param {Event} ereignis */
  const entscheidungAn = ({ target }) =>
    target instanceof Element ? (target.closest('[data-entscheidung]')?.getAttribute('data-entscheidung') ?? null) : null;

  for (const bereich of orte.bereiche) {
    bereich.addEventListener('mouseover', (ereignis) => {
      const id = entscheidungAn(ereignis);
      zeigen(id ? { art: 'entscheidung', id } : null);
    });
    bereich.addEventListener('mousemove', (ereignis) => {
      const inhalt = ereignis.target instanceof Element ? was.tooltip(ereignis.target) : null;
      if (inhalt) tooltipZeigen(orte.tooltip, inhalt, { x: ereignis.clientX, y: ereignis.clientY });
      else orte.tooltip.hidden = true;
    });
    bereich.addEventListener('mouseleave', () => {
      orte.tooltip.hidden = true;
      zeigen(null);
    });
    // Per Tastatur leuchtet auf, was den Fokus hat, etwa ein Eintrag der Gliederung. Der Tooltip erscheint dann neben
    // der Stelle; so nennt die Punktleiste auch ohne Maus ihre Entscheidungen. Nach einem Mausklick bleibt er weg.
    bereich.addEventListener('focusin', (ereignis) => {
      const id = entscheidungAn(ereignis);
      if (id) zeigen({ art: 'entscheidung', id });
      const ziel = ereignis.target;
      const inhalt = ziel instanceof Element && ziel.matches(':focus-visible') ? was.tooltip(ziel) : null;
      if (inhalt) {
        const { right, top } = /** @type {Element} */ (ziel).getBoundingClientRect();
        tooltipZeigen(orte.tooltip, inhalt, { x: right, y: top });
      }
    });
    bereich.addEventListener('focusout', () => {
      orte.tooltip.hidden = true;
      zeigen(null);
    });
    bereich.addEventListener('click', (ereignis) => {
      const id = entscheidungAn(ereignis);
      if (id && was.anklickbar(id)) {
        orte.tooltip.hidden = true;
        was.anklicken(id);
      }
    });
  }
  // Über der Fragekarte leuchtet ihre Entscheidung auf, auch wenn die Karte per Tastatur wechselt.
  orte.dock.addEventListener('mouseover', (ereignis) => {
    const aufKarte = ereignis.target instanceof Element && ereignis.target.closest('.karte') !== null;
    zeigen(aufKarte ? { art: 'karte' } : null);
  });
  orte.dock.addEventListener('mouseleave', () => zeigen(null));

  return auffrischen;
}

/**
 * Zeigt den Tooltip an einem Punkt: dem Zeiger oder der rechten oberen Ecke der Stelle mit dem Fokus.
 * @param {HTMLElement} tooltip @param {Tooltip} inhalt @param {{ x: number, y: number }} punkt
 */
function tooltipZeigen(tooltip, { titel, zusatz }, punkt) {
  tooltip.replaceChildren(h('b', {}, titel), zusatz ? h('span', {}, zusatz) : '');
  tooltip.hidden = false;
  // Rechts unter dem Punkt; wo der Platz nicht reicht, links bzw. darüber.
  const { width, height } = tooltip.getBoundingClientRect();
  const x = punkt.x + ABSTAND + width > window.innerWidth ? punkt.x - ABSTAND - width : punkt.x + ABSTAND;
  const y = punkt.y + ABSTAND + height > window.innerHeight ? punkt.y - ABSTAND - height : punkt.y + ABSTAND;
  tooltip.style.left = `${Math.max(0, x)}px`;
  tooltip.style.top = `${Math.max(0, y)}px`;
}
