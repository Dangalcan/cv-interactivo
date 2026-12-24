// The curriculum reads as an interview. Each question is a
// <details>, so it opens without this script too. Here the screen follows the
// question that is open, visitors can type a question of their own, and the
// lander keeps the score.

import { motion } from './motion.js';
import { Stage } from './stage.js';

const one = (selector, root = document) => root.querySelector(selector);

// "¿Qué idiomas hablas?" becomes ['que', 'idiomas', 'hablas'].
const words = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) ?? [];

export function interview(root) {
  const stage = new Stage(one('.stage', root));
  const questions = [...root.querySelectorAll('.ask')];
  const title = (question) => one('summary', question).textContent.trim();
  const asked = new Set();

  function show(question) {
    asked.add(question);
    question.classList.add('is-asked');
    stage.show({ demo: question.dataset.demo, path: title(question), count: `${asked.size}/${questions.length}`, note: question.dataset.note });
  }
  show(questions.find(({ open }) => open) ?? questions[0]);

  for (const question of questions) {
    question.addEventListener('toggle', () => {
      if (!question.open) return;
      show(question);
      reveal(question);
    });
  }

  // The one that was open closes, which can take this one off the screen. On
  // phones the screen is on top of the text, so the question goes right under.
  function reveal(question) {
    const onTop = stage.canvas.offsetWidth > window.innerWidth * 0.9;
    const hidden = question.getBoundingClientRect().top < 0;
    question.scrollIntoView({ block: onTop || hidden ? 'start' : 'nearest', behavior: motion.paused ? 'auto' : 'smooth' });
  }

  // ---------- typing a question ----------
  // There is no model behind it. data-keys has the beginnings of the words
  // each answer is about, and the answer with the most of them wins. Vague
  // ones count half, and between two that fit the longer one is closer.
  const VAGUE = ['trabaj', 'habla', 'cuenta', 'program', 'proyecto'];
  const worth = (key) => (VAGUE.includes(key) ? 0.5 : 1) + key.length / 100;
  const topics = [...document.querySelectorAll('[data-keys]')].map((element) => ({ element, keys: element.dataset.keys.split(' ') }));
  const line = one('.ask-line', root);
  const input = one('input', line);
  const reply = one('.ask-reply', root);
  line.hidden = false;

  function find(text) {
    const typed = words(text);
    let best = null;
    let most = 0;
    for (const { element, keys } of topics) {
      const sum = typed.reduce((total, word) => total + Math.max(0, ...keys.filter((key) => word.startsWith(key)).map(worth)), 0);
      if (sum <= most) continue;
      best = element;
      most = sum;
    }
    return best;
  }

  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !input.value.trim()) return;
    const found = find(input.value);
    input.value = '';
    if (!found) {
      const link = Object.assign(document.createElement('a'), { href: '#contacto', textContent: 'Escríbeme' });
      reply.replaceChildren('Esa prefiero contestarla en persona. ', link, ' y hablamos.');
    } else if (questions.includes(found)) {
      reply.textContent = `Respondido en «${title(found)}»`;
      if (found.open) reveal(found);
      found.open = true;
    } else {
      const above = found.compareDocumentPosition(root) & Node.DOCUMENT_POSITION_FOLLOWING;
      reply.textContent = `Eso lo cuento más ${above ? 'arriba' : 'abajo'}.`;
      found.scrollIntoView({ behavior: motion.paused ? 'auto' : 'smooth' });
    }
  });
}

export function game(root) {
  const stage = new Stage(one('.stage', root));
  const score = one('.game__score', root);
  let tries = 0;
  let landings = 0;
  stage.ended = (good) => {
    tries++;
    if (good) landings++;
    const count = `${landings} de ${tries}`;
    score.textContent = good ? `Aterrizaje perfecto. Llevas ${count}.` : `Casi. Llevas ${count}, prueba otra vez.`;
  };
  stage.show(one('.stage', root).dataset);
  const start = one('.game__start', root);
  start.addEventListener('click', () => {
    one('.stage', root).scrollIntoView({ block: 'nearest' });
    stage.fly();
  });
  for (const element of root.querySelectorAll('.game__try')) element.hidden = false;
}
