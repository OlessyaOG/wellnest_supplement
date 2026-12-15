const origin = 'https://wellnestsupplement-three.vercel.app';
const escape = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

module.exports = function shareMeta({title, description, card, alt, route, type = 'website'}) {
  const properties = {
    'og:type': type,
    'og:site_name': 'Wellnest',
    'og:title': title,
    'og:description': description,
    ...(route ? {'og:url': origin + route} : {}),
    'og:image': `${origin}/social/${card}.jpg`,
    'og:image:type': 'image/jpeg',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': alt
  };
  return [
    ...Object.entries(properties).map(([name, value]) => `  <meta property="${name}" content="${escape(value)}">`),
    '  <meta name="twitter:card" content="summary_large_image">'
  ].join('\n');
};
