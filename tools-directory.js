// Keep third-party previews unloaded until requested. Reopening preserves the editor session.
document.querySelectorAll('.tool-preview').forEach(details => {
  details.addEventListener('toggle', () => {
    if (!details.open) return;
    const button = details.querySelector('.external-embed-loader');
    const target = document.getElementById(button.dataset.embedTarget);
    if (!target.querySelector('iframe')) button.click();
  });
});
