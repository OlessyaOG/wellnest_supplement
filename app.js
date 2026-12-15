const icons = {
  x:'<path d="m6 6 12 12M18 6 6 18"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  sprout:'<path d="M12 22v-9m0 2C5 15 3 11 3 5c5 0 9 3 9 8m0 4c0-6 3-10 9-10 0 6-3 9-9 9"/>',
  sparkles:'<path d="M12 3l2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6L12 3zm7 0v4m-2-2h4"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  moon:'<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search:'<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  grid:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  drop:'<path d="M12 2c-2 4-7 8-7 13a7 7 0 0 0 14 0c0-5-5-9-7-13z"/>',
  bolt:'<path d="m13 2-8 12h6l-1 8 9-12h-6l1-8z"/>',
  dumbbell:'<path d="M7 5v14m10-14v14M3 8v8m18-8v8M7 12h10M3 12h4m10 0h4"/>',
  shield:'<path d="M12 22s7-4 7-10V5l-7-3-7 3v7c0 6 7 10 7 10zm-3-10 2 2 4-4"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });

const scrollCards = document.querySelectorAll('.goal-grid > li, .vitamin-guide-card');
if (scrollCards.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const visibleFraction = 0.2;
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio < visibleFraction) continue;
      entry.target.classList.replace('scroll-reveal-pending', 'scroll-reveal');
      reveal.unobserve(entry.target);
    }
  }, {rootMargin: '0px 0px -36px 0px', threshold: visibleFraction});
  scrollCards.forEach(card => {
    card.classList.add('scroll-reveal-pending');
    reveal.observe(card);
  });
}

const navToggle = document.querySelector('.nav-toggle');
const mobileNavigation = matchMedia('(max-width: 860px)');

function placeHeaderUtilities(navigation) {
  const utilities = navigation.querySelector('.nav-utilities');
  const theme = navigation.querySelector('.theme-toggle');
  if (mobileNavigation.matches) {
    navigation.querySelector('.nav-actions').append(theme);
  } else {
    utilities.prepend(theme);
  }
}

if (navToggle) {
  const navigation = navToggle.closest('nav');
  const goalMenu = navigation.querySelector('.nav-goals');
  const menuLabel = navToggle.querySelector('.nav-toggle-label');

  function setMenuOpen(open) {
    navToggle.setAttribute('aria-expanded', String(open));
    menuLabel.textContent = open ? 'Close menu' : 'Open menu';
    if (!open) goalMenu.open = false;
  }

  navToggle.hidden = false;
  navToggle.addEventListener('click', () => setMenuOpen(navToggle.getAttribute('aria-expanded') === 'false'));
  const themeToggle = navigation.querySelector('.theme-toggle');
  const themeLabel = document.createElement('span');
  themeLabel.textContent = 'Dark mode';
  themeToggle.append(themeLabel);
  placeHeaderUtilities(navigation);
  mobileNavigation.addEventListener('change', () => {
    setMenuOpen(false);
    placeHeaderUtilities(navigation);
  });
  document.addEventListener('click', event => {
    if (event.target.closest('dialog')) return;
    if (!navigation.contains(event.target)) setMenuOpen(false);
    else if (!goalMenu.contains(event.target)) goalMenu.open = false;
    if (mobileNavigation.matches && event.target.closest('.nav-actions a, .nav-quiz-mobile')) setMenuOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (goalMenu.open) {
      goalMenu.open = false;
      goalMenu.querySelector('summary').focus();
    } else if (navToggle.getAttribute('aria-expanded') === 'true') {
      setMenuOpen(false);
      navToggle.focus();
    }
  });
}

const timing = { All:'grid', Morning:'sun', Evening:'moon', Flexible:'clock' };
const supabaseUrl = 'https://bsmkzeptgjgqgxirenax.supabase.co';
const supabasePublishableKey = 'sb_publishable_RCCqipe1Z0eRfeS--M7d4g_YQhfcbWs';


