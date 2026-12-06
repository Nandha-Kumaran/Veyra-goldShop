(() => {
  const $ = s => document.querySelector(s);
  const inr = n => '₹' + Number(n).toLocaleString('en-IN');
  const when = iso => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  function show(r) {
    if (!r || !r.k22) { $('#now').textContent = "The rate service isn't answering right now."; return; }
    const rate = `${inr(r.k22)} a gram for 22K${r.k24 ? ` and ${inr(r.k24)} for 24K` : ''}`;
    $('#now').textContent = r.source === 'shop'
      ? `The website shows your Chennai rate for today: ${rate}, saved ${when(r.updated)}.`
      : `You haven't set today's Chennai rate yet. The website shows ${r.source === 'chennai' ? 'the Chennai rate from the rate feed' : 'an estimate from the market rate'}: ${rate}, updated ${when(r.updated)}.`;
  }
  function msg(text, ok) { const m = $('#msg'); m.textContent = text; m.classList.toggle('ok', !!ok); }
  async function send(body) {
    const pin = $('#pin').value.trim();
    if (!pin) { msg('Enter the shop PIN.'); $('#pin').focus(); return; }
    const res = await fetch('/api/admin-rate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin, ...body }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { msg(data.error || 'Something went wrong. Please try again.'); return; }
    show(data); msg(body.action === 'set' ? 'Saved. The website now shows your Chennai rate.' : 'Done. Your rate for today is cleared.', true);
  }
  $('#rateForm').addEventListener('submit', e => {
    e.preventDefault();
    const k22 = Number($('#k22').value);
    if (!(k22 >= 1000 && k22 <= 100000)) { msg('Enter a rate between ₹1,000 and ₹1,00,000 a gram.'); $('#k22').focus(); return; }
    const k24v = $('#k24').value.trim(), k24 = k24v ? Number(k24v) : undefined;
    if (k24 !== undefined && !(k24 >= 1000 && k24 <= 100000)) { msg('Enter a 24K rate between ₹1,000 and ₹1,00,000 a gram, or leave it empty.'); $('#k24').focus(); return; }
    send({ action: 'set', k22, k24 });
  });
  $('#clear').addEventListener('click', () => send({ action: 'clear' }));
  fetch('/api/rate', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(show).catch(() => show(null));
})();
