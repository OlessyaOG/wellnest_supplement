const icons = {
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
if (navToggle) {
  const navigation = navToggle.closest('nav');
  const goalMenu = navigation.querySelector('.nav-goals');
  const menuLabel = navToggle.querySelector('.nav-toggle-label');
  const mobile = matchMedia('(max-width: 720px)');

  function setMenuOpen(open) {
    navToggle.setAttribute('aria-expanded', String(open));
    menuLabel.textContent = open ? 'Close menu' : 'Open menu';
    if (!open) goalMenu.open = false;
  }

  navToggle.hidden = false;
  navToggle.addEventListener('click', () => setMenuOpen(navToggle.getAttribute('aria-expanded') === 'false'));
  mobile.addEventListener('change', () => setMenuOpen(false));
  document.addEventListener('click', event => {
    if (event.target.closest('dialog')) return;
    if (!navigation.contains(event.target)) setMenuOpen(false);
    else if (!goalMenu.contains(event.target)) goalMenu.open = false;
    if (mobile.matches && event.target.closest('.nav-actions a')) setMenuOpen(false);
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

async function submitToSupabase(path, payload) {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    method: 'POST',
    headers: {
      apikey: supabasePublishableKey,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('Supabase rejected the submission');
}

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
  newsletterForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (signup.disabled) return;
    clearNewsletterNotice();
    signup.disabled = true;
    signup.textContent = 'Signing up…';
    try {
      const data = new FormData(newsletterForm);
      await submitToSupabase('rpc/subscribe_to_newsletter', {
        subscriber_email: data.get('email').trim(),
        subscriber_first_name: data.get('first_name').trim(),
        subscriber_last_name: data.get('last_name').trim()
      });
      newsletterForm.reset();
      status.textContent = 'Thanks for signing up!';
      notice.classList.add('is-success');
    } catch {
      status.textContent = 'We couldn’t complete your sign-up. Please try again.';
    } finally {
      signup.disabled = false;
      signup.textContent = 'Sign up';
      dismiss.hidden = false;
    }
  });
}

const ods = 'https://ods.od.nih.gov/factsheets/';
const bundledSupplements = [
  {name:'Vitamin D', timing:'Morning', icon:'sun', color:'peach', category:'Vitamin', blurb:'Helps your body absorb calcium and supports bone health.', when:'Breakfast is a convenient option if it contains some fat, which helps absorption. Another meal with fat works too.', caution:'Check the amount in any multivitamin before adding more. Excess vitamin D can be harmful.', source:ods+'VitaminD-Consumer/', goals:['immune'], reason:'Vitamin D plays a role in normal immune function. Breakfast with some fat is one timing option.'},
  {name:'Magnesium', timing:'Flexible', icon:'sparkles', color:'lilac', category:'Mineral', blurb:'Supports normal muscle and nerve function.', when:'Choose a time you can stick with. Ask a pharmacist about spacing it from your medicines.', caution:'Supplemental magnesium can cause diarrhea and can interfere with some antibiotics. Ask a clinician first if you have kidney disease.', source:ods+'Magnesium-Consumer/', goals:['muscles'], reason:'Magnesium plays a role in normal muscle and nerve function.'},
  {name:'Omega-3', timing:'Flexible', icon:'drop', color:'green', category:'Fatty acid', blurb:'Provides fats found in fish, seafood, and some algae oils.', when:'Follow the product directions. A regular meal can make it easier to remember.', caution:'Ask a clinician before taking high-dose omega-3s, especially if you use anticoagulants.', source:ods+'Omega3FattyAcids-Consumer/'},
  {name:'Vitamin B12', timing:'Flexible', icon:'bolt', color:'blue', category:'Vitamin', blurb:'Supports healthy blood cells and normal nerve function.', when:'Pick a consistent time and follow the product directions.', caution:'Persistent fatigue can have many causes. A healthcare professional can help determine whether B12 testing is appropriate.', source:ods+'VitaminB12-Consumer/', goals:['energy'], reason:'Low B12 can contribute to fatigue. Extra B12 offers no energy benefit when your intake is already adequate.'},
  {name:'Melatonin', timing:'Evening', icon:'moon', color:'lilac', category:'Hormone', blurb:'Involved in the body’s sleep–wake cycle.', when:'Timing depends on the sleep issue. Ask a clinician or pharmacist about whether and when to use it.', caution:'It can cause drowsiness and interact with medicines. Evidence for long-term use and chronic insomnia is limited.', source:'https://www.nccih.nih.gov/health/melatonin-what-you-need-to-know', goals:['sleep'], reason:'Melatonin is involved in sleep timing. Its suitability depends on the sleep issue.'},
  {name:'Vitamin C', timing:'Flexible', icon:'shield', color:'pink', category:'Vitamin', blurb:'Supports immune function and helps the body make collagen.', when:'Follow the product directions and choose a convenient time.', caution:'High intakes can cause digestive upset. Discuss supplements with your care team if you’re receiving cancer treatment.', source:ods+'VitaminC-Consumer/', goals:['immune'], reason:'Vitamin C contributes to normal immune function.'},
  {name:'Calcium', timing:'Flexible', icon:'shield', color:'peach', category:'Mineral', blurb:'Helps build and maintain bones and teeth.', when:'Take calcium carbonate with food. Calcium citrate can be taken with or without food.', caution:'Consider calcium from food first. Calcium supplements can interfere with medicines such as levothyroxine.', source:ods+'Calcium-Consumer/'},
  {name:'Iron', timing:'Flexible', icon:'drop', color:'pink', category:'Mineral', blurb:'Helps red blood cells carry oxygen around the body.', when:'Follow your clinician’s directions if iron was recommended. Calcium may interfere with absorption.', caution:'Check with a clinician before starting iron. Too much iron can be harmful, especially to children.', source:ods+'Iron-Consumer/'},
  {name:'Zinc', timing:'Flexible', icon:'shield', color:'green', category:'Mineral', blurb:'Supports normal immune function and wound healing.', when:'Ask a pharmacist about spacing zinc from certain antibiotics.', caution:'High intakes over time can lower copper levels.', source:ods+'Zinc-Consumer/'},
  {name:'Folate (Vitamin B9)', timing:'Flexible', icon:'sprout', color:'green', category:'Vitamin', blurb:'Helps the body make DNA and supports normal cell division.', when:'Follow the label or any schedule provided by your care team.', caution:'High amounts of folic acid can hide signs of a vitamin B12 deficiency.', source:ods+'Folate-Consumer/'},
  {name:'Iodine', timing:'Flexible', icon:'drop', color:'blue', category:'Mineral', blurb:'Helps the thyroid make hormones.', when:'If iodine was recommended, follow the product directions or your care team’s schedule.', caution:'Too much iodine can affect thyroid function. Check with your care team if you have thyroid disease.', source:ods+'Iodine-Consumer/'},
  {name:'Selenium', timing:'Flexible', icon:'sparkles', color:'peach', category:'Mineral', blurb:'Supports thyroid function and helps protect cells from damage.', when:'Follow the label and check whether your multivitamin already contains selenium.', caution:'Excess selenium can cause hair loss and brittle nails.', source:ods+'Selenium-Consumer/'},
  {name:'Vitamin A', timing:'Flexible', icon:'sun', color:'peach', category:'Vitamin', blurb:'Supports healthy vision and normal immune function.', when:'Follow the product directions if a supplement is appropriate for you.', caution:'High amounts of preformed vitamin A can be harmful, especially during pregnancy.', source:ods+'VitaminA-Consumer/'},
  {name:'Vitamin K', timing:'Flexible', icon:'shield', color:'green', category:'Vitamin', blurb:'Helps your blood clot normally and supports bone health.', when:'If you take warfarin, ask your care team before changing your vitamin K intake.', caution:'Sudden changes in vitamin K intake can affect how warfarin works.', source:ods+'VitaminK-Consumer/'},
  {name:'Vitamin E', timing:'Flexible', icon:'drop', color:'pink', category:'Vitamin', blurb:'Acts as an antioxidant that helps protect cells from damage.', when:'Follow the label if a supplement is appropriate for you.', caution:'High-dose supplements can increase bleeding risk, especially with medicines that affect clotting.', source:ods+'VitaminE-Consumer/'},
  {name:'Riboflavin (Vitamin B2)', timing:'Flexible', icon:'bolt', color:'blue', category:'Vitamin', blurb:'Helps your body turn food into energy.', when:'Follow the directions on the product label.', caution:'Check for overlap if you already take a multivitamin or B-complex supplement.', source:ods+'riboflavin-Consumer/'}
];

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

const badge = entry => `<span class="badge ${entry.timing.toLowerCase()}">${icon(timing[entry.timing])}${entry.timing}</span>`;
function initializeLibrary() {
  const search = document.querySelector('#search');
  const cards = document.querySelector('#cards');
  const filterButtons = document.querySelector('#filter-buttons');
  let filter = 'All';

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
        <div class="card-bottom"><small>${escapeHtml(entry.category)}</small><button class="text-button" data-entry="${entries.indexOf(entry)}" aria-label="View details for ${escapeHtml(entry.name)}">View details →</button></div>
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
  cards.addEventListener('click', event => {
    if (event.target.closest('[data-reset]')) {
      search.value = '';
      filter = 'All';
      renderLibrary();
      search.focus();
    }
  });
  renderLibrary();
}

if (document.querySelector('#library')) loadCatalog().then(initializeLibrary);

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

function showDetails(entry, returnToResults) {
  fromResults = returnToResults;
  showDialog(escapeHtml(entry.category), escapeHtml(entry.name), `
    <p class="dialog-copy">${escapeHtml(entry.blurb)}</p>${badge(entry)}
    <div class="detail-block"><strong>When to take it</strong><p>${escapeHtml(entry.when)}</p></div>
    <div class="detail-block"><strong>What to watch for</strong><p>${escapeHtml(entry.caution)}</p></div>
    <a class="source" href="${escapeHtml(entry.source)}" target="_blank" rel="noopener noreferrer">Read the NIH guide ↗</a>
    ${fromResults ? '<div class="dialog-actions"><button class="text-button" data-results>← Back to results</button></div>' : ''}`);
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

function showResults() {
  fromResults = false;
  const [goal, exercise, needsReview] = answers;
  const matches = entries.filter(entry => entry.goals?.includes(goal));
  const body = needsReview === 'yes'
    ? '<p class="dialog-copy">A healthcare professional can check which supplements and timing are appropriate for you given your answer. You can still look up general information in the library.</p>'
    : `<p class="dialog-copy">Explore these entries for your goal. Check with a healthcare professional before starting a supplement.</p>
       ${matches.map(entry => `<article class="result"><h3>${escapeHtml(entry.name)}</h3>${badge(entry)}<p>${escapeHtml(entry.reason)}</p><button class="text-button" data-entry="${entries.indexOf(entry)}" aria-label="View details for ${escapeHtml(entry.name)}">View details →</button></article>`).join('') || '<p class="dialog-copy">There are no catalog matches for this goal right now.</p>'}
       <p class="dialog-copy">${exerciseNotes[exercise]}</p>`;
  showDialog('QUICK QUIZ RESULTS', needsReview === 'yes' ? 'Check with a professional' : 'Your supplement matches', `
    ${body}<div class="dialog-actions"><button class="text-button" data-restart>Retake quiz</button><a class="primary" data-library href="library.html">Browse library →</a></div>`);
}

document.addEventListener('click', event => {
  const button = event.target.closest('button, a[data-library]');
  if (!button) return;
  if (button.hasAttribute('data-suggest')) {
    opener = button;
    showSuggestion();
  }
  if (button.matches('.quiz-open, [data-restart]')) {
    loadCatalog();
    if (!dialog.open) opener = button;
    step = 0;
    const goal = button.dataset.quizGoal ?? opener?.dataset.quizGoal;
    answers = goal ? [goal] : [];
    showQuestion();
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
