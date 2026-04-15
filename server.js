const express = require('express');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const RESERVATION_MS = 20000;

app.use(express.json());
app.use(express.static('public'));

const items = [
  {
    id: 'DM-101',
    name: 'Desk Lamp',
    description: 'Warm LED lamp with USB charging port.',
    status: 'available',
    claimedBy: null,
    claimExpiresAt: null,
    claimToken: null,
    timer: null,
  },
  {
    id: 'DM-102',
    name: 'Mini Fridge',
    description: 'Compact fridge for snacks and drinks.',
    status: 'available',
    claimedBy: null,
    claimExpiresAt: null,
    claimToken: null,
    timer: null,
  },
  {
    id: 'DM-103',
    name: 'Desk Chair',
    description: 'Rolling chair with adjustable height.',
    status: 'available',
    claimedBy: null,
    claimExpiresAt: null,
    claimToken: null,
    timer: null,
  },
];

function publicItem(item) {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    status: item.status,
    claimedBy: item.claimedBy,
    claimExpiresAt: item.claimExpiresAt,
    claimToken: item.claimToken,
  };
}

function clearItemTimer(item) {
  if (item.timer) {
    clearTimeout(item.timer);
    item.timer = null;
  }
}

function releaseItem(item) {
  clearItemTimer(item);
  item.status = 'available';
  item.claimedBy = null;
  item.claimExpiresAt = null;
  item.claimToken = null;
}

function expireIfNeeded(item) {
  if (item.status === 'claimed' && item.claimExpiresAt && item.claimExpiresAt <= Date.now()) {
    releaseItem(item);
  }
}

function sweepExpiredClaims() {
  items.forEach(expireIfNeeded);
}

function findItem(id) {
  return items.find((item) => item.id === id);
}

function scheduleExpiry(item, claimToken) {
  clearItemTimer(item);
  item.timer = setTimeout(() => {
    if (item.status === 'claimed' && item.claimToken === claimToken && item.claimExpiresAt <= Date.now()) {
      releaseItem(item);
    }
  }, RESERVATION_MS + 50);
}

app.get('/api/items', (req, res) => {
  sweepExpiredClaims();
  res.json({ items: items.map(publicItem), reservationMs: RESERVATION_MS });
});

app.post('/api/items/:id/claim', (req, res) => {
  sweepExpiredClaims();

  const item = findItem(req.params.id);
  const buyerName = String(req.body?.buyerName || '').trim();

  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  if (!buyerName) {
    return res.status(400).json({ error: 'Buyer name is required.' });
  }

  if (item.status !== 'available') {
    return res.status(409).json({ error: 'Item is no longer available.', item: publicItem(item) });
  }

  const claimToken = crypto.randomUUID();
  item.status = 'claimed';
  item.claimedBy = buyerName;
  item.claimExpiresAt = Date.now() + RESERVATION_MS;
  item.claimToken = claimToken;
  scheduleExpiry(item, claimToken);

  res.json({ item: publicItem(item), reservationMs: RESERVATION_MS });
});

app.post('/api/items/:id/confirm', (req, res) => {
  sweepExpiredClaims();

  const item = findItem(req.params.id);
  const claimToken = String(req.body?.claimToken || '').trim();

  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  if (item.status !== 'claimed') {
    return res.status(409).json({ error: 'Only a claimed item can be confirmed.', item: publicItem(item) });
  }

  if (!claimToken || claimToken !== item.claimToken) {
    return res.status(403).json({ error: 'Claim confirmation token did not match.' });
  }

  clearItemTimer(item);
  item.status = 'sold';
  item.claimExpiresAt = null;
  item.claimToken = null;

  res.json({ item: publicItem(item) });
});

app.post('/api/items/:id/sold', (req, res) => {
  sweepExpiredClaims();

  const item = findItem(req.params.id);

  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  clearItemTimer(item);
  item.status = 'sold';
  item.claimedBy = null;
  item.claimExpiresAt = null;
  item.claimToken = null;

  res.json({ item: publicItem(item) });
});

app.listen(PORT, () => {
  console.log(`Dorm Marketplace MVP running on http://localhost:${PORT}`);
});