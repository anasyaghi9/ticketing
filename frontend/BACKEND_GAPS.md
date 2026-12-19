# Backend gaps

Found while integrating with `anasyaghi9/ticketing` (`main`, commit d8ab7ba). The frontend does not work around these; features that depend on them are hidden or labelled.

## Blocks production use
1. **CORS is not configured.** A browser app on another origin cannot call the API. Add `django-cors-headers` with an explicit allowlist (no wildcard). Local dev uses the Vite proxy instead.
2. **No HTTPS API hostname.** The demo runs on plain HTTP; an HTTPS frontend cannot call it (mixed content). Put the API behind a real HTTPS domain first.

## Missing capabilities (frontend limits as a result)
3. **No "my events" endpoint, and events don't expose their organizer.** The organizer page lists all upcoming events; edit/seat actions are rejected by the server for events the user does not own.
4. **No organizer reporting:** no sales, revenue, attendee or booking lists per event. No analytics UI was built.
5. **No payment status endpoint.** After `202 {"status":"processing"}` the UI says "processing" and asks the user to refresh My bookings. It does not poll. A `GET /payments/<reference>/` (or a payment field on bookings) would allow a real confirmation screen, and would make `failed` and `refund_required` visible.
6. **No booking detail endpoint**, so there is no `/bookings/:id` route; bookings are shown as cards.
7. **No logout / refresh-token revocation.** "Sign out" only clears the client session.
8. **JWTs are returned in JSON.** The frontend keeps the access token in memory and the refresh token in `sessionStorage` (tab-scoped). This is not XSS-proof. An HttpOnly, Secure, SameSite cookie for the refresh token would be better, and needs a backend change.
9. **No event images, categories, search or date filters.** Only `page` and `page_size` exist. The events page filters the loaded page client-side and says so.
10. **No profile update endpoint.** Profile is read-only.
11. **Payment gateway is a simulator** (`4242424242424242` succeeds). Not for real customers. No real email provider.
12. **Django admin/superuser:** the API role enum is only `attendee | organizer`; no admin UI was built.
