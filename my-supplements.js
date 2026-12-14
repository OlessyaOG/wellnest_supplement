import {readActivity, writeActivity} from './session.js';

const timingGroups = ['Morning', 'Evening', 'Flexible', 'Timing not listed'];

export function initializeActivity(user) {
  const section = document.querySelector('#account-activity');
  const favorites = section.querySelector('#saved-supplements');
  const quiz = section.querySelector('#saved-quiz');
  const summary = section.querySelector('#stack-summary');
  const feedback = section.querySelector('[role="status"]');
  const copy = section.querySelector('#copy-recommendations');
  const catalog = new Map(bundledSupplements.map(entry => [entry.name, entry]));

  function libraryUrl(name) {
    const url = new URL('library.html', location.href);
    url.searchParams.set('q', name);
    return url.href;
  }

  function supplementCard(name, description, heading = 'h4') {
    const card = document.createElement('li');
    card.className = 'saved-card';
    const link = document.createElement('a');
    link.href = libraryUrl(name);
    link.textContent = name;
    const title = document.createElement(heading);
    title.append(link);
    card.append(title);
    if (description) {
      const text = document.createElement('p');
      text.textContent = description;
      card.append(text);
    }
    return card;
  }

  function renderFavorites(names) {
    favorites.replaceChildren();
    for (const name of names) {
      const card = supplementCard(name, catalog.get(name)?.blurb, 'h3');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'text-button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${name}`);
      remove.addEventListener('click', () => {
        try {
          const saved = writeActivity(user, {supplements: readActivity(user).supplements.filter(value => value !== name)});
          renderFavorites(saved.supplements);
          section.querySelector('#saved-title').focus();
          feedback.textContent = `${name} removed.`;
        } catch {
          feedback.textContent = 'This browser could not remove the supplement.';
        }
      });
      card.append(remove);
      favorites.append(card);
    }
    section.querySelector('#saved-empty').hidden = names.length > 0;
  }

  function renderQuiz(result) {
    quiz.replaceChildren();
    const names = result?.supplements ?? [];
    copy.hidden = !names.length;
    section.querySelector('#stack-quiz-link').textContent = result ? 'Retake the quiz' : 'Take the quiz';
    if (!result) {
      summary.textContent = 'No quiz results saved yet.';
      return;
    }
    summary.textContent = `${result.goal} · ${names.length} ${names.length === 1 ? 'match' : 'matches'}`;
    const groups = new Map(timingGroups.map(timing => [timing, []]));
    const savedDetails = new Map((result.details ?? []).map(entry => [entry.name, entry]));
    for (const name of names) {
      const entry = savedDetails.get(name) ?? catalog.get(name);
      const timing = groups.has(entry?.timing) ? entry.timing : 'Timing not listed';
      groups.get(timing).push(supplementCard(name, entry?.reason || entry?.blurb));
    }
    for (const [timing, cards] of groups) {
      if (!cards.length) continue;
      const title = document.createElement('h3');
      title.textContent = timing;
      const list = document.createElement('ul');
      list.className = 'saved-card-grid';
      list.append(...cards);
      quiz.append(title, list);
    }
  }

  copy.addEventListener('click', async () => {
    const result = readActivity(user).quiz;
    if (!result?.supplements.length) return;
    const links = result.supplements.map(name => `${name} — ${libraryUrl(name)}`);
    try {
      await navigator.clipboard.writeText(['My Wellnest quiz matches', `Goal: ${result.goal}`, ...links].join('\n'));
      feedback.textContent = 'Recommendations copied.';
    } catch {
      feedback.textContent = 'Could not copy recommendations. You can still share each library link.';
    }
  });

  const saved = readActivity(user);
  renderFavorites(saved.supplements);
  renderQuiz(saved.quiz);
}
