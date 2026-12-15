# HKUST Alumni App — User Stories, Screen Recordings & Visual Flow Guide

**Companion to:** [HKUST Alumni Android App — Technical Reverse-Engineering & Native Swift Recreation Guide](./hkust-alumni-android-analysis.md)  
**Artifact analysed:** `Alumni_APP_v3-0-20-26032301.apk` / `Alumni_APP_v3-0-20-26032301/` · **Date:** 15 Dec 2026

> **What is in this document?** Twenty original app stories plus Wallet, Path Advisor and Ask Alumni. Each original story includes **acceptance criteria**, a **screen recording (MP4)** with poster image, the **step-by-step route/taps** used in the recording, and **related UI screenshots**.
>
> **Source of visuals:** Screen recordings and screenshots are scripted walkthroughs rendered from high-fidelity UI reconstructions built from the app's decompiled React Native layout/styles, its extracted image assets and live public API data (news, onboarding, offers, home config, transit, etc.). They are not captures from a running device or authenticated account. Where content requires login or the live API was empty (events, notifications, jobs, coupons, facility timeslots), representative sample data is shown and noted in the story.

## Route & Recording Index

All recordings are silent **H.264 MP4** videos at **780×1800 (390×900 @2x), 10 fps**, with a footer caption showing the route number, action and step progress. Tap ripples indicate the control tapped.

