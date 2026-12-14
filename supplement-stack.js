const periods = [['morning', 'Morning'], ['day', 'Day'], ['evening', 'Evening']];

export function supplementLink(name) {
  const link = document.createElement('a');
  link.href = '/library.html?q=' + encodeURIComponent(name);
  link.textContent = name;
  return link;
}

export function renderStack(container, stack, onRemove) {
  container.replaceChildren();
  for (const [key, title] of periods) {
    const names = stack?.[key];
    if (!names?.length) continue;
    const group = document.createElement('section');
    group.className = 'stack-period';
    const heading = document.createElement('h3');
    heading.textContent = title;
    const list = document.createElement('ul');
    list.className = 'stack-items';
    for (const name of names) {
      const item = document.createElement('li');
      item.append(supplementLink(name));
      if (onRemove) {
        const remove = document.createElement('button');
        remove.className = 'text-button';
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.setAttribute('aria-label', `Remove ${name} from ${title.toLowerCase()}`);
        remove.addEventListener('click', () => onRemove(key, name));
        item.append(remove);
      }
      list.append(item);
    }
    group.append(heading, list);
    container.append(group);
  }
  return container.children.length > 0;
}