const newsletterForm = document.querySelector('#newsletter-form');
if (newsletterForm) {
  const status = newsletterForm.querySelector('[role="status"]');
  const notice = status.parentElement;
  const dismiss = notice.querySelector('.newsletter-dismiss');
  const signup = newsletterForm.querySelector('[type="submit"]');
  signup.disabled = false;

  function clearNewsletterNotice() {
    status.textContent = '';
    notice.classList.remove('is-success');
    dismiss.hidden = true;
  }

  newsletterForm.addEventListener('input', clearNewsletterNotice);
  dismiss.addEventListener('click', () => {
    clearNewsletterNotice();
    signup.focus({preventScroll: true});
  });
  newsletterForm.addEventListener('submit', event => {
    event.preventDefault();
    newsletterForm.reset();
    status.textContent = 'Thanks for trying the newsletter preview!';
    notice.classList.add('is-success');
    dismiss.hidden = false;
  });
}

let entries = bundledSupplements;
let catalogRequest;

function loadCatalog() {
  catalogRequest ??= (async () => {
    try {
      const response = await fetch(
        `${supabaseUrl}/rest/v1/supplements?select=name,timing,icon,color,category,blurb,timing_notes,caution,source,goals,reason&order=sort_order.asc`,
        {headers: {apikey: supabasePublishableKey}, signal: AbortSignal.timeout(4000)}
      );
      if (!response.ok) return;
      const rows = await response.json();
      if (!Array.isArray(rows)) return;
      entries = rows.map(row => ({
        ...row,
        when: row.timing_notes,
        icon: Object.hasOwn(icons, row.icon) ? row.icon : 'sprout',
        color: ['peach', 'lilac', 'green', 'blue', 'pink'].includes(row.color) ? row.color : 'green'
      }));
    } catch {
      // Keep the bundled catalog available offline.
    }
  })();
  return catalogRequest;
}

