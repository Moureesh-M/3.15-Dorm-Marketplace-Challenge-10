# Dorm Marketplace MVP PRD

## Scope Cut
1. Payments are not built because checkout would add payment processing, receipts, and failure handling that are outside the MVP goal.
2. User accounts and authentication are not built because the MVP only needs a simple demo flow, not identity management.
3. Messaging or notifications are not built because they would add asynchronous delivery and inbox state that is unnecessary for validating the claim flow.

## MVP Features
1. Listing items with unique IDs.
2. Viewing item details and availability.
3. Claiming items and updating state in real time.

## Acceptance Criteria: Claim Flow
1. Given an item is available, when a buyer claims it, then the item switches to reserved state and no other buyer can claim it at the same time.
2. Given a buyer reserved an item but did not confirm it before the timer ends, when the timer expires, then the item returns to available state automatically.
3. Given a seller decides to end the listing, when the seller marks the item as sold, then the item becomes unavailable and claim actions are blocked.

## Scenario Handling
### Concurrency
The claim endpoint checks item state and updates it synchronously on the server before any response is returned. Only the first claim request can move an available item into reserved state.

### Ghost Buyer
Every claim starts a short reservation timer. If the buyer does not confirm before expiry, the server releases the item back to available state.

### Hallway Sale
The seller override endpoint marks the item as sold immediately. The UI then shows the item as sold and removes claim actions.