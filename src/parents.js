// Start-screen extras for parents: disclaimer and share dialogs.
import { t } from './i18n.js';
const $ = (id) => document.getElementById(id);

for (const [btn, dlg] of [['discBtn', 'discDlg'], ['shareBtn', 'shareDlg']]) {
  const d = $(dlg);
  $(btn).addEventListener('click', () => d.showModal());
  d.querySelector('.dlg-x').addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
}

const tabs = [...document.querySelectorAll('.share-tabs button')];
const panes = [...document.querySelectorAll('.share-pane')];
tabs.forEach((tab, i) => tab.addEventListener('click', () => {
  tabs.forEach((x, k) => x.classList.toggle('on', k === i));
  panes.forEach((p, k) => { p.hidden = k !== i; });
}));

const url = 'https://marzouka-kids.github.io/happy-town/';
$('shareGo').addEventListener('click', async () => {
  if (navigator.share) {
    try { await navigator.share({ title: t('Happy Town'), url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); } catch (e) { return; } // the link is written below the button
  $('shareGo').textContent = t('✓ Link copied');
  setTimeout(() => { $('shareGo').textContent = t('Share link'); }, 2000);
});
