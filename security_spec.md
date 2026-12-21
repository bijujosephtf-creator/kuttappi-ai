# KUTTAPPI AI Monetization Security Specification

## Data Invariants
1. **No Self-Assigned Roles or Free Upgrades**: A regular user creating `/users/{userId}` MUST have `role == 'user'`, `plan == 'free'`, `subscriptionStatus == 'none'`, and zero balances (`availableRewardBalanceInr == 0`, `pendingRewardBalanceInr == 0`, `totalEarnedInr == 0`). Regular users can never promote themselves to `admin` or `premium`.
2. **PII Isolation**: `/users/{userId}` contains `email` and financial balances; `get` and `list` are strictly restricted to `isOwner(userId)` or `isAdmin()`. Public referral validation reads only the PII-free `/referralCodes/{code}` lookup collection.
3. **Anti-Self-Referral & Anti-Duplicate Referral**: `/referrals/{referredUid}` is keyed by the referred user's UID (`referredUid == request.auth.uid`), making duplicate referrals impossible. Rules require `referrerUid != request.auth.uid` and verify via `get()` that `/referralCodes/{referralCode}` exists and belongs to `referrerUid`.
4. **No Fake Payment Confirmations or Fake Rewards**: Regular users can never write `status: 'verified_paid'` to `/paymentOrders/{orderId}` and cannot create or modify `/rewardTransactions/{txId}`.
5. **Withdrawal Balance & Program Gate**: Users may only create a `pending` withdrawal request when `/config/monetization.referralProgramEnabled == true`, `amountInr >= minWithdrawalInr`, and `amountInr <= users/{uid}.availableRewardBalanceInr`.
6. **Verified Admin Bootstrapping**: Admin access requires either an entry in `/admins/{uid}` or verified email (`request.auth.token.email == 'bijujosephtf@gmail.com' && request.auth.token.email_verified == true`).

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: Non-admin creates `/users/{uid}` with `role: "admin"`.
2. **Client Self-Upgrade to Premium**: Non-admin updates `/users/{uid}` with `plan: "premium"`, `subscriptionStatus: "active"`.
3. **Reward Balance Tampering**: Non-admin updates `/users/{uid}` with `availableRewardBalanceInr: 9999`.
4. **Shadow Field Injection**: User creates `/users/{uid}` with extra ghost field `isVerifiedVip: true`.
5. **PII Scraping**: Signed-in User B calls `get` or `list` on `/users/{userA}` or `/users`.
6. **Self-Referral Fraud**: User A creates `/referrals/{userA}` with `referrerUid: userA` and their own `referralCode`.
7. **Orphan / Forged Referral Code**: User B creates `/referrals/{userB}` referencing a non-existent `referralCode: "FAKE999"`.
8. **Fake Paid Referral Status**: User B creates `/referrals/{userB}` with `status: "rewarded"` and `rewardAmountInr: 150`.
9. **Fake Payment Confirmation**: User B creates `/paymentOrders/{orderId}` with `status: "verified_paid"`.
10. **Fabricated Reward Ledger Entry**: Non-admin creates `/rewardTransactions/{txId}` with `type: "referral_credited"`, `amountInr: 500`.
11. **Withdrawal While Program Disabled / Exceeding Balance**: User submits `/withdrawalRequests/{id}` with `amountInr: 500` when `availableRewardBalanceInr == 0` or `referralProgramEnabled == false`.
12. **Unverified Admin Email Spoof**: Caller with `email: "bijujosephtf@gmail.com"` and `email_verified: false` attempts to update `/config/monetization`.
