# Launching muggu on Google Play

## What v1 is

A daily drawing app that works on one phone with no account: a new idea each day, the
drawing studio, photo tracing, a gallery, a streak, a morning reminder and sharing.

The shared feed, voting, jury scores and cash-prize contests are switched off in
`src/config.js` (`COMMUNITY_ENABLED`). They had no server behind them, so nobody else could
see an entry and nobody could win the advertised money. The code is still there.

## Before you upload

1. **Build it.** The `Android build` workflow in GitHub Actions makes a test APK on each run.
2. **Test on a real phone**, ideally one cheap and one newer:
   - Draw, save, close the app fully, reopen: the muggu is still there.
   - Share to WhatsApp, and save a PNG and a replay video.
   - Photograph a muggu and trace it.
   - Turn on the reminder and check that it arrives around 6:30 (it can be a little late).
   - Press the back button on every screen. Turn on airplane mode and draw.
3. **Create the upload key** (once). Keep the file and password somewhere safe:
   `keytool -genkeypair -v -keystore upload.jks -alias muggu -keyalg RSA -keysize 2048 -validity 10000`
4. **Add repository secrets**: `KEYSTORE_BASE64` (the file, base64-encoded), `KEYSTORE_PASSWORD`,
   `KEY_ALIAS` (`muggu`). The next run also produces the Play Store bundle (.aab).
5. **Publish the privacy policy**: Settings > Pages > Source: GitHub Actions, then run
   `Publish privacy policy`. The link ends in `/privacy.html`.
6. **Have a native speaker read `src/v1/strings.js`** for each language.

The app ID is `app.muggu`. It can never change after the first upload.

## Play Console answers

| Form | Answer for v1 |
| --- | --- |
| Name and descriptions | `store/listing.json` |
| Icon, feature graphic, screenshots | `store/graphics/` |
| Category | Art & Design |
| Ads | No |
| App access | Everything available without sign-in |
| Data safety | No data collected, no data shared |
| Account deletion | The app has no accounts |
| User-generated content shared between users | No |
| Target age | 13 and over |

These match the code as it is now. Review them again if AI Cleanup, analytics, sign-in or the
community feed is added.

## Sign-in, when the community arrives

- **v1: none.** Asking for a phone number before the first drawing would lose people.
- **Later: Continue with Google first, phone number second.** Ask only when someone posts publicly.
  - Google sign-in has no per-message cost and works in every country.
  - Each OTP text costs money whether or not the code is typed in, and bots can run up the bill.
  - A phone number is sensitive. Never show it, and never let people be looked up by it.
- Skip email and password.

## Needed before switching the community on

1. A server and database, with accounts and in-app account deletion.
2. Report and block buttons, people to act on reports, and terms accepted before posting.
3. For prizes: published rules, real judging, a payout method and legal advice on contests and tax.
   Confirm any named organiser has agreed. The old build named an "Andhra-Telangana Heritage Arts Council".

## Growth

- **Sankranti is the launch moment.** The app switches to a chariot theme from 13 to 16 January.
- **Every share is the advert.** Shared pictures carry the muggu badge and a QR code to the Play page.
- **Replay videos suit Reels and Shorts.** Post one a day from a muggu account, starting before launch.
- **Start narrow.** Apartment WhatsApp groups, schools, temples and local kolam contests in Telugu and
  Tamil areas first, then Deepavali for a wider push.
- **Measure one thing first:** how many people come back on day 7. Play Console shows retention
  without adding a tracker. Spend on promotion only once people return.