function escapeHtml(value) {
  const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
  return String(value ?? '').replace(/[&<>"']/g, character => entities[character]);
}

const siteSearchPages = [
  ['Supplement library', 'Browse vitamins, minerals, and supplements by timing', 'library.html'],
  ['Featured stacks', 'Explore supplement routines for fitness, sleep, stress, energy, and immune support', '/stacks'],
  ['More energy', 'Goal guide · fatigue and energy', 'goal-energy.html'],
  ['Build muscle', 'Goal guide · strength, training, and recovery', 'goal-muscles.html'],
  ['Better sleep', 'Goal guide · rest and sleep habits', 'goal-sleep.html'],
  ['Immune support', 'Goal guide · immune system and daily habits', 'goal-immune.html'],
  ['Why the right vitamins matter', 'Vitamin guide', '/#vitamin-guide-title'],
  ['Frequently asked questions', 'Quiz, supplement timing, and sources', '/#faq-title'],
  ['Newsletter', 'Updates from Wellnest', '/#newsletter-title']
];

const supplementGuides = new Map([
  ['Magnesium', '/supplements/magnesium'],
  ['Vitamin D', '/supplements/vitamin-d'],
  ['Vitamin B12', '/supplements/vitamin-b12'],
  ['Vitamin C', '/supplements/vitamin-c'],
  ['Iron', '/supplements/iron'],
  ['Zinc', '/supplements/zinc']
]);

function supplementDetailsLink(entry) {
  const guide = supplementGuides.get(entry.name);
  const name = escapeHtml(entry.name);
  return guide
    ? `<a class="source" href="${guide}" aria-label="Read the ${name} guide">Read guide →</a>`
    : `<button class="text-button" data-entry="${entries.indexOf(entry)}" aria-label="View details for ${name}">View details →</button>`;
}

function initializeSiteSearch(navigation) {
  const button = navigation.querySelector('.site-search-toggle');
  button.disabled = false;

  const popup = document.createElement('dialog');
  popup.className = 'site-search-dialog';
  popup.setAttribute('aria-labelledby', 'site-search-title');
  popup.innerHTML = `
    <div class="dialog-top">
      <h2 id="site-search-title">Search Wellnest</h2>
      <button class="close" type="button" aria-label="Close search">${icon('x')}</button>
    </div>
    <label class="search">${icon('search')}<input type="search" aria-label="Search supplements and pages" placeholder="Search supplements and pages" autofocus></label>
    <p class="site-search-status" role="status"></p>
    <ul class="site-search-results"></ul>`;
  document.body.append(popup);

  const input = popup.querySelector('input');
  const status = popup.querySelector('[role="status"]');
  const results = popup.querySelector('ul');
  function renderResults() {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const supplements = entries.map(entry => [
      entry.name,
      `Supplement · ${entry.category} · ${entry.timing}`,
      supplementGuides.get(entry.name) ?? `library.html?q=${encodeURIComponent(entry.name)}`,
      entry.blurb
    ]);
    const matches = terms.length ? [...siteSearchPages, ...supplements].filter(([title, label, , description]) => {
      const text = `${title} ${label} ${description ?? ''}`.toLowerCase();
      return terms.every(term => text.includes(term));
    }) : [];
    status.textContent = terms.length
      ? (matches.length ? `${matches.length} result${matches.length === 1 ? '' : 's'}` : 'No matches. Try a supplement name or a goal.')
      : 'Try magnesium, sleep, or vitamin guide.';
    results.innerHTML = matches.map(([title, label, href]) => `
      <li><a href="${escapeHtml(href)}"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(label)}</span></a></li>`
    ).join('');
  }

  button.addEventListener('click', () => {
    renderResults();
    popup.showModal();
    loadCatalog().then(() => {
      if (popup.open && !results.contains(document.activeElement)) renderResults();
    });
  });
  input.addEventListener('input', renderResults);
  popup.querySelector('.close').addEventListener('click', () => popup.close());
  popup.addEventListener('click', event => {
    if (event.target.closest('a')) popup.close();
  });
}

if (navToggle) initializeSiteSearch(navToggle.closest('nav'));

const badge = entry => `<span class="badge ${entry.timing.toLowerCase()}">${icon(timing[entry.timing])}${entry.timing}</span>`;
function initializeLibrary() {
  const search = document.querySelector('#search');
  const cards = document.querySelector('#cards');
  const filterButtons = document.querySelector('#filter-buttons');
  const favoriteStatus = document.querySelector('#favorite-status');
  let favoriteNames = new Set();
  let filter = 'All';
  search.value = new URLSearchParams(location.search).get('q') ?? '';

  function renderLibrary() {
    const query = search.value.trim().toLowerCase();
    const matches = entries.filter(entry =>
      (filter === 'All' || filter === entry.timing) &&
      `${entry.name} ${entry.category} ${entry.blurb}`.toLowerCase().includes(query)
    );
    document.querySelector('#count').textContent = `${matches.length} supplement${matches.length === 1 ? '' : 's'}`;
    cards.innerHTML = matches.length ? matches.map(entry => `
      <article class="card">
        <div class="card-top"><span class="tile ${entry.color}">${icon(entry.icon)}</span>${badge(entry)}</div>
        <h2>${escapeHtml(entry.name)}</h2><p>${escapeHtml(entry.blurb)}</p>
        <div class="card-bottom"><small>${escapeHtml(entry.category)}</small>${supplementDetailsLink(entry)}</div>
        <button class="favorite-toggle" type="button" data-favorite="${entries.indexOf(entry)}" aria-label="Favorite ${escapeHtml(entry.name)}" aria-pressed="${favoriteNames.has(entry.name)}"><span aria-hidden="true">${favoriteNames.has(entry.name) ? '★' : '☆'}</span> Favorite</button>
      </article>`).join('') : '<div class="empty"><p>No supplements match your search.</p><button class="text-button" data-reset>Clear filters</button></div>';
    filterButtons.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', button.dataset.filter === filter));
  }

  filterButtons.innerHTML = Object.entries(timing).map(([label, symbol]) =>
    `<button class="filter" data-filter="${label}" aria-pressed="${label === filter}">${icon(symbol)}${label === 'All' ? 'All supplements' : label}</button>`
  ).join('');

  search.addEventListener('input', renderLibrary);
  filterButtons.addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    filter = button.dataset.filter;
    renderLibrary();
  });
  function updateFavoriteButtons() {
    cards.querySelectorAll('[data-favorite]').forEach(button => {
      const pressed = favoriteNames.has(entries[Number(button.dataset.favorite)].name);
      button.setAttribute('aria-pressed', String(pressed));
      button.querySelector('span').textContent = pressed ? '★' : '☆';
    });
  }

  cards.addEventListener('click', async event => {
    if (event.target.closest('[data-reset]')) {
      search.value = '';
      filter = 'All';
      renderLibrary();
      search.focus();
    }
    const favorite = event.target.closest('[data-favorite]');
    if (!favorite || favorite.disabled) return;
    favorite.disabled = true;
    try {
      const account = await signedInAccount;
      if (!account) {
        opener = favorite;
        showDialog('FAVORITES', 'Sign in to save favorites', '<div class="dialog-actions"><a class="primary" href="profile.html">Open account</a></div>');
        return;
      }
      const name = entries[Number(favorite.dataset.favorite)].name;
      const saved = account.readActivity(account.user).supplements;
      const wasFavorite = saved.includes(name);
      const supplements = wasFavorite ? saved.filter(item => item !== name) : [...saved, name];
      account.writeActivity(account.user, {supplements});
      favoriteNames = new Set(supplements);
      updateFavoriteButtons();
      favoriteStatus.textContent = wasFavorite ? `${name} removed from favorites.` : `${name} added to favorites.`;
    } catch {
      favoriteStatus.textContent = 'This browser could not save your favorites.';
    } finally {
      favorite.disabled = false;
    }
  });
  signedInAccount?.then(account => {
    if (!account) return;
    favoriteNames = new Set(account.readActivity(account.user).supplements);
    updateFavoriteButtons();
  });
  renderLibrary();
  loadCatalog().then(() => {
    const active = cards.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
    renderLibrary();
    if (active) [...cards.querySelectorAll('[aria-label]')].find(item => item.getAttribute('aria-label') === active)?.focus();
  });
}

