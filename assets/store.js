const menu = document.querySelector('header button');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false);
    menu.focus();
  }
});

const portraits = document.querySelectorAll('.cast button');
portraits.forEach((portrait, index) => {
  portrait.addEventListener('click', () => {
    for (const button of portraits) button.setAttribute('aria-pressed', String(button === portrait));
    const faction = index < 5 ? 'D’Alliance' : 'The Hoard';
    document.querySelector('.stats strong').textContent = portrait.getAttribute('aria-label') + ' · ' + faction;
    document.querySelector('.stats span').textContent = portrait.dataset.classes;
  });
});
