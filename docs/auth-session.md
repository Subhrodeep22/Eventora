# Authentication Session Persistence

Eventora stores the authenticated user and JWT access token in `localStorage` under `eventora.auth.session`. The session contains only the access token and the safe user profile returned by the backend.

The frontend decodes JWT payload claims only for a local expiration check. It does not verify the JWT signature or establish backend authorization. The backend remains the authoritative security boundary for every protected operation.

Because `localStorage` is readable by JavaScript, a cross-site scripting (XSS) vulnerability could expose or misuse a persisted access token. The application therefore should continue to apply strict rendering practices, avoid unsafe HTML rendering, and keep dependencies and CSP reviewed. A future HTTP-only cookie/refresh-token architecture could reduce XSS exposure, but was not introduced in this step.

Passwords are never stored in context state or `localStorage`.