function initializeCarousel(carousel) {
  const track = carousel.querySelector('[data-carousel-track]');
  const controls = carousel.querySelector('.carousel-controls');
  const [previous, next] = controls.querySelectorAll('button');
  const [firstCard, secondCard] = track.children;
  const mobileOnly = carousel.dataset.carousel === 'mobile';
  const mobile = matchMedia('(max-width: 720px)');

  function updateControls() {
    previous.disabled = track.scrollLeft <= 1;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
  }

  function moveCard(direction) {
    const distance = secondCard.offsetLeft - firstCard.offsetLeft;
    track.scrollBy({left: direction * distance});
  }

  function syncLayout() {
    controls.hidden = mobileOnly && !mobile.matches;
    if (controls.hidden) track.removeAttribute('tabindex');
    else track.tabIndex = 0;
    updateControls();
  }

  controls.addEventListener('click', event => {
    const button = event.target.closest('[data-carousel-step]');
    if (button) moveCard(Number(button.dataset.carouselStep));
  });
  track.addEventListener('keydown', event => {
    if (controls.hidden || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    event.preventDefault();
    moveCard(event.key === 'ArrowRight' ? 1 : -1);
  });
  track.addEventListener('scroll', updateControls);
  new ResizeObserver(updateControls).observe(track);
  if (mobileOnly) mobile.addEventListener('change', syncLayout);
  syncLayout();
}

document.querySelectorAll('[data-carousel]').forEach(initializeCarousel);

const questions = [
  {title:'What are you trying to achieve?', description:'Choose the goal that matters most to you right now.', options:[
    ['energy','More energy'], ['muscles','Build muscle'], ['sleep','Better sleep'], ['immune','Support my immune system']
  ]},
  {title:'How often do you exercise?', description:'Think about a typical week.', options:[
    ['none','0 days a week'], ['some','1–2 days a week'], ['regular','3 or more days a week']
  ]},
  {title:'Does any of this apply to you?', description:'You take medication, have a medical condition, are pregnant or breastfeeding, or are under 18.', options:[
    ['yes','Yes or I’m unsure'], ['no','None of these apply']
  ]}
];

const exerciseNotes = {
  none: 'If a healthcare professional recommends a supplement, look for a timing option that fits your daily routine.',
  some: 'If a healthcare professional recommends a supplement, look for a timing option you can follow on rest days too.',
  regular: 'If a healthcare professional recommends a supplement, use its timing guidance when planning around workouts.'
};

const dialog = document.querySelector('#dialog');
const dialogContent = document.querySelector('#dialog-content');
let step = 0;
let answers = [];
let fromResults = false;
let opener;
const suggestionKey = 'wellnest-supplement-suggestion';

function showDialog(label, title, body) {
  dialogContent.innerHTML = `<div class="dialog-top"><span class="eyebrow">${label}</span><button class="close" data-close aria-label="Close">×</button></div><h2 id="dialog-title" tabindex="-1">${title}</h2>${body}`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('h2').focus();
}

const accountLink = document.querySelector('.nav-account');
const signedInAccount = accountLink && import('./session.js').then(async session => {
  const {client, user} = await session.accountSession;
  if (!user) return null;
  import('./account-menu.js').then(({mountAccountMenu}) => {
    mountAccountMenu(client, user, {accountLink});
  }).catch(() => {});
  client.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') location.reload();
  });
  return {user, readActivity: session.readActivity, writeActivity: session.writeActivity};
}).catch(() => null);

