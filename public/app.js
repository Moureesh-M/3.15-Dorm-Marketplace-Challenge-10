const itemsGrid = document.getElementById('itemsGrid');
const buyerNameInput = document.getElementById('buyerName');
const refreshButton = document.getElementById('refreshButton');
const statusSummary = document.getElementById('statusSummary');

let state = {
  items: [],
  reservationMs: 20000,
  loading: false,
  error: '',
};

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatTimeLeft(expiresAt) {
  if (!expiresAt) {
    return '';
  }

  const timeLeft = Math.max(0, expiresAt - Date.now());
  const seconds = Math.ceil(timeLeft / 1000);
  return seconds === 1 ? '1 second left' : `${seconds} seconds left`;
}

function statusLabel(item) {
  if (item.status === 'available') {
    return 'Available';
  }

  if (item.status === 'claimed') {
    return `Reserved by ${item.claimedBy} · ${formatTimeLeft(item.claimExpiresAt)}`;
  }

  return 'Sold';
}

function visibleCounts(items) {
  return items.reduce(
    (counts, item) => {
      counts[item.status] += 1;
      return counts;
    },
    { available: 0, claimed: 0, sold: 0 }
  );
}

function render() {
  const { items, loading, error } = state;
  const counts = visibleCounts(items);

  refreshButton.disabled = loading;
  statusSummary.textContent = `${counts.available} available · ${counts.claimed} reserved · ${counts.sold} sold${error ? ` · ${error}` : ''}`;

  itemsGrid.innerHTML = items
    .map((item) => {
      const claimButton = item.status === 'available'
        ? `<button data-action="claim" data-id="${item.id}">Claim item</button>`
        : '';
      const confirmButton = item.status === 'claimed'
        ? `<button data-action="confirm" data-id="${item.id}" class="secondary">Confirm claim</button>`
        : '';
      const sellButton = item.status !== 'sold'
        ? `<button data-action="sold" data-id="${item.id}" class="secondary">Mark as sold</button>`
        : '';

      return `
        <article class="card" data-id="${item.id}">
          <div class="badge ${item.status}">${escapeHtml(statusLabel(item))}</div>
          <h3>${escapeHtml(item.id)} · ${escapeHtml(item.name)}</h3>
          <p class="meta">${escapeHtml(item.description)}</p>
          <div class="actions">
            ${claimButton}
            ${confirmButton}
            ${sellButton}
          </div>
          <p class="message">${escapeHtml(item.message || '')}</p>
        </article>
      `;
    })
    .join('');
}

async function loadItems() {
  state.loading = true;
  state.error = '';
  render();

  try {
    const response = await fetch('/api/items');
    const data = await response.json();
    state.items = data.items.map((item) => ({ ...item, message: '' }));
    state.reservationMs = data.reservationMs;
  } catch (error) {
    state.error = 'Failed to load items.';
  } finally {
    state.loading = false;
    render();
  }
}

async function postAction(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Action failed.');
  }

  return data;
}

function patchItem(itemId, updater) {
  state.items = state.items.map((item) => (item.id === itemId ? updater(item) : item));
}

async function handleClaim(itemId) {
  const buyerName = buyerNameInput.value.trim();

  if (!buyerName) {
    state.error = 'Enter a buyer name before claiming.';
    render();
    return;
  }

  try {
    const data = await postAction(`/api/items/${itemId}/claim`, { buyerName });
    patchItem(itemId, () => ({ ...data.item, message: `Claimed by ${buyerName}. Confirmation timer started.` }));
    state.error = '';
  } catch (error) {
    patchItem(itemId, (item) => ({ ...item, message: error.message }));
  }

  render();
}

async function handleConfirm(itemId) {
  const item = state.items.find((current) => current.id === itemId);

  if (!item?.claimToken) {
    patchItem(itemId, (current) => ({ ...current, message: 'No live claim token found for this item.' }));
    render();
    return;
  }

  try {
    const data = await postAction(`/api/items/${itemId}/confirm`, { claimToken: item.claimToken });
    patchItem(itemId, () => ({ ...data.item, message: 'Claim confirmed. Item is sold.' }));
    state.error = '';
  } catch (error) {
    patchItem(itemId, (current) => ({ ...current, message: error.message }));
  }

  render();
}

async function handleSellerOverride(itemId) {
  try {
    const data = await postAction(`/api/items/${itemId}/sold`, {});
    patchItem(itemId, () => ({ ...data.item, message: 'Seller override applied. Item is marked sold.' }));
    state.error = '';
  } catch (error) {
    patchItem(itemId, (current) => ({ ...current, message: error.message }));
  }

  render();
}

itemsGrid.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');

  if (!button) {
    return;
  }

  const { action, id } = button.dataset;

  if (action === 'claim') {
    handleClaim(id);
  }

  if (action === 'confirm') {
    handleConfirm(id);
  }

  if (action === 'sold') {
    handleSellerOverride(id);
  }
});

refreshButton.addEventListener('click', loadItems);

setInterval(() => {
  state.items = state.items.map((item) => {
    if (item.status !== 'claimed' || !item.claimExpiresAt) {
      return item;
    }

    if (item.claimExpiresAt <= Date.now()) {
      return { ...item, status: 'available', claimedBy: null, claimExpiresAt: null, claimToken: null, message: 'Claim expired and item is available again.' };
    }

    return item;
  });

  render();
}, 1000);

setInterval(loadItems, 4000);

loadItems();