| # | User story | Route / recording | Duration | Video | Poster |
|---|---|---|---|---|---|
| US-01 | First launch & onboarding | `route-01-launch-onboarding` | 6.5s | [MP4](./recordings/route-01-launch-onboarding.mp4) | [WebP](./recordings/posters/route-01-launch-onboarding.webp) |
| US-02 | Forced version update gate | `route-02-update-gate` | 4.6s | [MP4](./recordings/route-02-update-gate.mp4) | [WebP](./recordings/posters/route-02-update-gate.webp) |
| US-03 | Maintenance mode & automatic recovery | `route-03-maintenance` | 6.3s | [MP4](./recordings/route-03-maintenance.mp4) | [WebP](./recordings/posters/route-03-maintenance.webp) |
| US-04 | Authentication & first-login privacy consent | `route-04-authentication` | 10.2s | [MP4](./recordings/route-04-authentication.mp4) | [WebP](./recordings/posters/route-04-authentication.webp) |
| US-05 | Home discovery: popups, highlights & news | `route-05-home-discovery` | 12.8s | [MP4](./recordings/route-05-home-discovery.mp4) | [WebP](./recordings/posters/route-05-home-discovery.webp) |
| US-06 | Finding an event and completing registration | `route-06-happenings-registration` | 16.6s | [MP4](./recordings/route-06-happenings-registration.mp4) | [WebP](./recordings/posters/route-06-happenings-registration.webp) |
| US-07 | Checking USTransit schedules | `route-07-ustransit` | 8.3s | [MP4](./recordings/route-07-ustransit.mp4) | [WebP](./recordings/posters/route-07-ustransit.webp) |
| US-08 | Library access & subscription application | `route-08-library-subscription` | 8.2s | [MP4](./recordings/route-08-library-subscription.mp4) | [WebP](./recordings/posters/route-08-library-subscription.webp) |
| US-09 | Job Board search, filter & job detail | `route-09-job-board` | 7.8s | [MP4](./recordings/route-09-job-board.mp4) | [WebP](./recordings/posters/route-09-job-board.webp) |
| US-10 | In-app notifications & deep routing | `route-10-notifications` | 6.1s | [MP4](./recordings/route-10-notifications.mp4) | [WebP](./recordings/posters/route-10-notifications.webp) |
| US-11 | Profile settings, push preferences & passcode app lock | `route-11-me-settings-applock` | 14.4s | [MP4](./recordings/route-11-me-settings-applock.mp4) | [WebP](./recordings/posters/route-11-me-settings-applock.webp) |
| US-12 | Legal pages, privacy policy & logout | `route-12-account-legal-logout` | 10.8s | [MP4](./recordings/route-12-account-legal-logout.mp4) | [WebP](./recordings/posters/route-12-account-legal-logout.webp) |
| US-13 | Alumni eCard, card carousel & dynamic QR code | `route-13-ecard` | 8.2s | [MP4](./recordings/route-13-ecard.mp4) | [WebP](./recordings/posters/route-13-ecard.webp) |
| US-14 | Savings: alumni offers, campus offers & coupons | `route-14-savings-offers` | 13.6s | [MP4](./recordings/route-14-savings-offers.mp4) | [WebP](./recordings/posters/route-14-savings-offers.webp) |
| US-15 | Parking privileges & QR/barcode display | `route-15-parking` | 4.5s | [MP4](./recordings/route-15-parking.mp4) | [WebP](./recordings/posters/route-15-parking.webp) |
| US-16 | Sports facilities booking | `route-16-facilities-booking` | 8.1s | [MP4](./recordings/route-16-facilities-booking.mp4) | [WebP](./recordings/posters/route-16-facilities-booking.webp) |
| US-17 | WebView utility links | `route-17-webviews` | 8.6s | [MP4](./recordings/route-17-webviews.mp4) | [WebP](./recordings/posters/route-17-webviews.webp) |
| US-18 | Forced profile photo upload | `route-18-upload-profile-photo` | 7.8s | [MP4](./recordings/route-18-upload-profile-photo.mp4) | [WebP](./recordings/posters/route-18-upload-profile-photo.webp) |
| US-19 | External event registration hand-off | `route-19-external-event` | 4.1s | [MP4](./recordings/route-19-external-event.mp4) | [WebP](./recordings/posters/route-19-external-event.webp) |
| US-20 | Applying for sports facilities access | `route-20-sports-access-apply` | 9.7s | [MP4](./recordings/route-20-sports-access-apply.mp4) | [WebP](./recordings/posters/route-20-sports-access-apply.webp) |
| US-21 | [Alumni eCard in Wallet](#us-21--alumni-ecard-in-wallet) | /stories#wallet | Four steps | US-13 baseline | [Native previews](./previews/wallet/) |
| US-22 | [Path Advisor](#us-22--path-advisor) | /stories#path-advisor | Four steps | [Home](./screenshots/06-home.webp) | [Native previews](./previews/path-advisor/) |
| US-23 | Ask Alumni | /stories#ask-alumni | Seven steps | [Happenings](./recordings/scrub/ask-alumni.mp4) | [Native previews](./previews/ask-alumni/) |

**FFprobe summary:** each video is H.264 / yuv420p / 780×1800 / 10 fps, `+faststart` for streaming; posters are WebP frames with the caption bar.

---

## Personas

| Persona | Description | Stories |
|---|---|---|
| Prospective / logged-out user | Browsing public content, logging in for the first time | US-01, US-02, US-03, US-04, US-13 (FAB gate), US-17 |
| Alumni member | Signed-in alumnus using Home, eCard, subscriptions, savings, parking | US-05, US-08, US-10, US-11, US-12, US-13, US-14, US-15, US-17, US-18 |
| Event attendee | Browsing Happenings and registering/paying for events | US-05, US-06, US-10, US-19 |
| Job seeker | Browsing and filtering alumni job postings | US-09 |
| Commuter | Checking USTransit minibus/bus schedules | US-07 |
| Sports facility user | Applying for sports access and booking facilities | US-16, US-20 |

---

## Stories, Videos & Related Screens

### US-01 — First launch & onboarding

**Route:** `route-01-launch-onboarding` · **Recording length:** 6.5s · **Persona:** New app user (logged out)

**User story:**  
> As a new user, I want a short guided onboarding that introduces the Alumni eCard, Library & Sports, Savings and Job Board, so that I understand the app's value before reaching Home.

**Acceptance criteria:**

- Splash shows the HKUST logo and runs version check → system status → onboarding flag → session check.
- If `@DONE_ONBOARD` is not `"done"` and `/app/onboarding-screens` returns slides, the onboarding carousel opens (full-screen slide images resolved via `/app/assets/id`).
- Only the final slide shows **GET STARTED**; tapping it stores `@DONE_ONBOARD = "done"` and replaces the root with Home.
- If the onboarding list is empty, the app goes straight to Home.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-01-launch-onboarding.webp">
  <source src="./recordings/route-01-launch-onboarding.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-01-launch-onboarding.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-01-launch-onboarding.mp4) · [Open poster](./recordings/posters/route-01-launch-onboarding.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [01-splash.webp](./screenshots/01-splash.webp) | Launch app — Splash runs version, system, onboarding & session checks | Start |
| 2 | [03-onboarding.webp](./screenshots/03-onboarding.webp) | Swipe onboarding slides — tap GET STARTED on the last slide | Slide in (push) |
| 3 | [06-home.webp](./screenshots/06-home.webp) | Onboarding marked done — Home opens | Slide in (push) |

**Related screenshots:**

| <img src="./screenshots/01-splash.webp" alt="Splash" width="180"> | <img src="./screenshots/03-onboarding.webp" alt="Onboarding slide 4 with GET STARTED" width="180"> | <img src="./screenshots/06-home.webp" alt="Home after onboarding" width="180"> |
|---|---|---|
| Splash | Onboarding slide 4 with GET STARTED | Home after onboarding |

**APIs & data touched:**

- `GET /app/settings/supported-versions`
- `GET /app/settings/system-status`
- `GET /app/onboarding-screens`
- `GET /app/assets/id?asset_id=`

**Notes / parity caveats:** Live onboarding screens: Alum eCard, Library and Sports, Savings, Job Board. Slide artwork is fetched from the public API and embedded as data URIs.

---

### US-02 — Forced version update gate

**Route:** `route-02-update-gate` · **Recording length:** 4.6s · **Persona:** App user on an unsupported build

**User story:**  
> As the app owner, I want unsupported app versions to be blocked with an update prompt, so that users stay on a compatible and secure release.

**Acceptance criteria:**

- Splash compares `DeviceInfo.getVersion()` + `Platform.OS` against `/app/settings/supported-versions`.
- If no entry matches and `config.env === "prod"`, a non-cancelable native alert appears: “New version available / Please update app to new version to continue”.
- **Update** opens the App Store (`id1435768421`) or Play Store (`hk.ust.alum`). **Cancel** exits the app on Android (no-op on iOS).
- If a matching entry exists, its `host` becomes the active API base and launch continues.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-02-update-gate.webp">
  <source src="./recordings/route-02-update-gate.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-02-update-gate.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-02-update-gate.mp4) · [Open poster](./recordings/posters/route-02-update-gate.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [01-splash.webp](./screenshots/01-splash.webp) | Splash calls /app/settings/supported-versions | Start |
| 2 | [02-update-alert.webp](./screenshots/02-update-alert.webp) | Version not listed → blocking Update alert (Update / Cancel) | Fade |

**Related screenshots:**

| <img src="./screenshots/01-splash.webp" alt="Splash version check" width="180"> | <img src="./screenshots/02-update-alert.webp" alt="Blocking update alert" width="180"> |
|---|---|
| Splash version check | Blocking update alert |

**APIs & data touched:**

- `GET /app/settings/supported-versions`

**Notes / parity caveats:** At analysis time (15 Dec 2026), Android 3.0.20 is still listed in `supported_versions`, so the current build proceeds normally.

---

### US-03 — Maintenance mode & automatic recovery

**Route:** `route-03-maintenance` · **Recording length:** 6.3s · **Persona:** App user during backend downtime

**User story:**  
> As an app user, I want a clear maintenance screen when the service is unavailable, and automatic recovery when it returns, so that I know what is happening and do not get stuck.

**Acceptance criteria:**

- If `/app/settings/system-status` returns 200 with `data.system_status === false`, launch replaces the root with the Maintenance page.
- Maintenance shows the maintenance illustration, “Oops…”, “Our system is currently under maintenance, please come back later.”
- If `@ECARD_DETAILS` exists locally, a **VISIT ECARD** button is shown; otherwise only the message appears.
- Status is rechecked on mount, on returning to foreground and when the route `enterTime` changes; once operational the app redirects to Home.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-03-maintenance.webp">
  <source src="./recordings/route-03-maintenance.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-03-maintenance.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-03-maintenance.mp4) · [Open poster](./recordings/posters/route-03-maintenance.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [01-splash.webp](./screenshots/01-splash.webp) | Splash calls /app/settings/system-status | Start |
| 2 | [35-maintenance.webp](./screenshots/35-maintenance.webp) | system_status=false → Maintenance page; retries on foreground | Fade |
| 3 | [06-home.webp](./screenshots/06-home.webp) | System operational → auto-redirect to Home | Fade |

**Related screenshots:**

| <img src="./screenshots/01-splash.webp" alt="Splash system-status check" width="180"> | <img src="./screenshots/35-maintenance.webp" alt="Maintenance page" width="180"> | <img src="./screenshots/26-ecard.webp" alt="Cached eCard remains reachable" width="180"> |
|---|---|---|
| Splash system-status check | Maintenance page | Cached eCard remains reachable |

**APIs & data touched:**

- `GET /app/settings/system-status`

**Notes / parity caveats:** Maintenance scene hides the nav bar; it uses the app's `empty_state_maintenance` artwork.

---

### US-04 — Authentication & first-login privacy consent

**Route:** `route-04-authentication` · **Recording length:** 10.2s · **Persona:** Alumni member signing in

**User story:**  
> As an alumni, I want to sign in with my HKUST Microsoft account and accept the privacy policy once, so that I can access member-only features securely.

**Acceptance criteria:**

- When logged out, the Notifications and Me tabs show the Login-required placeholder with a **Login** button.
- **Login** opens the CAS WebView which loads `GET /app/auth/legacy-cas/url` (Microsoft Entra ID OAuth authorize URL).
- WebView intercepts the redirect to `hk.ust.alum://login` and calls `POST /app/auth/legacy-cas/auth` with the callback URL + push/device fields.
- On first login, the Privacy Policy page loads `GET /app/static/privacy` HTML; **Agree and Proceed** stores token, user id and `@AGREED_PRIVACY_POLICY = "done"`.
- On later logins (`@AGREED_PRIVACY_POLICY === "done"`), token + user id are stored and the app restarts directly into Home.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-04-authentication.webp">
  <source src="./recordings/route-04-authentication.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-04-authentication.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-04-authentication.mp4) · [Open poster](./recordings/posters/route-04-authentication.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Open Notifications tab while logged out | Start |
| 2 | [05-login-required.webp](./screenshots/05-login-required.webp) | Login-required placeholder — tap Login | Slide in (push) |
| 3 | [04-cas-login.webp](./screenshots/04-cas-login.webp) | CAS / Microsoft Entra WebView — complete sign-in | Slide in (push) |
| 4 | [33-privacy-policy.webp](./screenshots/33-privacy-policy.webp) | First login only: review Privacy Policy | Slide in (push) |
| 5 | [06-home.webp](./screenshots/06-home.webp) | Agree & Proceed → token stored → Home | Fade |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Start from Home while logged out" width="180"> | <img src="./screenshots/05-login-required.webp" alt="Login-required placeholder" width="180"> | <img src="./screenshots/04-cas-login.webp" alt="CAS / Entra ID WebView" width="180"> |
|---|---|---|
| Start from Home while logged out | Login-required placeholder | CAS / Entra ID WebView |

| <img src="./screenshots/33-privacy-policy.webp" alt="First-login privacy policy" width="180"> | <img src="./screenshots/06-home.webp" alt="Signed in — Home" width="180"> |
|---|---|
| First-login privacy policy | Signed in — Home |

**APIs & data touched:**

- `GET /app/auth/legacy-cas/url`
- `POST /app/auth/legacy-cas/auth`
- `GET /app/static/privacy`

**Notes / parity caveats:** Legacy email/password login (`POST /app/auth/login`) exists in the binary but its screen auto-redirects to CAS and is effectively unused. See the technical analysis §5 for session-expiry codes 4031/4032.

---

### US-05 — Home discovery: popups, highlights & news

**Route:** `route-05-home-discovery` · **Recording length:** 12.8s · **Persona:** Alumni member / casual visitor

**User story:**  
> As an alumni, I want Home to surface featured highlights, news, service shortcuts and important popups, so that I can discover updates and jump to the right service quickly.

**Acceptance criteria:**

- Home shows a highlights carousel when highlights exist (hidden when empty), an API-driven icon grid, and a 2-column News grid.
- Logged-in users see promotional popups sequentially; closing a popup calls `POST /app/pop-ups/id/read?id=…` and advances to the next popup.
- Tapping a highlight opens Highlight Details with the passed title, image, date and HTML description.
- Tapping a news card opens News Details loaded via `GET /app/news/id?id=…`.
- Pull-to-refresh reloads news, icons, login state and popups.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-05-home-discovery.webp">
  <source src="./recordings/route-05-home-discovery.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-05-home-discovery.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-05-home-discovery.mp4) · [Open poster](./recordings/posters/route-05-home-discovery.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Home — highlights, icon grid, news & eCard FAB | Start |
| 2 | [07-home-popup.webp](./screenshots/07-home-popup.webp) | Promotional popup opens automatically (logged in) | Fade |
| 3 | [06-home.webp](./screenshots/06-home.webp) | Popup closed & logged as read | Fade |
| 4 | [19-highlight-detail.webp](./screenshots/19-highlight-detail.webp) | Highlight card → Highlight Details | Slide in (push) |
| 5 | [06-home.webp](./screenshots/06-home.webp) | Back to Home | Slide back (pop) |
| 6 | [18-news-detail.webp](./screenshots/18-news-detail.webp) | News card → News Details | Slide in (push) |
| 7 | [06-home.webp](./screenshots/06-home.webp) | Back to Home | Slide back (pop) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home" width="180"> | <img src="./screenshots/07-home-popup.webp" alt="Promotional popup modal" width="180"> | <img src="./screenshots/19-highlight-detail.webp" alt="Highlight Details" width="180"> |
|---|---|---|
| Home | Promotional popup modal | Highlight Details |

| <img src="./screenshots/18-news-detail.webp" alt="News Details" width="180"> |
|---|
| News Details |

**APIs & data touched:**

- `GET /app/settings/home-screen`
- `GET /app/highlights?location=home`
- `GET /app/news`
- `GET /app/news/id?id=`
- `GET /app/assets/id?asset_id=`
- `GET /app/pop-ups`
- `POST /app/pop-ups/id/read?id=`

**Notes / parity caveats:** Live API returned 0 home highlights at analysis time; the mockup uses onboarding art as a representative highlight banner. Home icon actions are listed in technical analysis §8.2.

---

### US-06 — Finding an event and completing registration

**Route:** `route-06-happenings-registration` · **Recording length:** 16.6s · **Persona:** Alumni event attendee

**User story:**  
> As an alumni, I want to browse Happenings, view event details, register with the right ticket/guest information, pay online and confirm my registration status, so that I can secure a place at University events.

**Acceptance criteria:**

- Happenings lists events with date, title and status badge (Registered, On Waitlist, Pending payment, Full, Registration closed).
- Event details show hero image, title, date range, remaining seats/waitlist text, HTML description, and the correct action: Register, View my registration, Full, or Registration closed.
- Register while logged out redirects to login and returns to the registration flow after login (via `@EVENT_ID_REDIRECT`).
- Registration Details prefills Alumni fields from `/app/users/me`, supports ticket count/guest limit, dynamic fields, required validation and total amount (`HK$`, `Free`, or no price).
- View Summary shows status, summary, total, payment method picker, update-email checkbox and consent text; Register calls `POST /app/events/join/id?id=…`.
- Payment proceeds through Alipay native SDK for `alipay_cn_app`/`alipay_hk_app`, otherwise the payment WebView; callbacks verify/status-poll then show Registration Status; OK returns to Happenings.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-06-happenings-registration.webp">
  <source src="./recordings/route-06-happenings-registration.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-06-happenings-registration.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-06-happenings-registration.mp4) · [Open poster](./recordings/posters/route-06-happenings-registration.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap Happenings | Start |
| 2 | [08-happenings.webp](./screenshots/08-happenings.webp) | Happenings list — tap an event card | Slide in (push) |
| 3 | [09-happening-detail.webp](./screenshots/09-happening-detail.webp) | Happening Details — tap Register | Slide in (push) |
| 4 | [10-registration-form.webp](./screenshots/10-registration-form.webp) | Registration Details — fill form, tap PREVIEW | Slide in (push) |
| 5 | [11-registration-preview.webp](./screenshots/11-registration-preview.webp) | View Summary — choose payment method, tap Register | Slide in (push) |
| 6 | [36-payment-webview.webp](./screenshots/36-payment-webview.webp) | Payment gateway WebView — complete payment | Slide in (push) |
| 7 | [12-registration-success.webp](./screenshots/12-registration-success.webp) | Callback verified → Registration Status | Slide in (push) |
| 8 | [08-happenings.webp](./screenshots/08-happenings.webp) | OK → back to Happenings | Slide in (push) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home — tap Happenings" width="180"> | <img src="./screenshots/08-happenings.webp" alt="Happenings grid" width="180"> | <img src="./screenshots/09-happening-detail.webp" alt="Happening Details" width="180"> |
|---|---|---|
| Home — tap Happenings | Happenings grid | Happening Details |

| <img src="./screenshots/10-registration-form.webp" alt="Registration Details form" width="180"> | <img src="./screenshots/11-registration-preview.webp" alt="View Summary" width="180"> | <img src="./screenshots/36-payment-webview.webp" alt="Payment gateway WebView" width="180"> |
|---|---|---|
| Registration Details form | View Summary | Payment gateway WebView |

| <img src="./screenshots/12-registration-success.webp" alt="Registration Status" width="180"> |
|---|
| Registration Status |

**APIs & data touched:**

- `GET /app/events`
- `GET /app/events/id?id=&user_id=`
- `GET /app/assets/id?asset_id=`
- `GET /app/users/me`
- `GET /app/event-price-groups?event_id=`
- `GET /app/events/payment-methods`
- `POST /app/events/join/id?id=`
- `PATCH /app/event-registrations/id?id=`
- `PATCH /app/event-registrations/cancel/id?id=`
- `POST /app/transactions/id?id=`
- `GET /app/transactions/id?id=`
- `POST /app/transactions/id/status?id=`

**Notes / parity caveats:** Live `GET /app/events` returned 0 events at analysis time; the recording uses representative event cards. External events skip the form and open `externalEventPage({url})` — see US-19.

---

### US-07 — Checking USTransit schedules

**Route:** `route-07-ustransit` · **Recording length:** 8.3s · **Persona:** Alumni commuting to/from campus

**User story:**  
> As a commuter, I want to see minibus and bus routes with arrival ETAs that refresh automatically, so that I can time my trip without manually reloading.

**Acceptance criteria:**

- The USTransit icon on Home opens the schedule screen (no login required).
- Screen fetches `GET /app/transit-schedules` on mount and polls every 10 seconds; polling stops on unmount.
- Each route shows Route / Arriving / Next / 2nd Next columns, route name, destinations and ETA minutes (when provided by API).
- Empty data shows “No Schedule available”.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-07-ustransit.webp">
  <source src="./recordings/route-07-ustransit.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-07-ustransit.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-07-ustransit.mp4) · [Open poster](./recordings/posters/route-07-ustransit.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap USTransit | Start |
| 2 | [13-ustransit.webp](./screenshots/13-ustransit.webp) | USTransit — route schedule loads | Slide in (push) |
| 3 | [13-ustransit.webp](./screenshots/13-ustransit.webp) | ETA table auto-refreshes every 10 seconds | Hold |
| 4 | [06-home.webp](./screenshots/06-home.webp) | Back to Home | Slide back (pop) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="USTransit icon on Home" width="180"> | <img src="./screenshots/13-ustransit.webp" alt="USTransit schedule table" width="180"> |
|---|---|
| USTransit icon on Home | USTransit schedule table |

**APIs & data touched:**

- `GET /app/transit-schedules`

**Notes / parity caveats:** Live API returned 4 routes (11 Minibus, 11M Minibus, 12 Minibus, 792M Bus) with empty `etaInfo` at analysis time; the mockup shows representative ETA values.

---

### US-08 — Library access & subscription application

**Route:** `route-08-library-subscription` · **Recording length:** 8.2s · **Persona:** Alumni member seeking library borrowing privileges

**User story:**  
> As an alumni, I want to view my library subscription cards, see whether I can apply or renew, and submit an application with payment, so that I can maintain library borrowing access.

**Acceptance criteria:**

- Library icon requires login (logged-out tap opens login).
- Library screen loads `GET /app/subscriptions?type=library` and shows 2-column cards labelled “Valid Thru: date”, “Click to apply” or “Not applicable”.
- Tapping a card with `can_subscribe` opens Subscription detail pre-filled with `preferred_email` from `/app/users/me`.
- SUBMIT → confirmation alert → `PATCH /app/users/me/preferred-email` → `POST /app/subscriptions/subscribe` with `payment_method: "visa_master"`.
- If `redirect_url` is returned, a WebView completes payment and `verify?invoiceNumber` triggers `POST /app/subscriptions/verify`; success returns to previous screen. If `redirect_url` is empty, success toast appears and screen pops.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-08-library-subscription.webp">
  <source src="./recordings/route-08-library-subscription.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-08-library-subscription.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-08-library-subscription.mp4) · [Open poster](./recordings/posters/route-08-library-subscription.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap Library | Start |
| 2 | [14-library.webp](./screenshots/14-library.webp) | Library — tap a subscription card | Slide in (push) |
| 3 | [15-subscription.webp](./screenshots/15-subscription.webp) | Subscription — email prefilled, tap SUBMIT | Slide in (push) |
| 4 | [14-library.webp](./screenshots/14-library.webp) | Confirm → payment / verify → returns to Library | Slide back (pop) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home — tap Library" width="180"> | <img src="./screenshots/14-library.webp" alt="Library subscription cards" width="180"> | <img src="./screenshots/15-subscription.webp" alt="Subscription detail & SUBMIT" width="180"> |
|---|---|---|
| Home — tap Library | Library subscription cards | Subscription detail & SUBMIT |

**APIs & data touched:**

- `GET /app/subscriptions?type=library`
- `GET /app/subscriptions/id?id=`
- `GET /app/users/me`
- `PATCH /app/users/me/preferred-email`
- `POST /app/subscriptions/subscribe`
- `POST /app/subscriptions/verify`

**Notes / parity caveats:** Library data requires authentication, so mockup card states are representative. Same subscription flow is used from Me for alumni_association membership rows and from Facility Booking for sports access.

---

### US-09 — Job Board search, filter & job detail

**Route:** `route-09-job-board` · **Recording length:** 7.8s · **Persona:** Alumni job seeker

**User story:**  
> As an alumni job seeker, I want to search and filter alumni job postings, review the job-board disclaimer and read full job details, so that I can find relevant opportunities and apply.

**Acceptance criteria:**

- Job Board icon requires login (logged-out tap opens login).
- Jobs screen loads `GET /app/jobs` and shows title, company (+ “Referred by HKUST alumni” when `mReferred`), and close date.
- Search filters locally by `mTitle` using sanitized alphanumeric/space text; Filter modal supports multi-select Job Category / Business Nature and “Filter selected”.
- Info icon opens the job-board disclaimer modal; job card tap opens Job Description with Post/Close Date, Category, Company Details, Job Requirements and Application Method HTML; links open externally.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-09-job-board.webp">
  <source src="./recordings/route-09-job-board.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-09-job-board.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-09-job-board.mp4) · [Open poster](./recordings/posters/route-09-job-board.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap Job Board | Start |
| 2 | [16-jobs.webp](./screenshots/16-jobs.webp) | Job Board — search, filter & disclaimer | Slide in (push) |
| 3 | [17-job-detail.webp](./screenshots/17-job-detail.webp) | Job Description — HTML sections | Slide in (push) |
| 4 | [16-jobs.webp](./screenshots/16-jobs.webp) | Back to Job Board | Slide back (pop) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home — tap Job Board" width="180"> | <img src="./screenshots/16-jobs.webp" alt="Job Board list, search & filter" width="180"> | <img src="./screenshots/17-job-detail.webp" alt="Job Description detail" width="180"> |
|---|---|---|
| Home — tap Job Board | Job Board list, search & filter | Job Description detail |

**APIs & data touched:**

- `GET /app/jobs`
- `GET /app/jobs/id?id=`

**Notes / parity caveats:** Live `GET /app/jobs` without a Bearer token returns `4031 Missing Bearer Token.`; mockup job data is representative.

---

### US-10 — In-app notifications & deep routing

**Route:** `route-10-notifications` · **Recording length:** 6.1s · **Persona:** Alumni member

**User story:**  
> As an alumni, I want an in-app notification inbox where tapping an item marks it read and opens the related event, coupon, parking or news content, so that I do not miss important updates.

**Acceptance criteria:**

- Notifications tab requires login; logged-out state shows LoginRequired.
- Inbox loads `GET /app/notifications?status=sent&type=push`; empty state shows “No notifications”.
- Unread items show a badge dot; tap calls `POST /app/notifications/id/read?id=<_id>`, refetches the list, then routes by `type` + `data` (`event` → Happening Details, `coupon` → Savings Coupons tab, `parking` → Parking, `news` → News Details).
- Push notification payloads use the same routing keys (`event_id`, `news_id`, `coupon_id`, `parking_id`), including cold-start payload stored in `@PUSH_NOTIFICATION_ID`.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-10-notifications.webp">
  <source src="./recordings/route-10-notifications.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-10-notifications.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-10-notifications.mp4) · [Open poster](./recordings/posters/route-10-notifications.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap Notifications tab | Start |
| 2 | [20-notifications.webp](./screenshots/20-notifications.webp) | Notification list — tap an unread item | Slide in (push) |
| 3 | [09-happening-detail.webp](./screenshots/09-happening-detail.webp) | Marked read → routes to Happening Details by event_id | Slide in (push) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home — Notifications tab" width="180"> | <img src="./screenshots/20-notifications.webp" alt="Notification inbox" width="180"> | <img src="./screenshots/09-happening-detail.webp" alt="Routed to Happening Details" width="180"> |
|---|---|---|
| Home — Notifications tab | Notification inbox | Routed to Happening Details |

**APIs & data touched:**

- `GET /app/notifications?status=sent&type=push`
- `POST /app/notifications/id/read?id=`

**Notes / parity caveats:** Notification list data requires auth; mockup notifications are representative. Coupon and parking routing are documented in technical analysis §8.4.

---

### US-11 — Profile settings, push preferences & passcode app lock

**Route:** `route-11-me-settings-applock` · **Recording length:** 14.4s · **Persona:** Alumni member managing account and privacy

**User story:**  
> As an alumni, I want to edit my contact details, choose which push notifications I receive, and protect the app with a 4-digit passcode and optional biometrics, so that my profile stays current and my account stays private.

**Acceptance criteria:**

- Me tab requires login; it lists Edit Profile, Push Notification, Passcode App Lock, alumni-association subscription rows, Terms of Service, Privacy Policy and Logout.
- Edit Profile loads countries (`/app/sis/countries`) and `/app/users/me`; required validation (mobile number, mailing address 1, mailing country, current-location country); PATCH saves and refetches with “Successfully updated profile”.
- Push Notification lists settings with switches; toggling PATCHes `/app/push-notification-settings/id?id=` and refetches, showing “Saving…” progress.
- Passcode App Lock lets users turn passcode on/off, change PIN, toggle biometric unlock (Face ID / Touch ID / Fingerprint), and shows the PIN gate on launch/foreground when a PIN is set.
- PIN is 4 digits with “Enter your HKUST Alumni Passcode” title; correct entry unlocks Home; biometric button triggers native authentication.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-11-me-settings-applock.webp">
  <source src="./recordings/route-11-me-settings-applock.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-11-me-settings-applock.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-11-me-settings-applock.mp4) · [Open poster](./recordings/posters/route-11-me-settings-applock.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap Me tab | Start |
| 2 | [21-me.webp](./screenshots/21-me.webp) | Me — tap Edit Profile | Slide in (push) |
| 3 | [22-edit-profile.webp](./screenshots/22-edit-profile.webp) | Edit Profile — update contact / address, Confirm | Slide in (push) |
| 4 | [21-me.webp](./screenshots/21-me.webp) | Back to Me — tap Push Notification | Slide back (pop) |
| 5 | [23-push-notifications.webp](./screenshots/23-push-notifications.webp) | Push Notification — toggle categories | Slide in (push) |
| 6 | [21-me.webp](./screenshots/21-me.webp) | Back to Me — tap Passcode App Lock | Slide back (pop) |
| 7 | [24-app-lock-settings.webp](./screenshots/24-app-lock-settings.webp) | Passcode App Lock — tap Turn Passcode On | Slide in (push) |
| 8 | [25-pin-lock.webp](./screenshots/25-pin-lock.webp) | Choose 4-digit PIN → confirm → lock screen on launch | Slide in (push) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home — Me tab" width="180"> | <img src="./screenshots/21-me.webp" alt="Me menu" width="180"> | <img src="./screenshots/22-edit-profile.webp" alt="Edit Profile" width="180"> |
|---|---|---|
| Home — Me tab | Me menu | Edit Profile |

| <img src="./screenshots/23-push-notifications.webp" alt="Push Notification settings" width="180"> | <img src="./screenshots/24-app-lock-settings.webp" alt="Passcode App Lock settings" width="180"> | <img src="./screenshots/25-pin-lock.webp" alt="PIN unlock screen" width="180"> |
|---|---|---|
| Push Notification settings | Passcode App Lock settings | PIN unlock screen |

**APIs & data touched:**

- `GET /app/users/me`
- `PATCH /app/users/me`
- `GET /app/sis/countries`
- `GET /app/push-notification-settings`
- `PATCH /app/push-notification-settings/id?id=`

**Notes / parity caveats:** Push category names and profile values in mockups are representative. PIN/biometric flags are stored locally (`@USER_APPLOCK_PIN`, `@USER_APPLOCK_ENABLE_BIOMETRIC`); technical analysis recommends Keychain + LocalAuthentication for Swift.

---

### US-12 — Legal pages, privacy policy & logout

**Route:** `route-12-account-legal-logout` · **Recording length:** 10.8s · **Persona:** Alumni member

**User story:**  
> As an alumni, I want to review Terms of Service and Privacy Policy and log out safely, so that I understand how my data is used and can end my session on a shared device.

**Acceptance criteria:**

- Terms of Service and Privacy Policy rows open WebViews loading `https://dataprivacy.ust.hk/university-data-privacy-policy-statement/` (both scenes use the same URL in this build).
- Logout calls `POST /app/auth/logout`; on 200 it removes `@USER_AUTH_TOKEN`, `@USER_ID`, `@DONE_ONBOARD`, `@ECARD_DETAILS`, `@USER_APPLOCK_PIN`, `@USER_APPLOCK_ENABLE_BIOMETRIC`.
- After clearing, the app restarts; because `@DONE_ONBOARD` is cleared, onboarding is shown again before Home.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-12-account-legal-logout.webp">
  <source src="./recordings/route-12-account-legal-logout.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-12-account-legal-logout.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-12-account-legal-logout.mp4) · [Open poster](./recordings/posters/route-12-account-legal-logout.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [21-me.webp](./screenshots/21-me.webp) | Me — tap Terms of Service | Start |
| 2 | [33-privacy-policy.webp](./screenshots/33-privacy-policy.webp) | Terms WebView (same university privacy statement URL) | Slide in (push) |
| 3 | [21-me.webp](./screenshots/21-me.webp) | Back to Me — tap Privacy Policy | Slide back (pop) |
| 4 | [33-privacy-policy.webp](./screenshots/33-privacy-policy.webp) | Privacy Policy WebView | Slide in (push) |
| 5 | [21-me.webp](./screenshots/21-me.webp) | Back to Me — tap Logout | Slide back (pop) |
| 6 | [03-onboarding.webp](./screenshots/03-onboarding.webp) | Logout clears keys & restarts → onboarding shows again | Fade |

**Related screenshots:**

| <img src="./screenshots/21-me.webp" alt="Me — Terms, Privacy, Logout" width="180"> | <img src="./screenshots/33-privacy-policy.webp" alt="University privacy policy WebView" width="180"> | <img src="./screenshots/03-onboarding.webp" alt="Onboarding returns after logout restart" width="180"> |
|---|---|---|
| Me — Terms, Privacy, Logout | University privacy policy WebView | Onboarding returns after logout restart |

**APIs & data touched:**

- `POST /app/auth/logout`

**Notes / parity caveats:** The first-login privacy consent screen (`2164`) is different from the Privacy Policy row (`2144`): consent renders `/app/static/privacy`, while Terms/Privacy WebViews load the static university URL.

---

### US-13 — Alumni eCard, card carousel & dynamic QR code

**Route:** `route-13-ecard` · **Recording length:** 8.2s · **Persona:** Alumni member using campus privileges

**User story:**  
> As an alumni, I want a digital Alumni eCard with my service cards, description modal and a dynamic QR/barcode, so that I can prove my alumni identity and access library, sports and other privileges.

**Acceptance criteria:**

- Home eCard FAB requires login; eCard page locks portrait and sets screen brightness to maximum (restores on leave).
- Loads `GET /app/users/me/ecards` (cached in `@ECARD_DETAILS`, used offline/if system unavailable) and `GET /app/users/me/qrcode` every 30s; eCards reload every 15 minutes.
- Carousel renders each `ecard_html` in a WebView; tapping a card opens full-screen `cardImagePage` with nav title set to `service_name`.
- Info icon (hidden for `service_code === "AAS1"`) opens card description modal.
- Bottom QR panel shows dynamic QR value with expiry `LLLL` text, or CODE39 barcode when `code_type === "barcode"`.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-13-ecard.webp">
  <source src="./recordings/route-13-ecard.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-13-ecard.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-13-ecard.mp4) · [Open poster](./recordings/posters/route-13-ecard.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap eCard FAB | Start |
| 2 | [26-ecard.webp](./screenshots/26-ecard.webp) | Alum eCard — carousel, info modal & dynamic QR | Slide in (push) |
| 3 | [41-ecard-full.webp](./screenshots/41-ecard-full.webp) | Card tap → full-screen eCard WebView | Slide in (push) |
| 4 | [26-ecard.webp](./screenshots/26-ecard.webp) | Back — QR refreshes every 30s, eCards every 15 min | Slide back (pop) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home eCard FAB" width="180"> | <img src="./screenshots/26-ecard.webp" alt="Alum eCard with dynamic QR" width="180"> | <img src="./screenshots/41-ecard-full.webp" alt="Full-screen card image WebView" width="180"> |
|---|---|---|
| Home eCard FAB | Alum eCard with dynamic QR | Full-screen card image WebView |

**APIs & data touched:**

- `GET /app/users/me/ecards`
- `GET /app/users/me/qrcode`
- `GET /app/settings/system-status`

**Notes / parity caveats:** eCard HTML and dynamic QR require auth; mockup card art and QR pattern are representative. Real eCard HTML is server-driven and rendered in a WebView.

---

### US-14 — Savings: alumni offers, campus offers & coupons

**Route:** `route-14-savings-offers` · **Recording length:** 13.6s · **Persona:** Alumni member / bargain hunter

**User story:**  
> As an alumni, I want to browse and filter alumni/campus offers, read full offer details, and redeem coupons into a QR code, so that I can take advantage of alumni discounts.

**Acceptance criteria:**

- Savings screen shows tabs Alumni Offers, Campus Offers, and Coupons (Coupons only when logged in and coupon data exists).
- Alumni/Campus offers load from public endpoints, show 2-column cards with thumbnails (`https://alum.hkust.edu.hk/<thumbnail>`), title, keyword filter modal, and offer detail with HTML description, opening hours and contact.
- Coupons tab loads `GET /app/savings/coupons` only when logged in; coupon card shows merchant, name, validity and Redeem Coupon / Used footer.
- Coupon modal displays details; Redeem asks for confirmation then calls `POST /app/savings/coupons/redeem` with `{ redeem_coupon: { coupon_id, expiry_date, status: "Used", used_at } }`; refetches and switches to View QR Code / QR modal.
- Notification `coupon` deep-link opens Savings with `activeTab: 2` (Coupons) when available.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-14-savings-offers.webp">
  <source src="./recordings/route-14-savings-offers.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-14-savings-offers.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-14-savings-offers.mp4) · [Open poster](./recordings/posters/route-14-savings-offers.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap Savings | Start |
| 2 | [27-savings.webp](./screenshots/27-savings.webp) | Savings — Alumni Offers tab, tap an offer | Slide in (push) |
| 3 | [28-offers-detail.webp](./screenshots/28-offers-detail.webp) | Offer detail — HTML description, hours & contact | Slide in (push) |
| 4 | [27-savings.webp](./screenshots/27-savings.webp) | Back to Savings — open Coupons tab | Slide back (pop) |
| 5 | [42-savings-coupons.webp](./screenshots/42-savings-coupons.webp) | Coupons tab (logged in) — tap a coupon card | Fade |
| 6 | [43-coupon-modal.webp](./screenshots/43-coupon-modal.webp) | Coupon modal — tap Redeem, confirm | Fade |
| 7 | [47-coupon-qr.webp](./screenshots/47-coupon-qr.webp) | Redeemed → View QR Code modal | Fade |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home — tap Savings" width="180"> | <img src="./screenshots/27-savings.webp" alt="Alumni Offers tab" width="180"> | <img src="./screenshots/28-offers-detail.webp" alt="Offer detail" width="180"> |
|---|---|---|
| Home — tap Savings | Alumni Offers tab | Offer detail |

| <img src="./screenshots/42-savings-coupons.webp" alt="Coupons tab" width="180"> | <img src="./screenshots/43-coupon-modal.webp" alt="Coupon redeem modal" width="180"> | <img src="./screenshots/47-coupon-qr.webp" alt="Redeemed coupon QR modal" width="180"> |
|---|---|---|
| Coupons tab | Coupon redeem modal | Redeemed coupon QR modal |

**APIs & data touched:**

- `GET /app/alumni-offers`
- `GET /app/campus-offers`
- `GET /app/savings/coupons`
- `POST /app/savings/coupons/redeem`
- `GET /app/assets/id?asset_id=`

**Notes / parity caveats:** Offer logos and titles in mockups come from live public API data. Coupons require auth, so coupon content is representative.

---

### US-15 — Parking privileges & QR/barcode display

**Route:** `route-15-parking` · **Recording length:** 4.5s · **Persona:** Alumni member with parking privileges

**User story:**  
> As an alumni with campus parking privileges, I want to view my privilege validity and show a QR code or barcode at the car park, so that I can use my parking benefits.

**Acceptance criteria:**

- Parking page loads `GET /app/parking-privileges`; shows Highlights (`location: parking`) and privilege cards with name, validity range and green Details button.
- Opening Parking from a push notification (`parking_id`) routes to this screen.
- Details opens a modal with name, HTML description, validity and QR (`code_type === "qrcode"`) or CODE39 barcode (`code_type === "barcode"`) when `code` exists.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-15-parking.webp">
  <source src="./recordings/route-15-parking.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-15-parking.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-15-parking.mp4) · [Open poster](./recordings/posters/route-15-parking.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [44-parking-list.webp](./screenshots/44-parking-list.webp) | Parking — privileges load from /app/parking-privileges | Start |
| 2 | [29-parking.webp](./screenshots/29-parking.webp) | Details → QR / barcode modal with validity | Fade |

**Related screenshots:**

| <img src="./screenshots/44-parking-list.webp" alt="Parking privileges list" width="180"> | <img src="./screenshots/29-parking.webp" alt="QR / barcode details modal" width="180"> |
|---|---|
| Parking privileges list | QR / barcode details modal |

**APIs & data touched:**

- `GET /app/parking-privileges`

**Notes / parity caveats:** Parking is auth-gated and requires a token; the Home icon is omitted when `enabled:false` or logged out. `POST /app/parking-privileges` exists in the client service but is unused by the UI.

---

### US-16 — Sports facilities booking

**Route:** `route-16-facilities-booking` · **Recording length:** 8.1s · **Persona:** Alumni sports facility user

**User story:**  
> As an alumni with a valid sports subscription, I want to pick a facility type, browse available dates and timeslots, and reserve or cancel a booking, so that I can use campus sports facilities.

**Acceptance criteria:**

- Sports icon on Home requires login; Facility Booking loads FBS status, facility types, upcoming bookings (today–tomorrow) and sports subscriptions.
- Facility types render in a 2-row paged icon grid (local facility icon assets); tapping one opens Calendar/Timeslot screen with page title = facility name.
- Calendar screen shows a horizontal date strip; selecting a date fetches facilities for the facility type then timeslots per facility, grouped into unique timeslot cards with facility chips.
- Choosing a facility/timeslot shows Facility, Date, Location, Time and green **Reserve Timeslot**; POST `/app/fbs/bookings` body `{booking:{facility_id,date,start_time,end_time}}` → “Successfully reserved!” → pop.
- Existing booking shows **Cancel Booking** → POST `/app/fbs/bookings/id/cancel?id=` → “Successfully canceled!” → pop. Coming Reservations list refreshes on return.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-16-facilities-booking.webp">
  <source src="./recordings/route-16-facilities-booking.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-16-facilities-booking.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-16-facilities-booking.mp4) · [Open poster](./recordings/posters/route-16-facilities-booking.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap Sports | Start |
| 2 | [30-facility-booking.webp](./screenshots/30-facility-booking.webp) | Facilities Booking — pick a facility type | Slide in (push) |
| 3 | [31-calendar-booking.webp](./screenshots/31-calendar-booking.webp) | Calendar & timeslots — pick slot, Reserve Timeslot | Slide in (push) |
| 4 | [30-facility-booking.webp](./screenshots/30-facility-booking.webp) | Successfully reserved → returns to Coming Reservations | Slide back (pop) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home — tap Sports" width="180"> | <img src="./screenshots/30-facility-booking.webp" alt="Facilities Booking" width="180"> | <img src="./screenshots/31-calendar-booking.webp" alt="Calendar, timeslots & booking form" width="180"> |
|---|---|---|
| Home — tap Sports | Facilities Booking | Calendar, timeslots & booking form |

**APIs & data touched:**

- `GET /app/fbs/status`
- `GET /app/fbs/facility-types`
- `GET /app/fbs/bookings?start_date=&end_date=`
- `GET /app/subscriptions?type=sports`
- `GET /app/fbs/facilities?facility_type_id=`
- `GET /app/fbs/facility-timeslots?facility_id=&start_date=&end_date=`
- `POST /app/fbs/bookings`
- `POST /app/fbs/bookings/id/cancel?id=`

**Notes / parity caveats:** FBS endpoints require auth (live check returned 4031 without Bearer). Mockup booking/timeslot data is representative.

---

### US-17 — WebView utility links

**Route:** `route-17-webviews` · **Recording length:** 8.6s · **Persona:** Alumni member / visitor

**User story:**  
> As an alumni, I want quick links to Give to UST, Transcript, Souvenir, Path Advisor and Help so that I can reach University services without leaving the app.

**Acceptance criteria:**

- Home icon grid opens dedicated WebView scenes: give_to_ust, transcript, souvenir, path_advisor, help.
- Give to UST opens `https://alum.hkust.edu.hk/index.php/giving` with loading overlay; external links open via the system browser.
- Transcript → `https://alum.hkust.edu.hk/services-and-benefits/diploma-and-transcript`; Souvenir → `https://souvenir.hkust.edu.hk` (JS enabled); Path Advisor → `https://pathadvisor.ust.hk/`; Help → `https://alum.hkust.edu.hk/about-us/contact-us`.
- Each page uses the standard navy nav bar with back button; no login required.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-17-webviews.webp">
  <source src="./recordings/route-17-webviews.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-17-webviews.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-17-webviews.mp4) · [Open poster](./recordings/posters/route-17-webviews.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap Give to UST | Start |
| 2 | [37-webview-give-to-ust.webp](./screenshots/37-webview-give-to-ust.webp) | Give to UST WebView | Slide in (push) |
| 3 | [06-home.webp](./screenshots/06-home.webp) | Back — tap Transcript | Slide back (pop) |
| 4 | [39-webview-transcript.webp](./screenshots/39-webview-transcript.webp) | Transcript WebView | Slide in (push) |
| 5 | [06-home.webp](./screenshots/06-home.webp) | Back — Help, Souvenir & Path Advisor are similar WebViews | Slide back (pop) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home utility icons" width="180"> | <img src="./screenshots/37-webview-give-to-ust.webp" alt="Give to UST WebView" width="180"> | <img src="./screenshots/39-webview-transcript.webp" alt="Transcript WebView" width="180"> |
|---|---|---|
| Home utility icons | Give to UST WebView | Transcript WebView |

| <img src="./screenshots/38-webview-help.webp" alt="Help WebView" width="180"> |
|---|
| Help WebView |

**APIs & data touched:**

- None — remote WebView URLs only

**Notes / parity caveats:** Help is on page 2 of the Home icon grid in the live API config; the recording shows Give to UST and Transcript, while Help, Souvenir and Path Advisor are analogous WebView scenes.

---

### US-18 — Forced profile photo upload

**Route:** `route-18-upload-profile-photo` · **Recording length:** 7.8s · **Persona:** Alumni member with missing eCard photo/barcode

**User story:**  
> As an alumni whose eCard photo is missing, I want to take or choose a passport-style photo and upload it, so that my official lifelong Alumni eCard can be issued.

**Acceptance criteria:**

- On launch, if logged-in `/app/users/me` returns an empty `barcode`, Splash replaces root with Upload Profile Image screen.
- Screen shows a circular photo placeholder, read-only Last Name / First Name from `/app/users/me`, and disabled Upload button until a photo is selected.
- Tap photo → camera permission (Android) → modal with **Take a photo** / **Choose a photo** → cropper at 750×1000 with circular overlay and base64 output → preview.
- Tap **Upload** → two confirmation alerts (official eCard identity + passport photo requirements) → `PUT /app/users/me/photo` `{photo: "<base64>"}` → success alert “Your profile picture has been uploaded” → restart into Home.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-18-upload-profile-photo.webp">
  <source src="./recordings/route-18-upload-profile-photo.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-18-upload-profile-photo.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-18-upload-profile-photo.mp4) · [Open poster](./recordings/posters/route-18-upload-profile-photo.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [01-splash.webp](./screenshots/01-splash.webp) | Splash: user.barcode empty → Upload Profile Image | Start |
| 2 | [34-upload-profile.webp](./screenshots/34-upload-profile.webp) | My Profile — tap photo, choose camera/gallery | Slide in (push) |
| 3 | [46-upload-photo-ready.webp](./screenshots/46-upload-photo-ready.webp) | Photo cropped 750×1000 → Upload enabled | Fade |
| 4 | [06-home.webp](./screenshots/06-home.webp) | Confirm alerts → PUT /users/me/photo → restart → Home | Fade |

**Related screenshots:**

| <img src="./screenshots/01-splash.webp" alt="Splash detects missing barcode" width="180"> | <img src="./screenshots/34-upload-profile.webp" alt="My Profile — no photo yet" width="180"> | <img src="./screenshots/46-upload-photo-ready.webp" alt="Photo selected — Upload enabled" width="180"> |
|---|---|---|
| Splash detects missing barcode | My Profile — no photo yet | Photo selected — Upload enabled |

| <img src="./screenshots/06-home.webp" alt="Uploaded — Home" width="180"> |
|---|
| Uploaded — Home |

**APIs & data touched:**

- `GET /app/users/me`
- `PUT /app/users/me/photo`

**Notes / parity caveats:** Mockup shows a placeholder avatar after crop; actual photo is user-provided and uploaded as base64 JPEG. Real validation is server-side.

---

### US-19 — External event registration hand-off

**Route:** `route-19-external-event` · **Recording length:** 4.1s · **Persona:** Alumni event attendee

**User story:**  
> As an alumni viewing an external event, I want Register to open the organizer's own registration page, so that I can complete sign-up on the external site.

**Acceptance criteria:**

- Events with `type === "external"` show the normal Register button on Happening Details.
- If the user is logged out, login is required first (event saved as `@EVENT_ID_REDIRECT`).
- For logged-in users, URL is normalized with `https://` if no scheme is present, then `externalEventPage({url})` opens a WebView with the standard Registration nav title.
- After login redirect from Home, external events also open `externalEventPage` and clear the saved redirect.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-19-external-event.webp">
  <source src="./recordings/route-19-external-event.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-19-external-event.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-19-external-event.mp4) · [Open poster](./recordings/posters/route-19-external-event.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [09-happening-detail.webp](./screenshots/09-happening-detail.webp) | External event → Register | Start |
| 2 | [40-webview-external-event.webp](./screenshots/40-webview-external-event.webp) | externalEventPage({url}) opens organizer site | Slide in (push) |

**Related screenshots:**

| <img src="./screenshots/09-happening-detail.webp" alt="External event detail" width="180"> | <img src="./screenshots/40-webview-external-event.webp" alt="External event WebView" width="180"> |
|---|---|
| External event detail | External event WebView |

**APIs & data touched:**

- `GET /app/events/id?id=&user_id=`

**Notes / parity caveats:** External event screenshot is representative; WebView loads whatever `event.url` returns.

---

### US-20 — Applying for sports facilities access

**Route:** `route-20-sports-access-apply` · **Recording length:** 9.7s · **Persona:** Alumni member without valid sports subscription

**User story:**  
> As an alumni without a valid sports subscription, I want to apply for sports facilities access and pay, so that I can unlock facility booking.

**Acceptance criteria:**

- If `subscriptions[0]` from `GET /app/subscriptions?type=sports` is missing or `has_subscription` is false, Facility Booking auto-opens the “Apply for access / Apply for access right to sports facilities” modal.
- **Apply Now** opens Subscription detail for that subscription then closes modal; **Maybe later** closes and pops.
- Subscription detail allows email confirmation, terms link, SUBMIT → preferred email update → subscribe → payment/verify → returns to Facility Booking.
- Once active (`has_subscription`), facility booking icons are available; if renewing within 31 days a renew modal appears; `New` apply_type shows apply modal.

**Screen recording:**

<video controls muted playsinline width="320" poster="./recordings/posters/route-20-sports-access-apply.webp">
  <source src="./recordings/route-20-sports-access-apply.mp4" type="video/mp4">
  Your viewer does not support embedded video. <a href="./recordings/route-20-sports-access-apply.mp4">Download the MP4</a>.
</video>

[Open MP4](./recordings/route-20-sports-access-apply.mp4) · [Open poster](./recordings/posters/route-20-sports-access-apply.webp)

**Route steps shown in the recording:**

| Step | Screen | Action / caption | Visual transition |
|---|---|---|---|
| 1 | [06-home.webp](./screenshots/06-home.webp) | Tap Sports | Start |
| 2 | [30-facility-booking.webp](./screenshots/30-facility-booking.webp) | Facilities Booking checks sports subscription | Slide in (push) |
| 3 | [45-facility-apply-modal.webp](./screenshots/45-facility-apply-modal.webp) | No valid subscription → Apply for access | Fade |
| 4 | [15-subscription.webp](./screenshots/15-subscription.webp) | Subscribe → payment / verify → returns to booking | Slide in (push) |
| 5 | [30-facility-booking.webp](./screenshots/30-facility-booking.webp) | Access right active — facility booking unlocked | Slide back (pop) |

**Related screenshots:**

| <img src="./screenshots/06-home.webp" alt="Home — tap Sports" width="180"> | <img src="./screenshots/30-facility-booking.webp" alt="Facilities Booking" width="180"> | <img src="./screenshots/45-facility-apply-modal.webp" alt="Apply for access modal" width="180"> |
|---|---|---|
| Home — tap Sports | Facilities Booking | Apply for access modal |

| <img src="./screenshots/15-subscription.webp" alt="Subscription application" width="180"> |
|---|
| Subscription application |

**APIs & data touched:**

- `GET /app/fbs/status`
- `GET /app/subscriptions?type=sports`
- `GET /app/subscriptions/id?id=`
- `PATCH /app/users/me/preferred-email`
- `POST /app/subscriptions/subscribe`
- `POST /app/subscriptions/verify`

**Notes / parity caveats:** The legacy `sportsFacilitiesApplyNowPage` (`2034`) and `sportsFacilitiesPaymentPage` (`2036`) scenes are unreachable stubs in this build; the real flow uses the subscription page, as shown.

---

### US-21 — Alumni eCard in Wallet

**As an alumnus, I want to present my eCard without opening Alumni and disable it if I lose my phone.**

**身為校友，我希望毋須開啟校友應用程式便可出示電子校友證，並在手機遺失時停用憑證。**

| Step | English | 繁體中文 |
| --- | --- | --- |
| 51 | Tap a card in the stack on screen 26. Screen 41 shows its in-app QR or Code 39 and approved entrances. | 在畫面 26 輕觸疊放的卡證，畫面 41 會顯示該卡的二維碼或條碼及適用入口。 |
| 52 | Confirm name, category and expiry. Save the eligible pass in Apple Wallet or Google Wallet. Cancellation allows retry. | 核對姓名、會籍類別及有效期，再加入 Apple 錢包或 Google 錢包。取消後可重試。 |
| 53 | Show Wallet QR at an approved library scanner. Sports tap entry requires a separate credential. | 在獲批的圖書館掃描器出示錢包二維碼。體育設施感應式入場須另設憑證。 |
| 54 | Manage Wallet shows verified saves or issuance status. Review the scope before revoking and replacing a lost credential. All synced QR copies stop working. | 「管理錢包」顯示已確認的儲存狀態或發證狀態。撤銷及補領前請先確認影響範圍，所有已同步的二維碼副本均會失效。 |

The four screens are simulated sample flows in the native apps. Comparison uses the US-13 recording for the original. The [pilot register and acceptance checks](wallet-pilot.md) distinguish QR and contactless access. Library and Sports expire independently. Offline readers decline Wallet QR during the pilot.

### US-22 — Path Advisor

As an alumnus, I want to preview the walk from North Gate to the Library before I arrive on campus.

The original recording does not show the web map, so the comparison keeps [Home](./screenshots/06-home.webp) visible alongside the two native walkthroughs.

From Home or the services sidebar, open [Path Advisor](./swift/screen61.webp). Tap the Atrium marker to inspect [location details](./kotlin/screen64.webp) and set either endpoint. [Search for the destination](./swift/screen62.webp), swap the endpoints or show the [walking route](./kotlin/screen63.webp). The diagram and route are illustrative. Open the live map in-app for university directions.

## Coverage Map — Screens ↔ Stories

| Screenshot | Screen | Stories |
|---|---|---|
| [01-splash.webp](./screenshots/01-splash.webp) | Splash | US-01, US-02, US-03, US-18 |
| [02-update-alert.webp](./screenshots/02-update-alert.webp) | Forced update alert | US-02 |
| [03-onboarding.webp](./screenshots/03-onboarding.webp) | Onboarding | US-01, US-12 |
| [04-cas-login.webp](./screenshots/04-cas-login.webp) | CAS / Entra login WebView | US-04 |
| [05-login-required.webp](./screenshots/05-login-required.webp) | Login required placeholder | US-04 |
| [06-home.webp](./screenshots/06-home.webp) | Home | US-01, US-04, US-04, US-05, US-06, US-07, US-08, US-09, US-10, US-11, US-13, US-14, US-16, US-17, US-18, US-20 |
| [07-home-popup.webp](./screenshots/07-home-popup.webp) | Home popup modal | US-05 |
| [08-happenings.webp](./screenshots/08-happenings.webp) | Happenings list | US-06 |
| [09-happening-detail.webp](./screenshots/09-happening-detail.webp) | Happening Details | US-06, US-10, US-19 |
| [10-registration-form.webp](./screenshots/10-registration-form.webp) | Registration Details form | US-06 |
| [11-registration-preview.webp](./screenshots/11-registration-preview.webp) | View Summary | US-06 |
| [12-registration-success.webp](./screenshots/12-registration-success.webp) | Registration Status | US-06 |
| [13-ustransit.webp](./screenshots/13-ustransit.webp) | USTransit | US-07 |
| [14-library.webp](./screenshots/14-library.webp) | Library | US-08 |
| [15-subscription.webp](./screenshots/15-subscription.webp) | Subscription | US-08, US-20 |
| [16-jobs.webp](./screenshots/16-jobs.webp) | Job Board | US-09 |
| [17-job-detail.webp](./screenshots/17-job-detail.webp) | Job Description | US-09 |
| [18-news-detail.webp](./screenshots/18-news-detail.webp) | News Details | US-05 |
| [19-highlight-detail.webp](./screenshots/19-highlight-detail.webp) | Highlight Details | US-05 |
| [20-notifications.webp](./screenshots/20-notifications.webp) | Notification inbox | US-10 |
| [21-me.webp](./screenshots/21-me.webp) | Me | US-11, US-12 |
| [22-edit-profile.webp](./screenshots/22-edit-profile.webp) | Edit Profile | US-11 |
| [23-push-notifications.webp](./screenshots/23-push-notifications.webp) | Push Notification settings | US-11 |
| [24-app-lock-settings.webp](./screenshots/24-app-lock-settings.webp) | Passcode App Lock settings | US-11 |
| [25-pin-lock.webp](./screenshots/25-pin-lock.webp) | PIN unlock screen | US-11 |
| [26-ecard.webp](./screenshots/26-ecard.webp) | Alum eCard | US-03, US-13, US-21 |
| [27-savings.webp](./screenshots/27-savings.webp) | Savings — Alumni Offers | US-14 |
| [28-offers-detail.webp](./screenshots/28-offers-detail.webp) | Offer detail | US-14 |
| [29-parking.webp](./screenshots/29-parking.webp) | Parking QR/barcode modal | US-15 |
| [30-facility-booking.webp](./screenshots/30-facility-booking.webp) | Facilities Booking | US-16, US-20 |
| [31-calendar-booking.webp](./screenshots/31-calendar-booking.webp) | Facility calendar/booking | US-16 |
| [32-sports-apply.webp](./screenshots/32-sports-apply.webp) | Sports apply stub (legacy) | Reference only |
| [33-privacy-policy.webp](./screenshots/33-privacy-policy.webp) | Privacy Policy page | US-04, US-12 |
| [34-upload-profile.webp](./screenshots/34-upload-profile.webp) | Upload Profile Image | US-18 |
| [35-maintenance.webp](./screenshots/35-maintenance.webp) | Maintenance | US-03 |
| [36-payment-webview.webp](./screenshots/36-payment-webview.webp) | Payment WebView | US-06 |
| [37-webview-give-to-ust.webp](./screenshots/37-webview-give-to-ust.webp) | Give to UST WebView | US-17 |
| [38-webview-help.webp](./screenshots/38-webview-help.webp) | Help WebView | US-17 |
| [39-webview-transcript.webp](./screenshots/39-webview-transcript.webp) | Transcript WebView | US-17 |
| [40-webview-external-event.webp](./screenshots/40-webview-external-event.webp) | External event WebView | US-19 |
| [41-ecard-full.webp](./screenshots/41-ecard-full.webp) | eCard full-screen image | US-13, US-21 |
| [42-savings-coupons.webp](./screenshots/42-savings-coupons.webp) | Savings — Coupons tab | US-14 |
| [43-coupon-modal.webp](./screenshots/43-coupon-modal.webp) | Coupon redeem modal | US-14 |
| [44-parking-list.webp](./screenshots/44-parking-list.webp) | Parking privileges list | US-15 |
| [45-facility-apply-modal.webp](./screenshots/45-facility-apply-modal.webp) | Sports apply modal | US-20 |
| [46-upload-photo-ready.webp](./screenshots/46-upload-photo-ready.webp) | Upload photo ready | US-18 |
| [47-coupon-qr.webp](./screenshots/47-coupon-qr.webp) | Coupon QR modal | US-14 |

> Note: `32-sports-apply.webp` documents the legacy `sportsFacilitiesApplyNowPage` scene that exists in the binary but is not reachable in this build; the real sports access route is US-20.

## Recording / Documentation Notes

- **Visual transitions:** push (slide from right), pop (slide back), fade/crossfade, modal (scale + fade) and sheet. Since several modal screenshots include their own dimmed backdrop, those transitions use a crossfade to avoid double-dimming the background.

- **Tap ripples:** generated at the approximate control coordinates derived from the reconstructed layout; they are illustrative, not raw touch input from a device.

- **Video playback:** any modern browser or player can open the MP4 files directly. Markdown previews that support HTML5 video will render the `<video>` tags inline.

- **Full technical reference:** APIs, data models, auth lifecycle, storage keys, payment callbacks and navigation tables are in [hkust-alumni-android-analysis.md](./hkust-alumni-android-analysis.md).