if (document.querySelector('#library')) initializeLibrary();

const guideFavorite = document.querySelector('[data-guide-favorite]');
if (guideFavorite) {
  const name = guideFavorite.dataset.guideFavorite;
  const feedback = document.querySelector('[data-guide-favorite-status]');
  function updateGuideFavorite(saved) {
    guideFavorite.setAttribute('aria-pressed', String(saved));
    guideFavorite.querySelector('span').textContent = saved ? '★' : '☆';
  }
  signedInAccount?.then(account => {
    if (account) updateGuideFavorite(account.readActivity(account.user).supplements.includes(name));
  });
  guideFavorite.addEventListener('click', async () => {
    guideFavorite.disabled = true;
    try {
      const account = await signedInAccount;
      if (!account) {
        opener = guideFavorite;
        showDialog('FAVORITES', 'Sign in to save favorites', '<div class="dialog-actions"><a class="primary" href="profile.html">Open account</a></div>');
        return;
      }
      const saved = account.readActivity(account.user).supplements;
      const wasFavorite = saved.includes(name);
      account.writeActivity(account.user, {supplements: wasFavorite ? saved.filter(item => item !== name) : [...saved, name]});
      updateGuideFavorite(!wasFavorite);
      feedback.textContent = wasFavorite ? 'Removed from favorites.' : 'Added to favorites.';
    } catch {
      feedback.textContent = 'This browser could not save your favorites.';
    } finally {
      guideFavorite.disabled = false;
    }
  });
}

function bindActivitySave(label, save) {
  const action = dialogContent.querySelector('[data-save-activity]');
  const feedback = dialogContent.querySelector('[data-activity-status]');
  action.addEventListener('click', async () => {
    if (action.disabled) return;
    action.disabled = true;
    const account = await signedInAccount;
    try {
      if (!account) {
        feedback.textContent = 'Sign in to save this to your account.';
        feedback.append(' ', Object.assign(document.createElement('a'), {href: 'profile.html', textContent: 'Open account'}));
        return;
      }
      save(account);
      feedback.textContent = `${label} saved. View it in your account.`;
    } catch {
      feedback.textContent = 'This browser could not save your activity.';
    } finally {
      action.disabled = false;
    }
  });
}

