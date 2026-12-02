const picker = document.querySelector('#variant');
const blocks = document.querySelectorAll('[data-variant]');
const url = new URL(location.href);

function showVariant() {
  for (const block of blocks) block.hidden = block.dataset.variant !== picker.value;
}

if ([...picker.options].some(option => option.value === url.searchParams.get('v'))) {
  picker.value = url.searchParams.get('v');
}
showVariant();
picker.addEventListener('change', () => {
  showVariant();
  url.searchParams.set('v', picker.value);
  url.hash = 'banks';
  history.replaceState(null, '', url);
  document.querySelector('#banks').scrollIntoView({ block: 'nearest' });
});

for (const row of document.querySelectorAll('.info-row')) {
  row.addEventListener('click', () => document.getElementById(row.getAttribute('aria-controls')).showModal());
}