function showDetails(entry, returnToResults) {
  fromResults = returnToResults;
  showDialog(escapeHtml(entry.category), escapeHtml(entry.name), `
    <p class="dialog-copy">${escapeHtml(entry.blurb)}</p>${badge(entry)}
    <div class="detail-block"><strong>When to take it</strong><p>${escapeHtml(entry.when)}</p></div>
    <div class="detail-block"><strong>What to watch for</strong><p>${escapeHtml(entry.caution)}</p></div>
    <a class="source" href="${escapeHtml(entry.source)}" target="_blank" rel="noopener noreferrer">Read the NIH guide ↗</a>
    <div class="dialog-actions"><button class="secondary" type="button" data-save-activity>Save supplement</button></div>
    <p class="dialog-copy" role="status" data-activity-status></p>
    ${fromResults ? '<div class="dialog-actions"><button class="text-button" data-results>← Back to results</button></div>' : ''}`);
  bindActivitySave(entry.name, ({user, readActivity, writeActivity}) => {
    const supplements = readActivity(user).supplements;
    writeActivity(user, {supplements: [...new Set([...supplements, entry.name])]});
  });
}

function showSuggestion() {
  showDialog('CONTACT US', 'Suggest a supplement', `
    <p class="dialog-copy">Save your suggestion here and come back to it anytime in this browser.</p>
    <form id="suggestion-form" class="suggestion-form">
      <label>Vitamin or supplement <input name="supplement" required maxlength="80" pattern=".*\\S.*"></label>
      <label>What would you like to learn? <textarea name="details" rows="3" maxlength="500" placeholder="For example, when is a good time to take it?"></textarea></label>
      <p class="dialog-copy" role="status" hidden></p>
      <div class="dialog-actions">
        <button class="text-button" type="button" data-close>Cancel</button>
        <button class="primary" type="submit">Save suggestion</button>
      </div>
    </form>`);
  const form = dialogContent.querySelector('#suggestion-form');
  try {
    const saved = JSON.parse(localStorage.getItem(suggestionKey));
    if (saved) {
      form.elements.supplement.value = saved.supplement ?? '';
      form.elements.details.value = saved.details ?? '';
    }
  } catch {
    // The form can still open when browser storage is unavailable.
  }
}

function showQuestion() {
  const question = questions[step];
  showDialog(`QUICK QUIZ · ${step + 1} OF ${questions.length}`, question.title, `
    <p class="dialog-copy">${question.description}</p>
    <form id="quiz-form"><div class="options" role="radiogroup" aria-labelledby="dialog-title">
      ${question.options.map(([value,label]) => `<label class="option"><input type="radio" name="answer" value="${value}" ${answers[step] === value ? 'checked' : ''} required>${label}</label>`).join('')}
    </div><div class="dialog-actions">
      <button type="button" class="text-button" ${step ? 'data-back' : 'data-close'}>${step ? '← Back' : 'Cancel'}</button>
      <button class="primary" type="submit">${step === questions.length - 1 ? 'See my matches' : 'Continue'} →</button>
    </div></form>`);
}

async function startQuiz(button, requestedGoal) {
  if (!dialog.open) opener = button?.matches('.nav-quiz-mobile') ? navToggle : button;
  const selectedGoal = requestedGoal ?? button?.dataset.quizGoal ?? opener?.dataset.quizGoal;
  const goal = questions[0].options.some(([value]) => value === selectedGoal) ? selectedGoal : '';
  const account = await signedInAccount;
  if (!account) {
    const params = new URLSearchParams({next: 'quiz'});
    if (goal) params.set('goal', goal);
    showDialog('QUICK QUIZ', 'Sign in to take the quiz', `
      <p class="dialog-copy">Use your Google account to continue. You’ll return to the quiz after signing in.</p>
      <div class="dialog-actions"><a class="primary" href="/profile.html?${escapeHtml(params.toString())}">Continue to sign in</a><button class="text-button" type="button" data-close>Keep browsing</button></div>`);
    return;
  }
  loadCatalog();
  step = 0;
  answers = goal ? [goal] : [];
  showQuestion();
}

function showResults() {
  fromResults = false;
  const [goal, exercise, needsReview] = answers;
  const matches = entries.filter(entry => entry.goals?.includes(goal));
  const body = needsReview === 'yes'
    ? '<p class="dialog-copy">A healthcare professional can check which supplements and timing are appropriate for you given your answer. You can still look up general information in the library.</p>'
    : `<p class="dialog-copy">Explore these entries for your goal. Check with a healthcare professional before starting a supplement.</p>
       ${matches.map(entry => `<article class="result"><h3>${escapeHtml(entry.name)}</h3>${badge(entry)}<p>${escapeHtml(entry.reason)}</p>${supplementDetailsLink(entry)}</article>`).join('') || '<p class="dialog-copy">There are no catalog matches for this goal right now.</p>'}
       <p class="dialog-copy">${exerciseNotes[exercise]}</p>`;
  showDialog('QUICK QUIZ RESULTS', needsReview === 'yes' ? 'Check with a professional' : 'Your supplement matches', `
    ${body}<div class="dialog-actions"><button class="text-button" data-restart>Retake quiz</button><a class="primary" data-library href="library.html">Browse library →</a>
    ${needsReview === 'yes' ? '' : '<button class="secondary" type="button" data-save-activity>Save quiz result</button>'}</div>
    <p class="dialog-copy" role="status" data-activity-status></p>`);
  if (needsReview !== 'yes') {
    const goalLabel = questions[0].options.find(([value]) => value === goal)?.[1] ?? '';
    bindActivitySave('Quiz result', ({user, writeActivity}) => {
      writeActivity(user, {quiz: {
        goal: goalLabel,
        supplements: matches.map(entry => entry.name),
        details: matches.map(({name, timing, reason, blurb}) => ({name, timing, reason, blurb}))
      }});
    });
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('button, a[data-library]');
  if (!button) return;
  if (button.hasAttribute('data-suggest')) {
    opener = button;
    showSuggestion();
  }
  if (button.matches('.quiz-open, [data-restart]')) {
    startQuiz(button);
  }
  if (button.hasAttribute('data-entry')) {
    const isResult = dialog.open;
    if (!isResult) opener = button;
    showDetails(entries[Number(button.dataset.entry)], isResult);
  }
  if (button.matches('[data-close], [data-library]')) dialog.close();
  if (button.hasAttribute('data-back')) {
    step -= 1;
    showQuestion();
  }
  if (button.hasAttribute('data-results') && fromResults) showResults();
});
dialog.addEventListener('submit', async event => {
  if (event.target.id === 'suggestion-form') {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    const status = form.querySelector('[role="status"]');
    status.hidden = false;
    try {
      localStorage.setItem(suggestionKey, JSON.stringify({
        supplement: data.get('supplement').trim(),
        details: data.get('details').trim()
      }));
      status.textContent = 'Your suggestion is saved in this browser.';
    } catch {
      status.textContent = 'This browser could not save your suggestion.';
    }
    return;
  }
  if (event.target.id !== 'quiz-form') return;
  event.preventDefault();
  answers[step] = new FormData(event.target).get('answer');
  if (step === questions.length - 1) {
    const form = event.target;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    await loadCatalog();
    if (dialog.open && form.isConnected) showResults();
  } else {
    step += 1;
    showQuestion();
  }
});
dialog.addEventListener('close', () => opener?.focus({preventScroll:true}));

const launchParams = new URLSearchParams(location.search);
if (launchParams.get('quiz') === '1') {
  const url = new URL(location.href);
  url.searchParams.delete('quiz');
  url.searchParams.delete('goal');
  history.replaceState(history.state, '', url);
  startQuiz(document.querySelector('.hero .quiz-open') ?? navToggle, launchParams.get('goal'));
}
